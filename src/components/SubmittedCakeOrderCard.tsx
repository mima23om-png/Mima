import React from 'react';
import { CakeFilling, CartItem, Order, SpecialtyDecoration } from '../types';
import {
  CAKE_FILLINGS,
  INITIAL_DECORATIONS
} from '../data/initialData';
import {
  DELIVERY_WINDOW_LABELS_READABLE,
  formatInvoiceNgn
} from '../utils/invoiceData';
import {
  extractItemInspoPhotos,
  formatCandleSelectionSummary
} from '../utils/imageUpload';
import { canAddExtraHalfFilling } from '../utils/cakeRules';
import { formatPlainColorPalette, sanitizeColorString } from '../utils/colorParser';
import { formatOrderRequestedTimeLabel } from '../utils/timeDecisionMessages';
import { Eye, Download } from 'lucide-react';

export interface SubmittedCakeOrderCardProps {
  item: CartItem;
  order: Order;
  bakeryLocation?: string;
  cakeFillings: CakeFilling[];
  decorations: SpecialtyDecoration[];
  acrylicBoxPrices: Record<string, number>;
  isSpecIssued?: boolean;
  showOwnerPhotoActions?: boolean;
  onViewPhoto?: (photos: string[], index: number, itemName: string) => void;
  onSavePhoto?: (url: string, orderNumber: string, index: number) => void;
}

const CAKE_TYPE_DISPLAY: Record<string, string> = {
  bento: 'Bento Cake',
  bento_combo: 'Bento Cake Combo',
  layered: 'Layered Cake',
  tiered: 'Tiered Celebration Cake'
};

const DISPATCH_CHANNEL_LABELS: Record<string, string> = {
  thread: "Bakers' Thread",
  whatsapp: 'WhatsApp',
  social: 'Social Media App'
};

const capitalize = (val: string) =>
  val ? val.charAt(0).toUpperCase() + val.slice(1) : '';

const formatReadableDate = (raw?: string): string => {
  if (!raw) return 'Not specified';
  try {
    const d = new Date(raw);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString('en-GB', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    }
  } catch {
    // Fallback
  }
  return raw;
};

const resolveFillingName = (fId: string, catalog: CakeFilling[]): string => {
  const matched =
    catalog.find((f) => f.id === fId) ||
    CAKE_FILLINGS.find((f) => f.id === fId) ||
    catalog.find((f) => f.name.toLowerCase() === fId.toLowerCase()) ||
    CAKE_FILLINGS.find((f) => f.name.toLowerCase() === fId.toLowerCase());
  return matched?.name || fId;
};

const parseLegacyDetails = (details: string) => {
  const lines = details
    .split(/\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const overviewRows: { label: string; value: string }[] = [];
  let flavors: string[] = [];
  const fillings: string[] = [];
  const frostingLines: string[] = [];
  const decorations: string[] = [];
  let designDirection: string | undefined;
  let inscription: string | undefined;
  let notes: string | undefined;

  lines.forEach((line) => {
    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) {
      overviewRows.push({ label: 'Details', value: line });
      return;
    }
    const key = line.slice(0, colonIdx).trim();
    const val = line.slice(colonIdx + 1).trim();
    if (!val) return;

    if (/^flavou?rs?$/i.test(key)) {
      flavors = val.split(',').map((s) => s.trim()).filter(Boolean);
    } else if (/^fillings?$/i.test(key)) {
      val.split(',').forEach((s) => {
        const clean = s.trim();
        if (clean && !/^none$/i.test(clean)) fillings.push(clean);
      });
    } else if (/^frosting/i.test(key)) {
      frostingLines.push(`Frosting: ${val}`);
    } else if (/^colou?rs?/i.test(key)) {
      const cleanColorVal = sanitizeColorString(val);
      if (cleanColorVal) frostingLines.push(`Colour Palette: ${cleanColorVal}`);
    } else if (/decorations?|finishes/i.test(key)) {
      val.split(',').forEach((s) => {
        const clean = s.trim();
        if (clean && !/^none$/i.test(clean)) decorations.push(clean);
      });
    } else if (/lettering|inscription/i.test(key)) {
      inscription = val.replace(/^["“]|["”]$/g, '').trim();
    } else if (/design mode|design direction/i.test(key)) {
      designDirection = val;
    } else if (/notes?|special/i.test(key)) {
      notes = val;
    } else if (!/time needed/i.test(key)) {
      overviewRows.push({ label: key, value: val });
    }
  });

  return {
    overviewRows,
    flavors,
    fillings,
    frostingLines,
    decorations,
    designDirection,
    inscription,
    notes
  };
};

