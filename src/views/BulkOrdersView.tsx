import React, { useState } from 'react';
import { useBakery } from '../context/BakeryContext';
import confetti from 'canvas-confetti';
import {
  MessageCircle,
  Send,
  CheckCircle2,
  HeartHandshake,
  AlertTriangle
} from 'lucide-react';

interface BulkOrdersViewProps {
  setCurrentTab: (tab: string) => void;
}

export const BulkOrdersView: React.FC<BulkOrdersViewProps> = ({ setCurrentTab }) => {
  const { submitBulkInquiry, isBakeryOpen, notify, bakerySettings } = useBakery();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [social, setSocial] = useState('');
  const [eventType, setEventType] = useState('Wedding Reception');
  const [customEventType, setCustomEventType] = useState('');
  const [guestCount, setGuestCount] = useState<number>(100);
  const [eventDate, setEventDate] = useState('2026-12-15');
  const [budgetRange, setBudgetRange] = useState('₦300,000 - ₦600,000');
  const [customBudget, setCustomBudget] = useState('');
  const [requestedItems, setRequestedItems] = useState('');
  const [venueNotes, setVenueNotes] = useState('');

  const [submitted, setSubmitted] = useState(false);

  const eventTypes = [
    'Wedding Reception',
    'Milestone Birthday',
    'Corporate Gala / Banquet',
    'Bridal Shower',
    'Baby Shower',
    'Anniversary',
    'Custom / Other'
  ];

  const budgetOptions = [
    'Under ₦150,000',
    '₦150,000 - ₦300,000',
    '₦300,000 - ₦600,000',
    '₦600,000 - ₦1,500,000',
    '₦1,500,000+',
    'Custom Budget'
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isBakeryOpen) {
      notify('Bakery is currently closed. New event enquiries cannot go through right now.', 'warning');
      return;
    }
    if (!fullName.trim() || !phone.trim()) {
      notify('Please fill in your name and WhatsApp phone number.', 'warning');
      return;
    }

    const res = submitBulkInquiry({
      fullName: fullName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      social: social.trim(),
      eventType: eventType === 'Custom / Other' ? (customEventType.trim() || 'Custom Event') : eventType,
      guestCount,
      eventDate,
      budgetRange: budgetRange === 'Custom Budget' ? (customBudget.trim() || 'Custom Budget') : budgetRange,
      requestedItems,
      venueDetails: venueNotes
    });
    if (!res) return;

    try {
      confetti({ particleCount: 90, spread: 60 });
    } catch {
      // Ignore confetti error
    }

    notify('Bulk event enquiry submitted! Chef Mima will message you shortly.', 'success');
    setSubmitted(true);
    window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
  };

  const getWhatsAppEnquiryUrl = () => {
    const rawDigits = bakerySettings.whatsappNumber.replace(/\D/g, '');
    const waDigits =
      rawDigits.startsWith('0') && rawDigits.length === 11
        ? `234${rawDigits.slice(1)}`
        : rawDigits || '2348136945273';
    const resolvedEvent = eventType === 'Custom / Other' ? (customEventType || 'Custom Event') : eventType;
    const text = `Hello ${bakerySettings.bakeryName}! I am inquiring about large event catering:
• Name: ${fullName || 'Guest'}
• Event: ${resolvedEvent} (${guestCount} guests)
• Date: ${eventDate}
• Budget: ${budgetRange === 'Custom Budget' ? customBudget : budgetRange}
• Wishes: ${requestedItems}`;
    return `https://wa.me/${waDigits}?text=${encodeURIComponent(text)}`;
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <span className="text-xs uppercase tracking-[0.25em] font-mono text-[#4D0E13] font-semibold bg-[#F6EFEA] px-3.5 py-1 rounded-full border border-[#E6D2CE]">
          Weddings, Banquets &amp; Large Orders
        </span>
        <h1 className="text-3xl sm:text-5xl font-serif font-bold text-[#2D161A]">
          Dedicated Event Catering Enquiry
        </h1>
        <p className="text-xs sm:text-sm text-[#735659] leading-relaxed">
          Planning an unforgettable celebration in {bakerySettings.location}? Tell us about your guest count, color theme, and dessert table wishes for a tailored consultation.
        </p>
      </div>

      {!isBakeryOpen && (
        <div className="rounded-2xl bg-[#F6EFEA] border border-[#C8A49F] p-4 text-[#34080C] flex items-center gap-3 text-xs sm:text-sm">
          <AlertTriangle className="w-5 h-5 text-[#4D0E13] shrink-0" />
          <div>
            <strong>Bakery is currently closed for new enquiries.</strong>
            <p className="text-xs text-[#735659]">
              Submitting new bulk catering requests is paused until Chef Mima reopens the studio.
            </p>
          </div>
        </div>
      )}

      {submitted ? (
        <div className="rounded-3xl bg-white border border-[#D8C4AC] p-8 sm:p-12 text-center space-y-6 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-800 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D161A]">
              Consultation Enquiry Received!
            </h2>
            <p className="text-xs sm:text-sm text-[#735659] mt-2 max-w-md mx-auto leading-relaxed">
              Thank you, <strong>{fullName}</strong>. Chef Mima will review your event requirements and message you directly on WhatsApp ({phone}) with sample menus and itemized quotation.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-4">
            <a
              href={getWhatsAppEnquiryUrl()}
              target="_blank"
              rel="noreferrer"
              className="w-full sm:w-auto rounded-xl bg-[#25D366] hover:bg-[#20BE59] text-white px-7 py-3 text-xs font-semibold transition flex items-center justify-center gap-2 shadow-xs"
            >
              <MessageCircle className="w-4 h-4" />
              Discuss Directly on WhatsApp
            </a>

            <button
              onClick={() => {
                setSubmitted(false);
                setCurrentTab('menu');
              }}
              className="w-full sm:w-auto rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-7 py-3 text-xs font-semibold transition"
            >
              Back to Menu
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-10 shadow-xs space-y-8">
          <div className="flex items-center justify-between border-b border-[#D8C4AC] pb-4">
            <div>
              <h2 className="text-xl font-serif font-bold text-[#2D161A]">
                Event Consultation Details
              </h2>
              <p className="text-xs text-[#735659]">Customized tasting schedule &amp; quote</p>
            </div>
            <HeartHandshake className="w-6 h-6 text-[#4D0E13]" />
          </div>

          <div className="space-y-6 text-xs">
            {/* Contact Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-semibold text-[#4D0E13] block mb-1">Your Full Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your Full Name"
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-3 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
              </div>

              <div>
                <label className="font-semibold text-[#4D0E13] block mb-1">Phone Number (WhatsApp) *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. +234 802 345 6789"
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-3 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
              </div>

              <div>
                <label className="font-semibold text-[#4D0E13] block mb-1">Email Address (Optional)</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="yourname@example.com"
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
              </div>

              <div>
                <label className="font-semibold text-[#4D0E13] block mb-1">Social Media Handle / Name (Optional)</label>
                <input
                  type="text"
                  value={social}
                  onChange={(e) => setSocial(e.target.value)}
                  placeholder="@your_handle (Instagram / TikTok)"
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
              </div>
            </div>

            {/* Kind of Event Chips */}
            <div className="space-y-2 pt-2 border-t border-[#D8C4AC]">
              <label className="font-semibold text-[#4D0E13] block">
                Kind of Event (Pick from common types or select Custom / Other to type your own) *:
              </label>
              <div className="flex flex-wrap gap-2">
                {eventTypes.map((et) => (
                  <button
                    key={et}
                    type="button"
                    onClick={() => setEventType(et)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium transition ${
                      eventType === et
                        ? 'bg-[#4D0E13] text-white shadow-xs font-bold'
                        : 'bg-[#EEE4DA] border border-[#D8C4AC] text-[#52393B] hover:bg-[#F6EFEA]'
                    }`}
                  >
                    {et}
                  </button>
                ))}
              </div>

              {eventType === 'Custom / Other' && (
                <div className="pt-2">
                  <input
                    type="text"
                    required
                    autoFocus
                    value={customEventType}
                    onChange={(e) => setCustomEventType(e.target.value)}
                    placeholder="Type your custom celebration or event type (e.g. Matriculation Banquet, Church Thanksgiving, Art Exhibition)..."
                    className="w-full rounded-xl border-2 border-[#4D0E13] bg-white p-3 text-xs text-[#2D161A] font-medium focus:outline-none shadow-xs"
                  />
                </div>
              )}
            </div>

            {/* Guest Count & Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="font-semibold text-[#4D0E13] block mb-1">Estimated Guest Count:</label>
                <input
                  type="number"
                  min="20"
                  max="5000"
                  value={guestCount}
                  onChange={(e) => setGuestCount(parseInt(e.target.value, 10) || 50)}
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 font-mono text-xs font-bold text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
              </div>

              <div>
                <label className="font-semibold text-[#4D0E13] block mb-1">Event Date:</label>
                <input
                  type="date"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 font-mono text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
              </div>
            </div>

            {/* Budget Range Chips */}
            <div className="space-y-2 pt-2 border-t border-[#D8C4AC]">
              <label className="font-semibold text-[#4D0E13] block">
                Budget Range (Pick a range or specify figure) *:
              </label>
              <div className="flex flex-wrap gap-2">
                {budgetOptions.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBudgetRange(b)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium transition ${
                      budgetRange === b
                        ? 'bg-[#4D0E13] text-white shadow-xs font-bold'
                        : 'bg-[#EEE4DA] border border-[#D8C4AC] text-[#52393B] hover:bg-[#F6EFEA]'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>

              {budgetRange === 'Custom Budget' && (
                <input
                  type="text"
                  value={customBudget}
                  onChange={(e) => setCustomBudget(e.target.value)}
                  placeholder="Type your budget figure in Naira (e.g. ₦850,000)"
                  className="w-full sm:w-80 rounded-xl border-2 border-[#4D0E13] bg-white p-2.5 text-xs text-[#2D161A] font-mono mt-2 focus:outline-none"
                />
              )}
            </div>

            {/* Requested Items */}
            <div className="space-y-1 pt-2 border-t border-[#D8C4AC]">
              <label className="font-semibold text-[#4D0E13] block">
                Requested Items &amp; Quantities *:
              </label>
              <textarea
                rows={3}
                required
                value={requestedItems}
                onChange={(e) => setRequestedItems(e.target.value)}
                placeholder="e.g. 3-tier wedding cake, 150 individual cupcakes with custom toppers, 5 party trays of small chops..."
                className="w-full rounded-xl border border-[#D8C4AC] bg-white p-3 text-xs text-[#2D161A] leading-relaxed focus:border-[#4D0E13] focus:outline-none"
              />
            </div>

            {/* Event Venue & Color Theme */}
            <div className="space-y-1">
              <label className="font-semibold text-[#4D0E13] block">
                Event Venue, Color Theme &amp; Special Requests:
              </label>
              <textarea
                rows={2}
                value={venueNotes}
                onChange={(e) => setVenueNotes(e.target.value)}
                placeholder={`e.g. Venue address in ${bakerySettings.location}, color theme is champagne gold and cherry blush, dietary allergies...`}
                className="w-full rounded-xl border border-[#D8C4AC] bg-white p-3 text-xs text-[#2D161A] leading-relaxed focus:border-[#4D0E13] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 pt-4 border-t border-[#D8C4AC]">
            <button
              type="submit"
              disabled={!isBakeryOpen}
              className="w-full sm:w-auto rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] disabled:opacity-50 disabled:cursor-not-allowed text-white px-8 py-3.5 text-xs font-semibold transition flex items-center justify-center gap-2 shadow-xs"
            >
              <Send className="w-3.5 h-3.5 text-[#C8A49F]" />
              {isBakeryOpen ? 'Submit Bulk Consultation Enquiry' : 'Bakery Closed · Submissions Paused'}
            </button>

            <a
              href={getWhatsAppEnquiryUrl()}
              target="_blank"
              rel="noreferrer"
              className="w-full sm:w-auto rounded-xl bg-[#25D366] hover:bg-[#20BE59] text-white px-8 py-3.5 text-xs font-semibold transition flex items-center justify-center gap-2 shadow-xs"
            >
              <MessageCircle className="w-4 h-4" />
              Discuss via WhatsApp
            </a>
          </div>
        </form>
      )}
    </div>
  );
};
