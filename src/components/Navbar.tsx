import React, { useState } from 'react';
import { useBakery } from '../context/BakeryContext';
import { PWAInstallButton } from './PWAInstallButton';
import { BrandLogo } from './BrandLogo';
import {
  ShoppingBag,
  Sparkles,
  Menu as MenuIcon,
  X
} from 'lucide-react';

interface NavbarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentTab, setCurrentTab }) => {
  const { cartItemsCount, bakerySettings } = useBakery();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { id: 'home', label: 'Home' },
    { id: 'menu', label: 'Menu & Treats' },
    { id: 'cake-studio', label: 'Cake Studio', isSpecial: true },
    { id: 'bulk-orders', label: 'Bulk Orders' },
    { id: 'track', label: 'Track Order' }
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#4D0E13] text-[#EEE4DA] shadow-md border-b border-[#34080C]">
      {/* Top Brand Tagline Bar */}
      <div className="bg-[#34080C] border-b border-[#C8A49F]/25 px-4 py-2 text-center text-xs text-[#E6D2CE] font-sans flex items-center justify-center relative">
        <p className="flex items-center gap-2 sm:justify-center w-full whitespace-nowrap overflow-x-auto no-scrollbar">
          <span>Fresh Oven Pre-orders Mon–Wed</span>
          <span>·</span>
          <span>48h Custom Cakes (24h Express Available)</span>
          <span>·</span>
          <span className="text-[#D8C4AC]">{bakerySettings.location} Courier Delivery</span>
        </p>
      </div>

      {/* Main Header Brand Bar */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-20 items-center justify-between gap-3">
          {/* Brand Logo & Name */}
          <button
            onClick={() => {
              setCurrentTab('home');
              setMobileMenuOpen(false);
            }}
            className="flex items-center gap-3 text-left group min-w-0 flex-1 overflow-hidden"
          >
            <BrandLogo
              size="md"
              className="border-2 border-[#D8C4AC]/90 shadow-md shadow-[#2D161A]/35 group-hover:scale-105 transition shrink-0"
            />
            <div className="min-w-0 flex-1">
              <h1 className="text-lg sm:text-xl lg:text-2xl font-serif font-bold text-[#EEE4DA] tracking-tight leading-tight group-hover:text-[#D8C4AC] transition max-w-full overflow-x-auto whitespace-nowrap no-scrollbar">
                {bakerySettings.bakeryName}
              </h1>
              <p className="text-xs font-serif italic text-[#E6D2CE] max-w-full overflow-x-auto whitespace-nowrap no-scrollbar">
                “{bakerySettings.tagline}”
              </p>
            </div>
          </button>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1 shrink-0">
            {navLinks.map((link) => (
              <button
                key={link.id}
                onClick={() => setCurrentTab(link.id)}
                className={`px-3 py-2 text-sm font-medium rounded-lg transition flex items-center gap-1.5 whitespace-nowrap ${
                  currentTab === link.id
                    ? 'bg-[#34080C] text-[#D8C4AC] shadow-inner'
                    : 'text-[#EEE4DA]/90 hover:text-white hover:bg-[#3D0A0F]'
                } ${link.isSpecial ? 'text-[#C8A49F] font-semibold' : ''}`}
              >
                {link.isSpecial && <Sparkles className="w-3.5 h-3.5 text-[#C8A49F]" />}
                {link.label}
              </button>
            ))}
          </nav>

          {/* Right CTAs: PWA Install & Basket */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <button
              onClick={() => {
                setCurrentTab('cart');
                setMobileMenuOpen(false);
              }}
              className={`flex items-center gap-2 rounded-xl px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-medium transition whitespace-nowrap ${
                currentTab === 'cart'
                  ? 'bg-[#34080C] text-[#D8C4AC] border border-[#C8A49F]/50 shadow-md'
                  : 'bg-[#3D0A0F] text-[#EEE4DA] hover:bg-[#34080C] border border-[#C8A49F]/45'
              }`}
            >
              <ShoppingBag className="w-4 h-4 text-[#C8A49F]" />
              <span className="hidden sm:inline">Basket</span>
              {cartItemsCount > 0 && (
                <span className="ml-0.5 rounded-full bg-[#C8A49F] px-2 py-0.5 text-xs font-bold text-[#2D161A]">
                  {cartItemsCount}
                </span>
              )}
            </button>

            {/* Mobile menu toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 text-[#EEE4DA] hover:text-white rounded-lg hover:bg-[#3D0A0F]"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <MenuIcon className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Subnav */}
      <div className="border-t border-[#34080C]/20 bg-[#EEE4DA] text-[#52393B] py-2 px-3 sm:px-4">
        <div className="mx-auto max-w-7xl flex items-center justify-between sm:justify-center gap-3 sm:gap-8 text-[11px] sm:text-xs font-semibold uppercase tracking-wider overflow-x-auto no-scrollbar">
          <button
            onClick={() => setCurrentTab('menu')}
            className={`hover:text-[#4D0E13] whitespace-nowrap transition pb-0.5 ${
              currentTab === 'menu' ? 'text-[#4D0E13] border-b-2 border-[#4D0E13]' : ''
            }`}
          >
            MENU
          </button>
          <button
            onClick={() => setCurrentTab('cake-studio')}
            className={`hover:text-[#4D0E13] whitespace-nowrap transition pb-0.5 ${
              currentTab === 'cake-studio' ? 'text-[#4D0E13] border-b-2 border-[#4D0E13]' : ''
            }`}
          >
            CAKE STUDIO
          </button>
          <button
            onClick={() => setCurrentTab('bulk-orders')}
            className={`hover:text-[#4D0E13] whitespace-nowrap transition pb-0.5 ${
              currentTab === 'bulk-orders' ? 'text-[#4D0E13] border-b-2 border-[#4D0E13]' : ''
            }`}
          >
            BULK ORDERS
          </button>
          <button
            onClick={() => setCurrentTab('track')}
            className={`hover:text-[#4D0E13] whitespace-nowrap transition pb-0.5 ${
              currentTab === 'track' ? 'text-[#4D0E13] border-b-2 border-[#4D0E13]' : ''
            }`}
          >
            TRACK ORDER
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#C8A49F]/35 bg-[#34080C] px-4 py-4 space-y-2">
          {navLinks.map((link) => (
            <button
              key={link.id}
              onClick={() => {
                setCurrentTab(link.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition ${
                currentTab === link.id
                  ? 'bg-[#4D0E13] text-[#D8C4AC]'
                  : 'text-[#EEE4DA] hover:bg-[#3D0A0F]'
              }`}
            >
              <span className="flex items-center gap-2">
                {link.isSpecial && <Sparkles className="w-4 h-4 text-[#C8A49F]" />}
                {link.label}
              </span>
            </button>
          ))}
        </div>
      )}
    </header>
  );
};