export const SubmittedCakeOrderCard: React.FC<SubmittedCakeOrderCardProps> = ({
  item,
  order,
  bakeryLocation = 'Studio Location',
  cakeFillings,
  decorations,
  acrylicBoxPrices,
  isSpecIssued = false,
  showOwnerPhotoActions = false,
  onViewPhoto,
  onSavePhoto
}) => {
  const cfg = item.customCakeConfig;
  const photos = extractItemInspoPhotos(item);
  const priceText = !isSpecIssued
    ? 'Awaiting Chef Quote'
    : item.unitPrice > 0
    ? formatInvoiceNgn(item.unitPrice * Math.max(1, item.quantity || 1))
    : 'Quoted by Chef';

  // Build structured data either from CustomCakeConfig or graceful legacy fallback
  const legacy = !cfg && item.details ? parseLegacyDetails(item.details) : null;

  const isTiered = Boolean(cfg?.cakeType === 'tiered' && cfg.tiers && cfg.tiers.length > 0);
  const shapeLabel = cfg
    ? cfg.shape === 'custom' && cfg.customShapeName?.trim()
      ? `Custom (${cfg.customShapeName.trim()})`
      : capitalize(cfg.shape || 'circle')
    : undefined;

  const dimensionsLabel = cfg
    ? cfg.shape === 'rectangle' && cfg.rectWidth && cfg.rectLength
      ? `${cfg.rectWidth}” × ${cfg.rectLength}”`
      : `${cfg.inches}” Diameter`
    : undefined;

  const sizeNotation = cfg
    ? cfg.shape === 'rectangle' && cfg.rectWidth && cfg.rectLength
      ? `size ${cfg.rectWidth}×${cfg.rectLength}"${cfg.layers}`
      : `size ${cfg.inches}"${cfg.layers}`
    : undefined;

  // Fillings
  const tierFillingGroups: { tierTitle: string; items: string[] }[] = [];
  const flatFillings: string[] = [];

  if (cfg) {
    if (isTiered && cfg.tiers) {
      cfg.tiers.forEach((tier, idx) => {
        const total = cfg.tiers!.length;
        const tierTitle =
          idx === 0
            ? 'Tier 1 — Bottom'
            : idx === total - 1
            ? `Tier ${tier.tierNumber} — Top`
            : `Tier ${tier.tierNumber} — Middle`;
        const list = (tier.fillings || []).map((fId) => resolveFillingName(fId, cakeFillings));
        if (tier.layers >= 4 && tier.extraHalfFilling) {
          list.push(`${resolveFillingName(tier.extraHalfFilling, cakeFillings)} (Half Filling · Half Price)`);
        }
        if (list.length > 0) {
          tierFillingGroups.push({ tierTitle, items: list });
        }
      });
    } else {
      (cfg.fillings || []).forEach((fId) => {
        flatFillings.push(resolveFillingName(fId, cakeFillings));
      });
      if (cfg.extraHalfFilling && canAddExtraHalfFilling(cfg.cakeType, cfg.layers)) {
        flatFillings.push(
          `${resolveFillingName(cfg.extraHalfFilling, cakeFillings)} (Half Filling · Half Price)`
        );
      }
    }
  } else if (legacy) {
    flatFillings.push(...legacy.fillings);
  }

  // Frosting & Palette
  const frostingType = cfg?.frostingType;
  const colorPalette = cfg
    ? formatPlainColorPalette(
        cfg.customColorsDescription,
        cfg.colorPaletteDescription,
        cfg.selectedColors,
        cfg.frostingColor
      )
    : '';
  const hasFrostingSection = Boolean(
    frostingType || colorPalette || (legacy && legacy.frostingLines.length > 0)
  );

  // Specialty Decorations
  const decorationEntries: { label: string; subnote?: string }[] = [];
  if (cfg?.decorations?.length) {
    cfg.decorations.forEach((dId) => {
      const matched =
        decorations.find((d) => d.id === dId) ||
        INITIAL_DECORATIONS.find((d) => d.id === dId);
      const name = matched?.name || dId;
      let subnote: string | undefined;

      if (dId === 'decor_candles' && cfg.candleSelection) {
        const candleSummary = formatCandleSelectionSummary(cfg.candleSelection);
        if (candleSummary) subnote = candleSummary;
      } else if (dId === 'decor_acrylic_box') {
        const boxPrice =
          cfg.cakeType === 'bento'
            ? acrylicBoxPrices['Bento 5" Box']
            : cfg.cakeType === 'bento_combo'
            ? acrylicBoxPrices['Bento + Cupcakes Combo']
            : acrylicBoxPrices[`Round / Square ${cfg.inches}"`];
        if (boxPrice) {
          subnote = `Acrylic Showcase Box (${formatInvoiceNgn(boxPrice)})`;
        }
      } else if (matched?.pricingMode === 'custom_quote') {
        subnote = 'Quoted individually by Chef Mima';
      }

      decorationEntries.push({ label: name, subnote });
    });
  } else if (legacy?.decorations.length) {
    legacy.decorations.forEach((dec) => decorationEntries.push({ label: dec }));
  }

  // Lettering & Instructions
  const designDirection = cfg?.isBakerFreestyle
    ? 'Baker Freestyle — Artistic Design Authorised'
    : legacy?.designDirection;
  const inscription = cfg?.messageOnCake?.trim() || legacy?.inscription;
  const specialNotes = cfg?.specialDeliveryNotes?.trim() || legacy?.notes;
  const hasInstructionsSection = Boolean(
    designDirection || inscription || specialNotes || photos.length > 0
  );

  // Delivery / Collection Details
  const timeWindowDisplay =
    order.originalRequestedTimeLabel ||
    formatOrderRequestedTimeLabel({
      deliveryWindow: order.originalDeliveryWindow || order.deliveryWindow,
      customTime: order.originalCustomTime !== undefined ? order.originalCustomTime : order.customTime
    });
  const timeStatusSuffix =
    order.timeRequestStatus === 'accepted'
      ? `Confirmed${order.confirmedTimeLabel ? `: ${order.confirmedTimeLabel}` : ''}`
      : order.timeRequestStatus === 'proposed'
      ? `Alternative Proposed: ${order.proposedTimeLabel || 'Pending'}`
      : order.timeRequestStatus === 'declined'
      ? 'Requested Time Declined'
      : order.timeRequestStatus === 'client_declined'
      ? 'Alternative Declined · Unconfirmed'
      : 'Pending Owner Confirmation';
  const dispatchLabel = order.dispatchChannelPreference
    ? DISPATCH_CHANNEL_LABELS[order.dispatchChannelPreference] || order.dispatchChannelPreference
    : "Bakers' Thread";
  const socialPlatform = cfg?.clientSocialPlatform || order.customerSocialPlatform;
  const socialHandle = cfg?.clientSocialHandle || order.customerSocial;

  return (
    <div className="bg-[#FBF7F2] border border-[#C8A49F] rounded-lg overflow-hidden text-xs">
      {/* Header Bar */}
      <div className="px-5 py-4 bg-[#EEE4DA] border-b border-[#C8A49F] flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <span className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#735659]">
            Submitted Custom Cake Request
          </span>
          <h5 className="font-serif text-base font-bold text-[#2D161A] mt-0.5">
            {item.quantity} × {item.name}
          </h5>
        </div>
        <span className="font-mono text-xs font-bold text-[#4D0E13] tabular-nums">
          {priceText}
        </span>
      </div>

      <div className="divide-y divide-[#D8C4AC]/70">
        {/* 1. ORDER OVERVIEW */}
        <div className="px-5 py-4 space-y-2.5">
          <h6 className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
            Order Overview
          </h6>
          {cfg ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2">
              <div className="flex justify-between sm:block gap-2">
                <span className="text-[#735659] block text-[11px]">Cake Type</span>
                <span className="font-semibold text-[#2D161A]">
                  {CAKE_TYPE_DISPLAY[cfg.cakeType] || item.name}
                </span>
              </div>
              {shapeLabel && (
                <div className="flex justify-between sm:block gap-2">
                  <span className="text-[#735659] block text-[11px]">
                    {isTiered ? 'Global Shape' : 'Pan Shape'}
                  </span>
                  <span className="font-semibold text-[#2D161A]">{shapeLabel}</span>
                </div>
              )}
              {isTiered ? (
                <div className="flex justify-between sm:block gap-2">
                  <span className="text-[#735659] block text-[11px]">Tier Structure</span>
                  <span className="font-semibold text-[#2D161A] tabular-nums">
                    {cfg.tiers!.length} Tiers
                  </span>
                </div>
              ) : (
                <>
                  <div className="flex justify-between sm:block gap-2">
                    <span className="text-[#735659] block text-[11px]">Dimensions</span>
                    <span className="font-semibold text-[#2D161A] tabular-nums">
                      {dimensionsLabel} · <span className="font-mono text-[#4D0E13]">{sizeNotation}</span>
                    </span>
                  </div>
                  <div className="flex justify-between sm:block gap-2">
                    <span className="text-[#735659] block text-[11px]">Sponge Layers</span>
                    <span className="font-semibold text-[#2D161A] tabular-nums">
                      {cfg.layers} {cfg.layers === 1 ? 'Layer' : 'Layers'}
                    </span>
                  </div>
                </>
              )}
              {cfg.cakeType === 'bento_combo' &&
                cfg.bentoCupcakeFlavorCounts &&
                Object.values(cfg.bentoCupcakeFlavorCounts).some((n) => n > 0) && (
                  <div className="sm:col-span-2 pt-1">
                    <span className="text-[#735659] block text-[11px]">
                      Combo Cupcakes ({cfg.bentoCupcakesCount || ''} pcs)
                    </span>
                    <span className="font-semibold text-[#2D161A]">
                      {Object.entries(cfg.bentoCupcakeFlavorCounts)
                        .filter(([, n]) => n > 0)
                        .map(([flv, n]) => `${n}× ${flv}`)
                        .join(', ')}
                    </span>
                  </div>
                )}
            </div>
          ) : legacy && legacy.overviewRows.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2">
              {legacy.overviewRows.map((r, i) => (
                <div key={i}>
                  <span className="text-[#735659] block text-[11px]">{r.label}</span>
                  <span className="font-semibold text-[#2D161A]">{r.value}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[#52393B]">{item.details || item.name}</p>
          )}
        </div>

        {/* 2. TIER BREAKDOWN OR SPONGE FLAVOURS */}
        {isTiered && cfg?.tiers ? (
          <div className="px-5 py-4 space-y-3">
            <h6 className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
              Tier Breakdown
            </h6>
            <div className="grid grid-cols-1 gap-3">
              {cfg.tiers.map((tier, idx) => {
                const total = cfg.tiers!.length;
                const roleTitle =
                  idx === 0
                    ? 'TIER 1 — BOTTOM'
                    : idx === total - 1
                    ? `TIER ${tier.tierNumber} — TOP`
                    : `TIER ${tier.tierNumber} — MIDDLE`;
                const dimText =
                  cfg.shape === 'rectangle' && tier.rectWidth && tier.rectLength
                    ? `${tier.rectWidth}” × ${tier.rectLength}”`
                    : `${tier.inches}” Diameter`;
                const tierNotation =
                  cfg.shape === 'rectangle' && tier.rectWidth && tier.rectLength
                    ? `size ${tier.rectWidth}×${tier.rectLength}"${tier.layers}`
                    : `size ${tier.inches}"${tier.layers}`;

                return (
                  <div
                    key={tier.tierNumber}
                    className="bg-white border border-[#D8C4AC] rounded-md p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between border-b border-[#EEE4DA] pb-1.5">
                      <span className="text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-[#4D0E13]">
                        {roleTitle}
                      </span>
                      <span className="text-[11px] font-mono text-[#735659] tabular-nums">
                        {tierNotation}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                      <div>
                        <span className="text-[#735659] block text-[11px]">Shape &amp; Size</span>
                        <span className="font-semibold text-[#2D161A]">
                          {shapeLabel} · {dimText}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#735659] block text-[11px]">Layers</span>
                        <span className="font-semibold text-[#2D161A] tabular-nums">
                          {tier.layers} {tier.layers === 1 ? 'Layer' : 'Layers'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#735659] block text-[11px]">Sponge Flavours</span>
                        <span className="font-semibold text-[#2D161A]">
                          {tier.flavors.length > 0 ? tier.flavors.join(', ') : 'Chef selection'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          ((cfg && cfg.flavors?.length > 0) || (legacy && legacy.flavors.length > 0)) && (
            <div className="px-5 py-4 space-y-2">
              <h6 className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
                Sponge Flavours
              </h6>
              <ul className="space-y-1 text-[#2D161A] list-disc pl-5 font-medium">
                {(cfg ? cfg.flavors : legacy?.flavors || []).map((flv, idx) => (
                  <li key={idx}>{flv}</li>
                ))}
              </ul>
            </div>
          )
        )}

        {/* 3. INTERIOR FILLINGS */}
        {(tierFillingGroups.length > 0 || flatFillings.length > 0) && (
          <div className="px-5 py-4 space-y-2.5">
            <h6 className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
              Interior Fillings
            </h6>
            {tierFillingGroups.length > 0 ? (
              <div className="space-y-3">
                {tierFillingGroups.map((grp, gIdx) => (
                  <div key={gIdx} className="space-y-1">
                    <p className="font-serif font-bold text-[#2D161A] text-xs">{grp.tierTitle}</p>
                    <ul className="space-y-0.5 text-[#52393B] list-disc pl-5">
                      {grp.items.map((fill, fIdx) => (
                        <li key={fIdx}>{fill}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
              <ul className="space-y-1 text-[#2D161A] list-disc pl-5">
                {flatFillings.map((fill, idx) => (
                  <li key={idx}>{fill}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* 4. FROSTING & COLOUR PALETTE */}
        {hasFrostingSection && (
          <div className="px-5 py-4 space-y-2">
            <h6 className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
              Frosting &amp; Colour Palette
            </h6>
            {cfg ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2">
                {frostingType && (
                  <div>
                    <span className="text-[#735659] block text-[11px]">Frosting Finish</span>
                    <span className="font-semibold text-[#2D161A]">{frostingType}</span>
                  </div>
                )}
                {colorPalette && (
                  <div>
                    <span className="text-[#735659] block text-[11px]">Colour Palette</span>
                    <span className="font-semibold text-[#2D161A]">{colorPalette}</span>
                  </div>
                )}
              </div>
            ) : (
              <ul className="space-y-1 text-[#2D161A] list-disc pl-5">
                {legacy?.frostingLines.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* 5. SPECIALTY DECORATIONS */}
        {decorationEntries.length > 0 && (
          <div className="px-5 py-4 space-y-2">
            <h6 className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
              Specialty Decorations
            </h6>
            <ul className="space-y-1.5 text-[#2D161A] list-disc pl-5">
              {decorationEntries.map((dec, idx) => (
                <li key={idx}>
                  <span className="font-semibold">{dec.label}</span>
                  {dec.subnote && (
                    <span className="block text-[11px] text-[#735659] mt-0.5">{dec.subnote}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 6. LETTERING & DESIGN INSTRUCTIONS */}
        {hasInstructionsSection && (
          <div className="px-5 py-4 space-y-3">
            <h6 className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
              Lettering &amp; Design Instructions
            </h6>
            <div className="space-y-2 text-[#2D161A]">
              {designDirection && (
                <div>
                  <span className="text-[#735659] block text-[11px]">Design Direction</span>
                  <span className="font-semibold">{designDirection}</span>
                </div>
              )}
              {inscription && (
                <div>
                  <span className="text-[#735659] block text-[11px]">Cake Inscription</span>
                  <span className="font-serif italic font-semibold text-sm">“{inscription}”</span>
                </div>
              )}
              {specialNotes && (
                <div>
                  <span className="text-[#735659] block text-[11px]">Special Notes</span>
                  <p className="text-[#52393B] leading-relaxed">{specialNotes}</p>
                </div>
              )}
            </div>

            {photos.length > 0 && (
              <div className="pt-1 space-y-2">
                <span className="text-[#735659] block text-[11px]">
                  Reference Inspiration Photos ({photos.length})
                </span>
                <div className="flex flex-wrap gap-3">
                  {photos.map((photoUrl, pIdx) => (
                    <div key={pIdx} className="space-y-1.5">
                      <div
                        className={`w-20 h-20 rounded border border-[#C8A49F] overflow-hidden bg-white ${
                          onViewPhoto ? 'cursor-pointer hover:opacity-90 transition' : ''
                        }`}
                        onClick={() => onViewPhoto && onViewPhoto(photos, pIdx, item.name)}
                      >
                        <img
                          src={photoUrl}
                          alt={`${item.name} reference ${pIdx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      {showOwnerPhotoActions && (
                        <div className="flex items-center gap-1.5">
                          {onViewPhoto && (
                            <button
                              type="button"
                              onClick={() => onViewPhoto(photos, pIdx, item.name)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 border border-[#C8A49F] bg-white hover:bg-[#EEE4DA] text-[#34080C] rounded text-[10px] font-semibold transition"
                            >
                              <Eye className="w-3 h-3" /> View
                            </button>
                          )}
                          {onSavePhoto && (
                            <button
                              type="button"
                              onClick={() => onSavePhoto(photoUrl, order.orderNumber, pIdx)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 border border-[#C8A49F] bg-white hover:bg-[#EEE4DA] text-[#34080C] rounded text-[10px] font-semibold transition"
                            >
                              <Download className="w-3 h-3" /> Save
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 7. DELIVERY / COLLECTION DETAILS */}
        <div className="px-5 py-4 space-y-2.5 bg-[#F6EFEA]/70">
          <h6 className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
            Delivery / Collection Details
          </h6>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2">
            <div>
              <span className="text-[#735659] block text-[11px]">Scheduled Date</span>
              <span className="font-semibold text-[#2D161A]">
                {formatReadableDate(order.scheduledDate)}
              </span>
            </div>
            <div>
              <span className="text-[#735659] block text-[11px]">Requested Time Window</span>
              <span className="font-semibold text-[#2D161A] block">{timeWindowDisplay}</span>
              <span className="text-[10px] font-mono text-[#735659] block mt-0.5">
                {timeStatusSuffix}
              </span>
            </div>
            <div>
              <span className="text-[#735659] block text-[11px]">Fulfilment Method</span>
              <span className="font-semibold text-[#2D161A]">
                {order.fulfillmentMethod === 'pickup' ? 'Studio Pickup' : 'Courier Delivery'}
              </span>
            </div>
            <div>
              <span className="text-[#735659] block text-[11px]">
                {order.fulfillmentMethod === 'pickup' ? 'Pickup Location' : 'Delivery Address'}
              </span>
              <span className="font-semibold text-[#2D161A]">
                {order.fulfillmentMethod === 'pickup'
                  ? bakeryLocation
                  : order.deliveryAddress || bakeryLocation}
              </span>
            </div>
            <div className="sm:col-span-2">
              <span className="text-[#735659] block text-[11px]">Specification Dispatch Channel</span>
              <span className="font-semibold text-[#2D161A]">
                {dispatchLabel}
                {order.dispatchChannelPreference === 'social' && (socialPlatform || socialHandle)
                  ? ` — ${[socialPlatform, socialHandle].filter(Boolean).join(' · ')}`
                  : ''}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
