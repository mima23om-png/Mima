import React, { useState } from 'react';
import { motion, MotionConfig } from 'motion/react';
import { useBakery } from '../context/BakeryContext';
import heroCelebrationImg from '../assets/images/hero_celebration_cake_1794568158983.jpg';
import customLayeredImg from '../assets/images/custom_layered_showcase_1794568160414.jpg';
import { BrandLogo } from '../components/BrandLogo';
import {
  Sparkles,
  Clock,
  Calendar,
  ChevronDown,
  Star,
  MapPin,
  ArrowRight
} from 'lucide-react';

interface HomeViewProps {
  setCurrentTab: (tab: string) => void;
}

const EDITORIAL_EASE = [0.16, 1, 0.3, 1] as const;

export const HomeView: React.FC<HomeViewProps> = ({ setCurrentTab }) => {
  const { reviews, bakerySettings, studioTaglines, faqItems } = useBakery();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const approvedReviews = reviews.filter((r) => r.isApprovedForHome);
  const displayReviews = approvedReviews;

  const toggleFaq = (index: number) => {
    setOpenFaqIndex(openFaqIndex === index ? null : index);
  };

  const steps = [
    {
      step: '01',
      title: 'Pick Treats or Build Cake',
      desc: 'Browse fresh weekly bakehouse items or design your custom layered celebration cake in our Cake Studio.'
    },
    {
      step: '02',
      title: 'Choose Date & Delivery',
      desc: 'Pick your celebration date and arrival window (Morning, Midday, Afternoon, Evening, or Custom Exact Time).'
    },
    {
      step: '03',
      title: 'Agree & Split Payment',
      desc: 'Receive an itemized official specification proposal. Choose 100% full payment or flexible milestone installments.'
    },
    {
      step: '04',
      title: 'Artisan Baking & Dispatch',
      desc: `Freshly baked with love in ${bakerySettings.location} and dispatched in temperature-safe cake boxes to your doorstep.`
    }
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-16 sm:space-y-24 pb-16">
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-gradient-to-b from-[#34080C] via-[#4D0E13] to-[#EEE4DA] pt-8 sm:pt-14 pb-20 px-4 sm:px-6 lg:px-8 text-white">
          {/* Subtle dusty pink radiance */}
          <div className="absolute inset-0 bg-radial from-[#C8A49F]/15 via-transparent to-transparent pointer-events-none" />

          <div className="mx-auto max-w-7xl relative z-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              {/* Left Narrative */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, ease: EDITORIAL_EASE }}
                className="lg:col-span-7 space-y-6"
              >
                <div className="flex items-center gap-4">
                  <BrandLogo
                    size="xl"
                    variant="seal"
                    className="border-2 border-[#C8A49F] shadow-lg shadow-[#2D161A]/40"
                  />
                  <div className="space-y-1.5">
                    <span className="inline-flex items-center gap-2 text-xs text-[#E6D2CE] font-medium tracking-wide">
                      <Sparkles className="w-3.5 h-3.5 text-[#C8A49F]" />
                      An Online Artisan Home Bakery · {bakerySettings.location}
                    </span>
                  </div>
                </div>

                <h1 className="text-4xl sm:text-6xl lg:text-7xl font-serif font-bold tracking-tight text-[#EEE4DA] leading-[1.05] text-balance">
                  {bakerySettings.bakeryName}
                </h1>

                <p className="font-serif italic text-2xl sm:text-3xl text-[#F5ECE6]/95 max-w-xl max-h-28 overflow-y-auto pr-1">
                  “{bakerySettings.tagline}”
                </p>

                <p className="text-sm sm:text-base text-[#E6D2CE] max-w-xl leading-relaxed">
                  Artisanal mini banana bread loaves, gourmet cupcakes, signature cake slices &amp; tubs, finger foods, and custom layered &amp; tiered celebration cakes crafted to your exact specifications.
                </p>

                {/* Status Announcement Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div className="flex items-center gap-3 rounded-xl bg-[#34080C]/85 border border-[#C8A49F]/35 p-3.5 text-xs text-[#F5ECE6]">
                    <Clock className="w-5 h-5 text-[#C8A49F] shrink-0" />
                    <div>
                      <strong className="block text-white">Baked Goods Pre-orders</strong>
                      <span className="text-[#E6D2CE]">Mon–Wed Order · Thu–Sat Eve Delivery (Limited Slots)</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-xl bg-[#34080C]/85 border border-[#C8A49F]/35 p-3.5 text-xs text-[#F5ECE6]">
                    <Calendar className="w-5 h-5 text-[#C8A49F] shrink-0" />
                    <div>
                      <strong className="block text-white">Custom Celebration Cakes</strong>
                      <span className="text-[#E6D2CE]">Secure Your Date Now · Daily Limited Slots</span>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Right Hero Image Card */}
              <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.75, delay: 0.12, ease: EDITORIAL_EASE }}
                className="lg:col-span-5 relative"
              >
                <div className="relative mx-auto max-w-md lg:max-w-none rounded-3xl overflow-hidden border-2 border-[#D8C4AC]/45 shadow-2xl shadow-[#2D161A]/40 group">
                  <img
                    src={heroCelebrationImg}
                    alt="Mima's Pantry & Bake Studio Cake & Bakes"
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[4/5] object-cover object-center group-hover:scale-105 transition duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#2D161A]/90 via-[#2D161A]/20 to-transparent" />

                  {/* Floating Artisan Tag */}
                  <div className="absolute bottom-5 left-5 right-5 p-4 rounded-2xl bg-[#34080C]/90 backdrop-blur-md border border-[#C8A49F]/35 text-white space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-[#C8A49F] font-serif">
                      <span className="uppercase tracking-[0.2em] text-[10px] font-mono font-bold block max-w-full overflow-x-auto whitespace-nowrap no-scrollbar">
                        {studioTaglines.signatureBadge}
                      </span>
                    </div>
                    <h4 className="font-serif text-xl font-bold text-[#EEE4DA] leading-snug">
                      {studioTaglines.signatureTitle}
                    </h4>
                    <p className="text-xs text-[#E6D2CE] leading-relaxed max-h-24 overflow-y-auto pr-1">
                      {studioTaglines.signatureSubtitle}
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* How To Order Steps Section */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.6, ease: EDITORIAL_EASE }}
            className="text-center max-w-2xl mx-auto space-y-2 mb-12"
          >
            <span className="text-xs uppercase tracking-[0.25em] font-mono text-[#4D0E13] font-semibold">
              Simple 4-Step Process
            </span>
            <h2 className="text-3xl sm:text-5xl font-serif font-bold text-[#2D161A]">
              How to Order from Mima
            </h2>
            <p className="text-sm text-[#735659]">
              From pre-ordering oven-fresh treats to negotiating custom cake specifications with zero upfront surprise.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map((st, idx) => (
              <motion.div
                key={st.step}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.55, delay: idx * 0.08, ease: EDITORIAL_EASE }}
                className="rounded-2xl bg-white border border-[#D8C4AC] p-6 shadow-xs hover:shadow-md hover:border-[#C8A49F] transition relative overflow-hidden group"
              >
                <div className="text-4xl font-serif font-bold text-[#4D0E13] opacity-90 group-hover:scale-105 transition origin-left mb-2">
                  {st.step}
                </div>
                <h3 className="text-lg font-serif font-semibold text-[#2D161A] mb-2">
                  {st.title}
                </h3>
                <p className="text-xs text-[#735659] leading-relaxed">
                  {st.desc}
                </p>
                <div className="absolute top-0 right-0 w-16 h-16 bg-[#EEE4DA]/60 rounded-bl-full -z-10 group-hover:scale-110 transition" />
              </motion.div>
            ))}
          </div>
        </section>

        {/* Two Pillars / Dual Category Cards */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Menu & Treats Card */}
            <motion.div
              initial={{ opacity: 0, y: 26 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.65, ease: EDITORIAL_EASE }}
              className="rounded-3xl bg-white border border-[#D8C4AC] p-8 sm:p-10 flex flex-col justify-between shadow-xs hover:shadow-md transition"
            >
              <div className="space-y-4">
                <span className="text-xs uppercase tracking-[0.25em] font-mono text-[#4D0E13] font-semibold block">
                  New here?
                </span>
                <h3 className="text-3xl sm:text-4xl font-serif font-bold text-[#2D161A]">
                  Start with the Bakehouse Menu
                </h3>
                <p className="text-sm text-[#735659] leading-relaxed">
                  Moist mini banana bread loaves in multi-packs, fluffy cupcakes, gourmet cake slices, flaky mini meat &amp; chicken pies, crunchy chin chin, and party-ready small chops platters.
                </p>
                <p className="text-xs text-[#52393B] font-medium pt-1">
                  Mini Banana Bread · Cupcakes · Small Chops · Chin Chin · Cake Tubs
                </p>
              </div>

              <div className="pt-8">
                <button
                  onClick={() => setCurrentTab('menu')}
                  className="w-full sm:w-auto rounded-xl bg-[#4D0E13] hover:bg-[#34080C] px-6 py-3.5 text-sm font-semibold text-[#EEE4DA] shadow-sm transition flex items-center justify-center gap-2 group"
                >
                  Explore Menu &amp; Pre-orders
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
                </button>
              </div>
            </motion.div>

            {/* Custom Cake Studio Card */}
            <motion.div
              initial={{ opacity: 0, y: 26 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.65, delay: 0.12, ease: EDITORIAL_EASE }}
              className="relative overflow-hidden rounded-3xl border border-[#D8C4AC] shadow-xs group"
            >
              <img
                src={customLayeredImg}
                alt="Custom Layered Cake"
                referrerPolicy="no-referrer"
                className="absolute inset-0 h-full w-full object-cover group-hover:scale-105 transition duration-700"
              />
              <div className="relative flex h-full min-h-[380px] flex-col justify-between bg-gradient-to-t from-[#2D161A]/95 via-[#2D161A]/60 to-transparent p-8 sm:p-10 text-white">
                <span className="text-xs uppercase tracking-[0.25em] font-mono text-[#C8A49F] font-semibold">
                  Bespoke Design
                </span>

                <div className="space-y-3">
                  <h3 className="text-3xl sm:text-4xl font-serif font-bold text-[#EEE4DA]">
                    Dreaming up something a little different?
                  </h3>
                  <p className="text-sm text-[#E6D2CE] max-w-md leading-relaxed">
                    Bespoke celebration cakes, milestone birthdays, wedding centerpieces, corporate events, and large catering orders.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-4">
                    <button
                      onClick={() => setCurrentTab('cake-studio')}
                      className="rounded-xl bg-[#C8A49F] hover:bg-[#D8C4AC] px-6 py-3 text-sm font-semibold text-[#2D161A] transition shadow-md flex items-center justify-center gap-2 group"
                    >
                      Build Your Custom Cake
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
                    </button>
                    <button
                      onClick={() => setCurrentTab('bulk-orders')}
                      className="rounded-xl bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/30 px-6 py-3 text-sm font-semibold text-white transition"
                    >
                      Ask About Bulk Orders
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Kind Words & Reviews Section (Controlled strictly from Owner Reviews Moderation) */}
        {displayReviews.length > 0 && (
          <section className="bg-[#D8C4AC]/45 py-16 sm:py-20 border-y border-[#D8C4AC]">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.6, ease: EDITORIAL_EASE }}
                className="text-center max-w-2xl mx-auto space-y-2 mb-12"
              >
                <span className="text-xs uppercase tracking-[0.25em] font-mono text-[#4D0E13] font-semibold">
                  {bakerySettings.location} Celebrations
                </span>
                <h2 className="text-3xl sm:text-5xl font-serif font-bold text-[#2D161A]">
                  Kind Words &amp; Client Reviews
                </h2>
              </motion.div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {displayReviews.map((rev, idx) => (
                  <motion.div
                    key={rev.id || idx}
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.12 }}
                    transition={{ duration: 0.55, delay: idx * 0.08, ease: EDITORIAL_EASE }}
                    className="rounded-2xl bg-white border border-[#D8C4AC] p-6 sm:p-7 shadow-xs flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs text-[#735659]">
                        <span className="font-semibold text-[11px] text-[#4D0E13]">
                          {rev.title || rev.flavorOrCake}
                        </span>
                        <span>{rev.date}</span>
                      </div>
                      <blockquote className="font-serif italic text-base sm:text-lg text-[#2D161A] leading-relaxed">
                        “{rev.quote || rev.comment}”
                      </blockquote>
                    </div>

                    <div className="pt-5 mt-4 border-t border-[#EEE4DA] flex items-center justify-between text-xs text-[#735659]">
                      <div>
                        <strong className="block text-[#2D161A] font-medium">{rev.author || rev.clientName}</strong>
                        <span className="flex items-center gap-1 text-[11px] text-[#735659]">
                          <MapPin className="w-3 h-3 text-[#4D0E13]" /> {rev.location || bakerySettings.location}
                        </span>
                      </div>
                      <div className="flex text-[#4D0E13]">
                        {[...Array(rev.rating || rev.stars || 5)].map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-[#4D0E13]" />
                        ))}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Accordion FAQ Section */}
        <motion.section
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.65, ease: EDITORIAL_EASE }}
          className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8"
        >
          <div className="text-center space-y-2 mb-10">
            <span className="text-xs uppercase tracking-[0.25em] font-mono text-[#4D0E13] font-semibold">
              Frequently Asked Questions
            </span>
            <h2 className="text-3xl sm:text-4xl font-serif font-bold text-[#2D161A]">
              Got Questions? We’ve Got Answers
            </h2>
            <p className="text-xs sm:text-sm text-[#735659]">
              Everything you need to know about delivery fees, lead times, custom cake quotes, and weekly baking schedules.
            </p>
          </div>

          <div className="max-h-[480px] overflow-y-auto pr-1 divide-y divide-[#D8C4AC]/70 border border-[#D8C4AC] bg-white rounded-2xl p-4 sm:p-6 shadow-xs">
            {faqItems.map((item, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div key={item.id || index} className="py-4">
                  <button
                    type="button"
                    onClick={() => toggleFaq(index)}
                    className="flex w-full items-center justify-between gap-4 text-left font-serif text-lg sm:text-xl font-medium text-[#2D161A] hover:text-[#4D0E13] transition"
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="text-xs uppercase font-mono tracking-wider text-[#4D0E13] font-semibold hidden sm:inline">
                        {item.category} ·
                      </span>
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-[#4D0E13] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="mt-3 text-xs sm:text-sm text-[#52393B] leading-relaxed pl-1 py-1">
                      <p>{item.answer}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </motion.section>
      </div>
    </MotionConfig>
  );
};
