import React from 'react';
import { motion } from 'motion/react';
import { LoyaltyProfile } from '../types';
import { Award, Gift, Sparkles, MessageCircle, CheckCircle2 } from 'lucide-react';

interface LoyaltyPointsTrackerProps {
  loyalty: LoyaltyProfile;
  clientName?: string;
  whatsappNumber?: string;
  completedOrdersCount?: number;
}

export const LoyaltyPointsTracker: React.FC<LoyaltyPointsTrackerProps> = ({
  loyalty,
  clientName,
  whatsappNumber = '+2348136945273',
  completedOrdersCount = 0
}) => {
  const safeGoal = Math.max(50, loyalty.goalPoints || 1000);
  const safePoints = Math.max(0, loyalty.points || 0);
  const ratio = Math.min(1, safePoints / safeGoal);
  const percent = Math.round(ratio * 100);
  const remaining = Math.max(0, safeGoal - safePoints);
  const isRewardUnlocked = safePoints >= safeGoal;

  const rawDigits = whatsappNumber.replace(/\D/g, '');
  const waDigits =
    rawDigits.startsWith('0') && rawDigits.length === 11
      ? `234${rawDigits.slice(1)}`
      : rawDigits || '2348136945273';
  const claimText = encodeURIComponent(
    `Hello Chef Mima! I'm ${clientName || 'a loyal client'} and I'd love to claim my "${loyalty.rewardTitle}" reward (${safePoints} pts).`
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-2xl border border-[#D8C4AC] bg-gradient-to-br from-[#F7F1EB] via-[#EEE4DA]/70 to-white p-5 sm:p-6 shadow-xs space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#4D0E13] text-[#EEE4DA] flex items-center justify-center shrink-0 shadow-xs">
            <Award className="w-5 h-5 text-[#C8A49F]" />
          </div>
          <div className="space-y-0.5">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#4D0E13]/80 font-semibold block">
              Atelier Loyalty Circle · {loyalty.tierName || 'Silk Whisk VIP'}
            </span>
            <h3 className="font-serif text-lg sm:text-xl font-bold text-[#2D161A]">
              {isRewardUnlocked
                ? 'Your Artisan Reward Is Ready'
                : 'Your Progress Toward Next Reward'}
            </h3>
          </div>
        </div>

        <div className="text-right">
          <span className="font-serif text-2xl font-bold text-[#4D0E13] tabular-nums">
            {safePoints.toLocaleString()}
          </span>
          <span className="text-xs font-mono text-[#735659] tabular-nums">
            {' '}
            / {safeGoal.toLocaleString()} pts
          </span>
        </div>
      </div>

      {/* Reward Milestone Card & Progress Bar */}
      <div className="rounded-xl bg-white border border-[#D8C4AC]/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#2D161A]">
            <Gift className="w-4 h-4 text-[#4D0E13]" />
            Next Reward: <strong className="text-[#4D0E13]">{loyalty.rewardTitle}</strong>
          </span>
          <span className="font-mono font-bold text-[#4D0E13] tabular-nums">{percent}%</span>
        </div>

        {/* Progress Track (GPU-composited scaleX animation) */}
        <div
          role="progressbar"
          aria-valuenow={safePoints}
          aria-valuemin={0}
          aria-valuemax={safeGoal}
          aria-label="Loyalty points progress toward next reward"
          className="relative h-3 w-full rounded-full bg-[#EEE4DA] overflow-hidden border border-[#D8C4AC]/60"
        >
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: ratio }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
            style={{ transformOrigin: 'left center' }}
            className="h-full w-full rounded-full bg-gradient-to-r from-[#4D0E13] via-[#7A2930] to-[#C8A49F]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#52393B]">
          {isRewardUnlocked ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Milestone reached — claim your reward with Chef Mima anytime.
            </span>
          ) : (
            <span>
              Only <strong className="text-[#4D0E13] tabular-nums">{remaining.toLocaleString()} pts</strong> away from unlocking this treat.
            </span>
          )}
          <span className="font-mono text-[10px] text-[#735659] tabular-nums">
            Lifetime: {(loyalty.lifetimePoints || safePoints).toLocaleString()} pts · Redeemed: {loyalty.rewardsRedeemed || 0}
            {completedOrdersCount > 0 ? ` · ${completedOrdersCount} completed orders` : ''}
          </span>
        </div>
      </div>

      {loyalty.ownerNote && (
        <p className="text-xs italic font-serif text-[#4D0E13] bg-[#EEE4DA]/60 border border-[#D8C4AC]/70 rounded-xl px-3.5 py-2.5">
          “{loyalty.ownerNote}” — Chef Mima
        </p>
      )}

      {isRewardUnlocked && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-[11px] text-[#52393B] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#4D0E13]" />
            Present this badge when placing your next bakery or custom cake order.
          </span>
          <a
            href={`https://wa.me/${waDigits}?text=${claimText}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#4D0E13] hover:bg-[#34080C] text-[#EEE4DA] px-4 py-2 text-xs font-semibold transition shadow-xs"
          >
            <MessageCircle className="w-3.5 h-3.5 text-[#C8A49F]" />
            Claim Reward on WhatsApp
          </a>
        </div>
      )}
    </motion.div>
  );
};
