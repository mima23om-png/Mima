import React from 'react';
import { Cake, MapPin, Clock, MessageCircle, Heart, Mail, Lock } from 'lucide-react';
import { useBakery } from '../context/BakeryContext';
import { BrandLogo } from './BrandLogo';

interface FooterProps {
  setCurrentTab: (tab: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ setCurrentTab }) => {
  const { bakerySettings, isRegularClientLoggedIn, authReady } = useBakery();
  const rawDigits = bakerySettings.whatsappNumber.replace(/\D/g, '');
  const waDigits =
    rawDigits.startsWith('0') && rawDigits.length === 11
      ? `234${rawDigits.slice(1)}`
      : rawDigits || '2348136945273';

  const socialItems = [
    bakerySettings.instagram ? { label: 'IG', val: bakerySettings.instagram } : null,
    bakerySettings.tiktok ? { label: 'TikTok', val: bakerySettings.tiktok } : null,
    bakerySettings.facebook ? { label: 'FB', val: bakerySettings.facebook } : null,
    bakerySettings.twitter ? { label: 'X', val: bakerySettings.twitter } : null
  ].filter(Boolean) as { label: string; val: string }[];

  return (
    <footer className="bg-[#34080C] text-[#EEE4DA] border-t border-[#4D0E13] font-sans no-print">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand Col */}
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <BrandLogo size="md" variant="seal" className="border-2 border-[#D8C4AC]/85" />
              <h3 className="text-xl font-serif font-bold text-[#EEE4DA]">
                {bakerySettings.bakeryName}
              </h3>
            </div>
            <p className="font-serif italic text-base text-[#C8A49F] max-h-20 overflow-y-auto pr-1">
              “{bakerySettings.tagline}”
            </p>
            <p className="text-xs text-[#E6D2CE]/85 max-w-md leading-relaxed">
              Handcrafting bespoke celebration cakes, artisanal mini banana bread loaves, gourmet cupcakes, signature cake slices, flaky mini pies, and authentic small chops across {bakerySettings.location}.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <a
                href={`https://wa.me/${waDigits}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[#25D366]/20 border border-[#25D366]/40 px-3.5 py-1.5 text-xs font-semibold text-[#8BF0B1] hover:bg-[#25D366]/30 transition"
              >
                <MessageCircle className="w-4 h-4" />
                Chat on WhatsApp ({bakerySettings.whatsappNumber})
              </a>
              {bakerySettings.email && (
                <a
                  href={`mailto:${bakerySettings.email}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#4D0E13] border border-[#C8A49F]/35 px-3 py-1.5 text-xs text-[#EEE4DA] hover:bg-[#3D0A0F] transition"
                >
                  <Mail className="w-3.5 h-3.5 text-[#C8A49F]" />
                  {bakerySettings.email}
                </a>
              )}
            </div>
            {socialItems.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-[#D8C4AC]">
                {socialItems.map((s) => (
                  <span
                    key={s.label}
                    className="rounded-lg bg-[#4D0E13]/80 border border-[#C8A49F]/25 px-2.5 py-1 font-mono"
                  >
                    {s.label}: {s.val}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Quick Nav Links */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#D8C4AC]">
              Studio Navigation
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <button
                  onClick={() => setCurrentTab('menu')}
                  className="hover:text-[#C8A49F] transition text-left"
                >
                  Menu &amp; Bakehouse Treats
                </button>
              </li>
              <li>
                <button
                  onClick={() => setCurrentTab('cake-studio')}
                  className="hover:text-white transition text-[#C8A49F] font-medium text-left"
                >
                  Custom Cake Studio
                </button>
              </li>
              <li>
                <button
                  onClick={() => setCurrentTab('bulk-orders')}
                  className="hover:text-[#C8A49F] transition text-left"
                >
                  Bulk &amp; Event Catering Enquiry
                </button>
              </li>
              <li>
                <button
                  onClick={() => setCurrentTab('track')}
                  className="hover:text-[#C8A49F] transition text-left"
                >
                  Track Order &amp; Specification
                </button>
              </li>
              <li>
                <button
                  onClick={() => setCurrentTab('cart')}
                  className="hover:text-[#C8A49F] transition text-left"
                >
                  Your Basket &amp; Checkout
                </button>
              </li>
            </ul>
          </div>

          {/* Bakery Hours & Dispatch Location */}
          <div className="space-y-3 text-xs">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#D8C4AC]">
              Bakehouse Schedule
            </h4>
            <div className="space-y-2.5 text-[#E6D2CE]/85">
              <p className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-[#C8A49F] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">Pre-orders Open:</strong> Mon–Wed<br />
                  <strong className="text-white">Oven Dispatch:</strong> Thursday – Saturday Evening
                </span>
              </p>
              <p className="flex items-start gap-2">
                <Cake className="w-4 h-4 text-[#C8A49F] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">Custom Cakes:</strong> 48h Notice<br />
                  (24h Express Available with fee)
                </span>
              </p>
              <p className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#C8A49F] shrink-0 mt-0.5" />
                <span>
                  {bakerySettings.location}
                  {bakerySettings.deliveryAreas?.trim() ? (
                    <>
                      <br />
                      ({bakerySettings.deliveryAreas.trim()})
                    </>
                  ) : null}
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-6 border-t border-[#4D0E13] flex flex-col sm:flex-row items-center justify-between text-xs text-[#C8A49F]/85 gap-4">
          <p>© 2026 {bakerySettings.bakeryName}. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <p className="flex items-center gap-1">
              Baked with <Heart className="w-3.5 h-3.5 text-[#C8A49F] fill-[#C8A49F]" /> in {bakerySettings.location}.
            </p>
            {authReady && !isRegularClientLoggedIn && (
              <button
                type="button"
                onClick={() => setCurrentTab('admin')}
                className="inline-flex items-center gap-1 text-[11px] text-[#C8A49F]/65 hover:text-[#EEE4DA] transition"
                title="Owner Studio Login"
              >
                <Lock className="w-3 h-3" />
                Staff Access
              </button>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
};
