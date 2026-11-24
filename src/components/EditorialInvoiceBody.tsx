import React, { useState } from 'react';
import { InvoiceStage, Order, OrderSpecification } from '../types';
import { useBakery } from '../context/BakeryContext';
import { buildStructuredInvoiceData, formatInvoiceNgn } from '../utils/invoiceData';
import { BrandLogo } from './BrandLogo';
import { Copy, Check } from 'lucide-react';

interface EditorialInvoiceBodyProps {
  order: Order;
  specification?: OrderSpecification;
  docType: 'invoice' | 'specification';
  stage: InvoiceStage;
}

const PatisserieLineArtFlourish: React.FC = () => (
  <svg
    viewBox="0 0 360 36"
    className="w-52 sm:w-64 h-7 mx-auto text-[#4D0E13]"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M22 19h18l-2.5 11h-13L22 19z" />
    <path d="M21 19c0-4.5 4-8 10-8s10 3.5 10 8" />
    <circle cx="31" cy="8" r="2.2" />
    <ellipse cx="86" cy="20" rx="13" ry="7" />
    <path d="M77 16c3 2.5 6 4 9 4s6-1.5 9-4" />
    <circle cx="86" cy="13" r="2" />
    <path d="M133 28h24v-12l-18-6-6 6v12z" />
    <path d="M133 20h24M133 24h24" />
    <circle cx="195" cy="19" r="10" />
    <circle cx="195" cy="19" r="3.5" />
    <path d="M187 16c3 2 6-1 9 1s5-2 7 0" />
    <path d="M240 20h18l-2 10h-14l-2-10z" />
    <path d="M241 20c1-5 15-5 16 0M244 15c2-4 8-4 10 0M249 10v2" />
    <path d="M294 28h24v-9c0-5-24-5-24 0v9z" />
    <path d="M300 16l2 4M306 15l2 4M312 16l2 4" />
  </svg>
);

export const EditorialInvoiceBody: React.FC<EditorialInvoiceBodyProps> = ({
  order,
  specification,
  docType,
  stage
}) => {
  const { bakerySettings, menuItems, cakeFillings, decorations, notify } = useBakery();
  const [copiedBank, setCopiedBank] = useState(false);

  const data = buildStructuredInvoiceData({
    order,
    specification,
    docType,
    stage,
    bakerySettings,
    menuItems,
    cakeFillings,
    decorations
  });

  const { breakdown } = data;
  const isInvoice = docType === 'invoice';
  const showBankDetails =
    isInvoice && !breakdown.isBakedGoodsOnly && breakdown.isSpecIssued;

  const handleCopyAccount = () => {
    const accountText = `Account Name: ${bakerySettings.accountName}\nAccount Number: ${bakerySettings.accountNumber}\nBank: ${bakerySettings.bankName}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(accountText);
    }
    setCopiedBank(true);
    notify('Account details copied!', 'success');
    setTimeout(() => setCopiedBank(false), 2500);
  };

  const primaryCakeName = data.customCakeSections[0]?.cakeName;

  const stageHeadingLabel = !isInvoice
    ? breakdown.isJointOrder
      ? 'BESPOKE JOINT CAKE SPECIFICATION'
      : 'BESPOKE CUSTOM CAKE SPECIFICATION'
    : breakdown.isBakedGoodsOnly
    ? ''
    : !breakdown.isSplitPayment
    ? breakdown.isJointOrder
      ? '100% FULL PAYMENT JOINT INVOICE'
      : '100% FULL PAYMENT INVOICE'
    : stage === 'initial'
    ? breakdown.isJointOrder
      ? `FIRST JOINT INVOICE · INITIAL PAYMENT (${breakdown.initialPercent}% CAKE + 100% BAKED GOODS)`
      : `FIRST INVOICE · INITIAL PAYMENT (${breakdown.initialPercent}%)`
    : breakdown.isJointOrder
    ? `SECOND JOINT INVOICE · FINAL BALANCE (${breakdown.finalPercent}% CUSTOM CAKE ONLY)`
    : `SECOND INVOICE · FINAL BALANCE (${breakdown.finalPercent}%)`;

  return (
    <div className="bg-[#FBF7F2] text-[#2D161A] font-sans w-full max-w-full box-border">
      {/* Top Signature Burgundy Ribbon */}
      <div className="h-2 w-full bg-[#4D0E13]" aria-hidden="true" />
      <div className="px-5 sm:px-12 py-8 sm:py-10 space-y-7">
      {/* ===================================================================== */}
      {/* 1. CLEAN STATIONERY HEADER                                            */}
      {/* ===================================================================== */}
      {breakdown.isBakedGoodsOnly ? (
        <header className="text-center space-y-2.5 pb-6 border-b-2 border-[#C8A49F]">
          <PatisserieLineArtFlourish />
          <h1 className="text-lg sm:text-xl font-serif font-bold tracking-[0.16em] uppercase text-[#4D0E13] break-words">
            {bakerySettings.bakeryName}
          </h1>
          <p className="text-xs italic font-serif text-[#735659] max-w-md mx-auto break-words">
            {bakerySettings.tagline}
          </p>
          <div className="pt-2">
            <h2 className="text-2xl sm:text-3xl font-serif font-light tracking-[0.32em] text-[#34080C] pl-[0.32em]">
              INVOICE
            </h2>
          </div>
        </header>
      ) : (
        <header className="pb-6 border-b-2 border-[#C8A49F] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <BrandLogo
                size="md"
                variant="seal"
                className="shrink-0 border border-[#C8A49F]"
              />
              <div className="min-w-0 space-y-0.5">
                <h1 className="text-base sm:text-xl font-serif font-bold tracking-[0.12em] uppercase text-[#4D0E13] break-words">
                  {bakerySettings.bakeryName}
                </h1>
                <p className="text-xs italic font-serif text-[#735659] break-words">
                  {bakerySettings.tagline}
                </p>
                <p className="text-[11px] font-mono text-[#735659] break-words">
                  {bakerySettings.location}
                </p>
              </div>
            </div>

            <div className="sm:text-right shrink-0">
              <h2 className="text-xl sm:text-2xl font-serif font-semibold tracking-[0.12em] text-[#34080C] leading-tight">
                {!isInvoice
                  ? breakdown.isJointOrder
                    ? 'BESPOKE JOINT CAKE SPECIFICATION'
                    : 'BESPOKE CUSTOM CAKE SPECIFICATION'
                  : breakdown.isJointOrder
                  ? 'JOINT INVOICE'
                  : 'INVOICE'}
              </h2>
              <p className="text-[11px] font-mono text-[#4D0E13] font-semibold mt-1.5">
                {data.docRef} · Ref: {order.orderNumber}
              </p>
              {!isInvoice && primaryCakeName && (
                <p className="text-xs font-serif italic text-[#52393B] mt-0.5">
                  {primaryCakeName}
                </p>
              )}
            </div>
          </div>

          {stageHeadingLabel && (
            <div className="bg-[#EEE4DA] border border-[#C8A49F] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] sm:text-xs font-mono font-bold tracking-[0.14em] uppercase text-[#4D0E13] break-words">
                {stageHeadingLabel}
              </p>
              {!isInvoice && (
                <span className="text-[11px] font-mono font-semibold text-[#52393B]">
                  Order Ref: {order.orderNumber}
                </span>
              )}
            </div>
          )}
        </header>
      )}

      {/* ===================================================================== */}
      {/* 2. METADATA BLOCK (BAKED GOODS VS CUSTOM / JOINT)                     */}
      {/* ===================================================================== */}
      {breakdown.isBakedGoodsOnly ? (
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-y-2.5 gap-x-8 text-xs border-b border-[#D8C4AC] pb-6">
          <div className="space-y-1.5 min-w-0">
            <p className="break-words">
              <span className="text-[#735659]">Prepared for:</span>{' '}
              <strong className="font-semibold text-[#2D161A]">{order.customerName}</strong>
            </p>
            {order.customerPhone && (
              <p className="text-[11px] font-mono text-[#735659] break-all">
                {order.customerPhone}
              </p>
            )}
            <p className="break-words">
              <span className="text-[#735659]">Order:</span>{' '}
              <strong className="font-mono text-[#4D0E13]">{order.orderNumber}</strong>
              <span className="text-[#735659]"> · {data.docRef}</span>
            </p>
          </div>

          <div className="space-y-1.5 sm:text-right min-w-0">
            <p className="break-words">
              <span className="text-[#735659]">Date:</span>{' '}
              <strong className="text-[#2D161A]">{data.issuedDateFormatted}</strong>
            </p>
            <p className="break-words">
              <span className="text-[#735659]">Scheduled for:</span>{' '}
              <strong className="text-[#2D161A]">{data.scheduledDateAndTimeLabel}</strong>
            </p>
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs border-b border-[#D8C4AC] pb-6">
          <div className="space-y-1.5 min-w-0">
            <h3 className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
              {!isInvoice ? 'SPECIFICATION DETAILS' : 'INVOICE DETAILS'}
            </h3>
            <p className="break-words">
              <span className="text-[#735659]">Document No.:</span>{' '}
              <strong className="font-mono text-[#2D161A]">{data.docRef}</strong>
            </p>
            <p className="break-words">
              <span className="text-[#735659]">Order Reference:</span>{' '}
              <strong className="font-mono text-[#2D161A]">{order.orderNumber}</strong>
            </p>
            <p className="break-words">
              <span className="text-[#735659]">Issued:</span>{' '}
              <strong className="text-[#2D161A]">{data.issuedDateFormatted}</strong>
            </p>
          </div>

          <div className="space-y-1.5 min-w-0">
            <h3 className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
              BILLED TO
            </h3>
            <p className="font-serif font-bold text-sm text-[#2D161A] break-words">
              {order.customerName}
            </p>
            <p className="font-mono text-[#52393B] break-all">
              Contact: {order.customerPhone}
            </p>
            <p className="text-[#52393B] break-words">
              Occasion: <strong className="text-[#2D161A]">{order.eventType}</strong>
            </p>
          </div>

          <div className="space-y-1.5 min-w-0">
            <h3 className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
              SCHEDULE &amp; FULFILMENT
            </h3>
            <p className="break-words">
              <span className="text-[#735659]">Date:</span>{' '}
              <strong className="text-[#2D161A]">{data.scheduledDateFormatted}</strong>
            </p>
            <p className="break-words">
              <span className="text-[#735659]">Time:</span>{' '}
              <strong className="text-[#2D161A]">{data.timeWindowLabel}</strong>
            </p>
            <p className="break-words">
              <span className="text-[#735659]">Fulfilment:</span>{' '}
              <strong className="text-[#2D161A]">
                {order.fulfillmentMethod === 'pickup' ? 'Studio Pickup' : 'Courier Delivery'}
              </strong>
            </p>
            <p className="break-words text-[#52393B]">
              <span className="text-[#735659]">
                {order.fulfillmentMethod === 'pickup' ? 'Location:' : 'Address:'}
              </span>{' '}
              {order.fulfillmentMethod === 'pickup'
                ? bakerySettings.location
                : order.deliveryAddress || bakerySettings.location}
            </p>
            {order.fulfillmentMethod === 'delivery' && order.dispatchRiderPhone && (
              <p className="font-mono text-[11px] text-[#4D0E13] break-words">
                Rider: {order.dispatchRiderPhone}
              </p>
            )}
            {order.fulfillmentMethod === 'pickup' && order.pickupCode && (
              <p className="font-mono text-[11px] font-bold text-[#4D0E13] break-words">
                Pickup Code: {order.pickupCode}
                {order.pickupCodeUsed ? ' (COLLECTED)' : ''}
              </p>
            )}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* 3. CUSTOM CAKE SPECIFICATIONS & COST BREAKDOWN                        */}
      {/* ===================================================================== */}
      {data.customCakeSections.length > 0 && (
        <section className="space-y-6 border-b border-[#D8C4AC] pb-7">
          {!isInvoice ? (
            data.customCakeSections.map((cakeSec) => (
              <div key={cakeSec.id} className="space-y-6 text-xs">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[#D8C4AC]">
                  <div>
                    <span className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#735659]">
                      Official Bespoke Commission
                    </span>
                    <h3 className="font-serif text-lg font-bold text-[#2D161A]">
                      {cakeSec.cakeName}
                    </h3>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#4D0E13] tabular-nums">
                    {cakeSec.orderQuantityLabel} · Ref: {order.orderNumber}
                  </span>
                </div>

                {/* 01 — CAKE DETAILS */}
                {cakeSec.detailsRows.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
                      01 — CAKE DETAILS
                    </h4>
                    <div className="bg-white border border-[#C8A49F] divide-y divide-[#E6D9CD]">
                      {cakeSec.detailsRows
                        .filter((r) => !/^tier\s+\d+/i.test(r.spec))
                        .map((row, idx) => (
                          <div key={idx} className="grid grid-cols-12 px-4 py-2.5 gap-3">
                            <span className="col-span-4 text-[#735659] font-medium break-words">
                              {row.spec}
                            </span>
                            <span className="col-span-8 text-[#2D161A] font-semibold break-words">
                              {row.selection}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {/* 02 — DYNAMIC CAKE CONFIGURATION (Specification Only) */}
                {cakeSec.tierConfigs.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
                      {cakeSec.configSectionTitle}
                    </h4>
                    <div className="grid grid-cols-1 gap-3">
                      {cakeSec.tierConfigs.map((tier, tIdx) => (
                        <div
                          key={tIdx}
                          className="bg-white border border-[#C8A49F] p-4 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#EEE4DA]">
                            <span className="font-serif font-bold text-sm text-[#4D0E13]">
                              {tier.title}
                            </span>
                            {tier.notation && (
                              <span className="font-mono text-[11px] text-[#735659] tabular-nums">
                                {tier.notation}
                              </span>
                            )}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                              <span className="text-[#735659] block text-[11px]">Shape &amp; Dimensions</span>
                              <span className="font-semibold text-[#2D161A]">
                                {tier.shape} · {tier.dimensions}
                              </span>
                            </div>
                            {tier.layersLabel && (
                              <div>
                                <span className="text-[#735659] block text-[11px]">Sponge Layers</span>
                                <span className="font-semibold text-[#2D161A] tabular-nums">
                                  {tier.layersLabel}
                                </span>
                              </div>
                            )}
                            <div>
                              <span className="text-[#735659] block text-[11px]">Selected Flavours</span>
                              <span className="font-semibold text-[#2D161A]">
                                {tier.flavors.join(', ')}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 03 — INTERIOR FILLINGS & COST BREAKDOWN */}
                {(cakeSec.tierFillingsCostGroups.length > 0 || cakeSec.interiorFillings.length > 0) && (
                  <div className="space-y-2.5">
                    <h4 className="text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
                      03 — INTERIOR FILLINGS &amp; COST BREAKDOWN
                    </h4>
                    <div className="bg-white border border-[#C8A49F] divide-y divide-[#E6D9CD]">
                      {cakeSec.tierFillingsCostGroups.length > 0 ? (
                        <>
                          {cakeSec.tierFillingsCostGroups.map((grp, gIdx) => (
                            <div key={gIdx} className="p-4 space-y-2">
                              <p className="font-serif font-bold text-sm text-[#4D0E13]">
                                {grp.groupTitle}
                              </p>
                              <div className="space-y-1.5">
                                {grp.rows.map((fRow, rIdx) => (
                                  <div
                                    key={rIdx}
                                    className="flex items-baseline justify-between gap-4 text-[#2D161A]"
                                  >
                                    <span className="break-words">{fRow.name}</span>
                                    <span className="font-mono font-semibold tabular-nums shrink-0">
                                      {formatInvoiceNgn(fRow.amount)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                              <div className="flex items-baseline justify-between pt-2 border-t border-dashed border-[#D8C4AC] font-semibold text-[#4D0E13]">
                                <span>Subtotal</span>
                                <span className="font-mono tabular-nums">
                                  {formatInvoiceNgn(grp.subtotal)}
                                </span>
                              </div>
                            </div>
                          ))}
                          <div className="px-4 py-3 bg-[#EEE4DA] flex items-center justify-between font-bold text-[#34080C]">
                            <span className="font-mono text-[11px] uppercase tracking-wider">
                              TOTAL INTERIOR FILLINGS
                            </span>
                            <span className="font-mono text-sm tabular-nums">
                              {formatInvoiceNgn(cakeSec.totalFillingsAmount)}
                            </span>
                          </div>
                        </>
                      ) : (
                        <ul className="p-4 space-y-1 text-[#52393B] list-disc pl-8">
                          {cakeSec.interiorFillings.map((fill, i) => (
                            <li key={i}>{fill}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}

                {/* 04 — FROSTING & COLOUR PALETTE */}
                {cakeSec.frostingAndColors.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
                      04 — FROSTING &amp; COLOUR PALETTE
                    </h4>
                    <div className="bg-white border border-[#C8A49F] p-4 space-y-1.5 text-[#2D161A]">
                      {cakeSec.frostingAndColors.map((line, i) => (
                        <p key={i} className="break-words font-medium">
                          {line}
                        </p>
                      ))}
                    </div>
                  </div>
                )}

                {/* 05 — SPECIALTY DECORATIONS */}
                {(cakeSec.finishesAndPackaging.length > 0 ||
                  (cakeSec.costStructure?.decorations.rows.length ?? 0) > 0) && (
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
                      05 — SPECIALTY DECORATIONS
                    </h4>
                    <div className="bg-white border border-[#C8A49F] divide-y divide-[#E6D9CD]">
                      {cakeSec.costStructure && cakeSec.costStructure.decorations.rows.length > 0 ? (
                        <>
                          {cakeSec.costStructure.decorations.rows.map((dRow, dIdx) => (
                            <div
                              key={dIdx}
                              className="px-4 py-2.5 flex items-baseline justify-between gap-4"
                            >
                              <span className="text-[#2D161A] font-medium break-words">
                                {dRow.name}
                              </span>
                              <span className="font-mono font-semibold text-[#2D161A] tabular-nums shrink-0">
                                {dRow.isQuotedPending ? 'Quoted' : formatInvoiceNgn(dRow.amount)}
                              </span>
                            </div>
                          ))}
                          <div className="px-4 py-2.5 bg-[#EEE4DA] flex items-center justify-between font-bold text-[#4D0E13]">
                            <span>Specialty Decorations Subtotal</span>
                            <span className="font-mono tabular-nums">
                              {formatInvoiceNgn(cakeSec.costStructure.decorations.subtotal)}
                            </span>
                          </div>
                        </>
                      ) : (
                        <ul className="p-4 space-y-1.5 text-[#2D161A] list-disc pl-8">
                          {cakeSec.finishesAndPackaging.map((dec, i) => (
                            <li key={i} className="break-words">
                              {dec}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}

                {/* 06 — LETTERING & DESIGN INSTRUCTIONS */}
                {(cakeSec.designDirection ||
                  cakeSec.inscription ||
                  cakeSec.specialNotes ||
                  cakeSec.hasReferencePhoto) && (
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
                      06 — LETTERING &amp; DESIGN INSTRUCTIONS
                    </h4>
                    <div className="bg-white border border-[#C8A49F] p-4 space-y-2 text-[#2D161A]">
                      {cakeSec.designDirection && (
                        <p className="break-words">
                          <span className="text-[#735659] font-medium">Design Direction:</span>{' '}
                          <span className="font-semibold">{cakeSec.designDirection}</span>
                        </p>
                      )}
                      {cakeSec.inscription && (
                        <p className="break-words">
                          <span className="text-[#735659] font-medium">Cake Inscription:</span>{' '}
                          <span className="font-serif italic font-semibold">
                            “{cakeSec.inscription}”
                          </span>
                        </p>
                      )}
                      {cakeSec.specialNotes && (
                        <p className="break-words">
                          <span className="text-[#735659] font-medium">Special Notes:</span>{' '}
                          <span>{cakeSec.specialNotes}</span>
                        </p>
                      )}
                      {cakeSec.hasReferencePhoto && (
                        <p className="text-[#735659] italic text-[11px]">
                          Reference inspiration photos attached to order record.
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* 07 — PRICING SUMMARY */}
                <div className="space-y-2.5">
                  <h4 className="text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
                    07 — PRICING SUMMARY
                  </h4>
                  {!breakdown.isSpecIssued ? (
                    <div className="bg-white border border-[#D8C4AC] p-4 text-[#4D0E13] font-medium">
                      Official specification &amp; pricing pending — Chef Mima is finalising your custom quote.
                    </div>
                  ) : (
                    <div className="bg-white border border-[#C8A49F] divide-y divide-[#E6D9CD]">
                      <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                        <span className="text-[#2D161A]">Base Cake Price</span>
                        <span className="font-mono font-semibold text-[#2D161A] tabular-nums">
                          {formatInvoiceNgn(cakeSec.pricingSummary.baseCakePrice)}
                        </span>
                      </div>
                      <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                        <span className="text-[#2D161A]">Interior Fillings</span>
                        <span className="font-mono font-semibold text-[#2D161A] tabular-nums">
                          {formatInvoiceNgn(cakeSec.pricingSummary.interiorFillingsTotal)}
                        </span>
                      </div>
                      <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                        <span className="text-[#2D161A]">Specialty Decorations</span>
                        <span className="font-mono font-semibold text-[#2D161A] tabular-nums">
                          {formatInvoiceNgn(cakeSec.pricingSummary.specialtyDecorationsTotal)}
                        </span>
                      </div>
                      {cakeSec.pricingSummary.additionalExtrasTotal > 0 && (
                        <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                          <span className="text-[#2D161A]">Additional Extras</span>
                          <span className="font-mono font-semibold text-[#2D161A] tabular-nums">
                            {formatInvoiceNgn(cakeSec.pricingSummary.additionalExtrasTotal)}
                          </span>
                        </div>
                      )}
                      {cakeSec.pricingSummary.bakedGoodsTotal > 0 && (
                        <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                          <span className="text-[#2D161A]">
                            Baked Goods Total (100% Payment Upfront · Non-Splittable)
                          </span>
                          <span className="font-mono font-semibold text-[#2D161A] tabular-nums">
                            {formatInvoiceNgn(cakeSec.pricingSummary.bakedGoodsTotal)}
                          </span>
                        </div>
                      )}
                      {cakeSec.pricingSummary.rushFee > 0 && (
                        <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                          <span className="text-[#4D0E13]">Express 24h Priority Rush</span>
                          <span className="font-mono font-semibold text-[#4D0E13] tabular-nums">
                            {formatInvoiceNgn(cakeSec.pricingSummary.rushFee)}
                          </span>
                        </div>
                      )}
                      <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                        <span className="text-[#2D161A]">Courier Logistics</span>
                        <span className="font-mono font-semibold text-[#2D161A] tabular-nums">
                          {formatInvoiceNgn(cakeSec.pricingSummary.deliveryFee, true)}
                        </span>
                      </div>
                      {cakeSec.pricingSummary.discountsTotal > 0 && (
                        <div className="px-4 py-2.5 flex items-center justify-between gap-4">
                          <span className="text-emerald-800">Discounts</span>
                          <span className="font-mono font-semibold text-emerald-800 tabular-nums">
                            -{formatInvoiceNgn(cakeSec.pricingSummary.discountsTotal)}
                          </span>
                        </div>
                      )}
                      <div className="px-4 py-3 bg-[#34080C] text-[#FBF7F2] flex items-center justify-between gap-4 font-bold text-sm">
                        <span className="font-serif tracking-wide">FINAL QUOTATION</span>
                        <span className="font-mono tabular-nums">
                          {formatInvoiceNgn(cakeSec.pricingSummary.finalQuotation)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))
          ) : (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-xs font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
                  {breakdown.isJointOrder
                    ? 'SECTION A · BESPOKE CUSTOM CAKE SPECIFICATIONS'
                    : 'BESPOKE CUSTOM CAKE SPECIFICATIONS'}
                </h3>
                {breakdown.isJointOrder && (
                  <span className="text-[11px] font-mono text-[#735659]">
                    {breakdown.isSplitPayment
                      ? `Split Eligible (${breakdown.initialPercent}% / ${breakdown.finalPercent}%)`
                      : '100% Full Payment'}
                  </span>
                )}
              </div>

              {data.customCakeSections.map((cakeSec) => (
                <div key={cakeSec.id} className="space-y-5 text-xs">
                  <p className="text-sm text-[#2D161A]">
                    <span className="text-[#735659]">Order Quantity:</span>{' '}
                    <strong className="font-serif text-base font-bold text-[#2D161A]">
                      {cakeSec.orderQuantityLabel}
                    </strong>
                  </p>

                  {/* Cake Details Table */}
                  {cakeSec.detailsRows.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="font-serif font-bold text-sm text-[#2D161A]">
                        Cake Details
                      </h4>
                      <div className="bg-white border border-[#C8A49F] overflow-hidden">
                        <div className="grid grid-cols-12 bg-[#4D0E13] px-4 py-2 text-[10px] font-mono font-bold uppercase tracking-wider text-[#FBF7F2]">
                          <span className="col-span-4 sm:col-span-4">Specification</span>
                          <span className="col-span-8 sm:col-span-8">Selection</span>
                        </div>
                        <div className="divide-y divide-[#E6D9CD]">
                          {cakeSec.detailsRows.map((row, idx) => (
                            <div key={idx} className="grid grid-cols-12 px-4 py-2.5 gap-3">
                              <span className="col-span-4 text-[#735659] font-medium break-words">
                                {row.spec}
                              </span>
                              <span className="col-span-8 text-[#2D161A] font-semibold break-words">
                                {row.selection}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Separated Bullet Lists */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {cakeSec.interiorFillings.length > 0 && (
                      <div className="space-y-1.5 min-w-0">
                        <h4 className="font-serif font-bold text-sm text-[#2D161A]">
                          Interior Fillings
                        </h4>
                        <ul className="space-y-1 text-[#52393B] list-disc pl-5">
                          {cakeSec.interiorFillings.map((fill, i) => (
                            <li key={i} className="break-words">
                              {fill}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {cakeSec.frostingAndColors.length > 0 && (
                      <div className="space-y-1.5 min-w-0">
                        <h4 className="font-serif font-bold text-sm text-[#2D161A]">
                          Frosting &amp; Colour Palette
                        </h4>
                        <ul className="space-y-1 text-[#52393B] list-disc pl-5">
                          {cakeSec.frostingAndColors.map((line, i) => (
                            <li key={i} className="break-words">
                              {line}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {cakeSec.finishesAndPackaging.length > 0 && (
                    <div className="space-y-1.5">
                      <h4 className="font-serif font-bold text-sm text-[#2D161A]">
                        Finishes &amp; Packaging
                      </h4>
                      <ul className="space-y-1 text-[#52393B] list-disc pl-5">
                        {cakeSec.finishesAndPackaging.map((dec, i) => (
                          <li key={i} className="break-words">
                            {dec}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {(cakeSec.designDirection || cakeSec.inscription || cakeSec.specialNotes || cakeSec.hasReferencePhoto) && (
                    <div className="space-y-1.5 pt-1 text-[#2D161A]">
                      {cakeSec.designDirection && (
                        <p className="break-words">
                          <span className="text-[#735659] font-medium">Design Direction:</span>{' '}
                          <span className="font-semibold">{cakeSec.designDirection}</span>
                        </p>
                      )}
                      {cakeSec.inscription && (
                        <p className="break-words">
                          <span className="text-[#735659] font-medium">Cake Inscription:</span>{' '}
                          <span className="font-serif italic font-semibold">“{cakeSec.inscription}”</span>
                        </p>
                      )}
                      {cakeSec.specialNotes && (
                        <p className="break-words">
                          <span className="text-[#735659] font-medium">Special Notes:</span>{' '}
                          <span>{cakeSec.specialNotes}</span>
                        </p>
                      )}
                      {cakeSec.hasReferencePhoto && (
                        <p className="text-[#735659] italic text-[11px]">
                          Reference Inspiration Photo attached to order record.
                        </p>
                      )}
                    </div>
                  )}

                  {/* CAKE COST BREAKDOWN (4-Column Structured Table) */}
                  {cakeSec.costStructure && (
                    <div className="space-y-2.5 pt-2">
                      <div className="flex items-baseline justify-between gap-2">
                        <h4 className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-[#4D0E13]">
                          CAKE COST BREAKDOWN
                        </h4>
                      </div>
                      <div className="bg-white border border-[#C8A49F] overflow-x-auto">
                        <table className="w-full border-collapse text-xs min-w-[440px]">
                          <thead>
                            <tr className="bg-[#4D0E13] text-[#FBF7F2] text-[10px] font-mono font-bold uppercase tracking-wider">
                              <th className="text-left px-4 py-2.5 w-[50%]">Description</th>
                              <th className="text-center px-3 py-2.5 w-[10%]">Qty.</th>
                              <th className="text-right px-3 py-2.5 w-[20%]">Amount</th>
                              <th className="text-right px-4 py-2.5 w-[20%]">Subtotal</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E6D9CD]">
                            <tr className="bg-[#EEE4DA]">
                              <td colSpan={4} className="px-4 py-1.5 font-serif font-bold text-[#4D0E13]">
                                Cake
                              </td>
                            </tr>
                            <tr>
                              <td className="px-4 py-2 text-[#2D161A]">
                                <span className="text-[#735659]">Shape:</span>{' '}
                                <span className="font-medium">{cakeSec.costStructure.cake.shape}</span>
                              </td>
                              <td className="px-3 py-2" />
                              <td className="px-3 py-2" />
                              <td className="px-4 py-2" />
                            </tr>
                            <tr>
                              <td className="px-4 py-2 text-[#2D161A]">
                                <span className="text-[#735659]">Size:</span>{' '}
                                <span className="font-medium">{cakeSec.costStructure.cake.size}</span>
                              </td>
                              <td className="px-3 py-2 text-center font-mono font-semibold text-[#4D0E13] tabular-nums">
                                {cakeSec.costStructure.cake.quantity}x
                              </td>
                              <td className="px-3 py-2" />
                              <td className="px-4 py-2" />
                            </tr>
                            <tr>
                              <td className="px-4 py-2 text-[#2D161A] break-words">
                                <span className="text-[#735659]">Flavours:</span>{' '}
                                <span className="font-medium">{cakeSec.costStructure.cake.flavorsText}</span>
                              </td>
                              <td className="px-3 py-2" />
                              <td className="px-3 py-2 text-right font-mono text-[#2D161A] tabular-nums">
                                {formatInvoiceNgn(cakeSec.costStructure.cake.unitAmount)}
                              </td>
                              <td className="px-4 py-2 text-right font-mono font-semibold text-[#2D161A] tabular-nums">
                                {formatInvoiceNgn(cakeSec.costStructure.cake.subtotal)}
                              </td>
                            </tr>
                            <tr className="bg-[#FBF7F2]">
                              <td className="px-4 py-2 font-semibold text-[#4D0E13]">
                                Cake Subtotal
                              </td>
                              <td className="px-3 py-2" />
                              <td className="px-3 py-2" />
                              <td className="px-4 py-2 text-right font-mono font-bold text-[#4D0E13] tabular-nums">
                                {formatInvoiceNgn(cakeSec.costStructure.cake.subtotal)}
                              </td>
                            </tr>

                            {cakeSec.costStructure.fillings.rows.length > 0 && (
                              <>
                                <tr className="bg-[#EEE4DA]">
                                  <td colSpan={4} className="px-4 py-1.5 font-serif font-bold text-[#4D0E13]">
                                    Fillings
                                  </td>
                                </tr>
                                {cakeSec.costStructure.fillings.rows.map((fRow, fIdx) => (
                                  <tr key={`fill_${fIdx}`}>
                                    <td className="px-4 py-2 text-[#2D161A] break-words">{fRow.name}</td>
                                    <td className="px-3 py-2 text-center font-mono font-semibold text-[#4D0E13] tabular-nums">
                                      {fRow.quantity}x
                                    </td>
                                    <td className="px-3 py-2 text-right font-mono text-[#2D161A] tabular-nums">
                                      {formatInvoiceNgn(fRow.unitAmount)}
                                    </td>
                                    <td className="px-4 py-2 text-right font-mono font-semibold text-[#2D161A] tabular-nums">
                                      {formatInvoiceNgn(fRow.amount)}
                                    </td>
                                  </tr>
                                ))}
                                <tr className="bg-[#FBF7F2]">
                                  <td className="px-4 py-2 font-semibold text-[#4D0E13]">
                                    Fillings Subtotal
                                  </td>
                                  <td className="px-3 py-2" />
                                  <td className="px-3 py-2" />
                                  <td className="px-4 py-2 text-right font-mono font-bold text-[#4D0E13] tabular-nums">
                                    {formatInvoiceNgn(cakeSec.costStructure.fillings.subtotal)}
                                  </td>
                                </tr>
                              </>
                            )}

                            {cakeSec.costStructure.decorations.rows.length > 0 && (
                              <>
                                <tr className="bg-[#EEE4DA]">
                                  <td colSpan={4} className="px-4 py-1.5 font-serif font-bold text-[#4D0E13]">
                                    Specialty Decorations
                                  </td>
                                </tr>
                                {cakeSec.costStructure.decorations.rows.map((dRow, dIdx) => (
                                  <tr key={`dec_${dIdx}`}>
                                    <td className="px-4 py-2 text-[#2D161A] break-words">{dRow.name}</td>
                                    <td className="px-3 py-2 text-center font-mono font-semibold text-[#4D0E13] tabular-nums">
                                      {dRow.quantity}x
                                    </td>
                                    <td className="px-3 py-2 text-right font-mono text-[#2D161A] tabular-nums">
                                      {dRow.isQuotedPending ? 'Quoted' : formatInvoiceNgn(dRow.unitAmount)}
                                    </td>
                                    <td className="px-4 py-2 text-right font-mono font-semibold text-[#2D161A] tabular-nums">
                                      {dRow.isQuotedPending ? 'Quoted' : formatInvoiceNgn(dRow.amount)}
                                    </td>
                                  </tr>
                                ))}
                                <tr className="bg-[#FBF7F2]">
                                  <td className="px-4 py-2 font-semibold text-[#4D0E13]">
                                    Specialty Decorations Subtotal
                                  </td>
                                  <td className="px-3 py-2" />
                                  <td className="px-3 py-2" />
                                  <td className="px-4 py-2 text-right font-mono font-bold text-[#4D0E13] tabular-nums">
                                    {formatInvoiceNgn(cakeSec.costStructure.decorations.subtotal)}
                                  </td>
                                </tr>
                              </>
                            )}

                            {cakeSec.costStructure.extraRows.length > 0 && (() => {
                              const extraSub = cakeSec.costStructure.extraRows.reduce(
                                (s, r) => s + r.amount,
                                0
                              );
                              return (
                                <>
                                  <tr className="bg-[#EEE4DA]">
                                    <td colSpan={4} className="px-4 py-1.5 font-serif font-bold text-[#4D0E13]">
                                      Additional Adjustments
                                    </td>
                                  </tr>
                                  {cakeSec.costStructure.extraRows.map((eRow, eIdx) => (
                                    <tr key={`ext_${eIdx}`}>
                                      <td className="px-4 py-2 text-[#2D161A] break-words">{eRow.name}</td>
                                      <td className="px-3 py-2 text-center font-mono font-semibold text-[#4D0E13] tabular-nums">
                                        {eRow.quantity}x
                                      </td>
                                      <td className="px-3 py-2 text-right font-mono text-[#2D161A] tabular-nums">
                                        {formatInvoiceNgn(eRow.unitAmount)}
                                      </td>
                                      <td className="px-4 py-2 text-right font-mono font-semibold text-[#2D161A] tabular-nums">
                                        {formatInvoiceNgn(eRow.amount)}
                                      </td>
                                    </tr>
                                  ))}
                                  <tr className="bg-[#FBF7F2]">
                                    <td className="px-4 py-2 font-semibold text-[#4D0E13]">
                                      Additional Adjustments Subtotal
                                    </td>
                                    <td className="px-3 py-2" />
                                    <td className="px-3 py-2" />
                                    <td className="px-4 py-2 text-right font-mono font-bold text-[#4D0E13] tabular-nums">
                                      {formatInvoiceNgn(extraSub)}
                                    </td>
                                  </tr>
                                </>
                              );
                            })()}
                          </tbody>
                          <tfoot>
                            <tr className="bg-[#34080C] text-[#FBF7F2] font-bold">
                              <td className="px-4 py-2.5 tracking-wider uppercase font-mono text-[11px]">
                                CAKE TOTAL
                              </td>
                              <td className="px-3 py-2.5 text-center font-mono tabular-nums text-[#C8A49F]">
                                {cakeSec.costStructure.totalQuantity}x
                              </td>
                              <td className="px-3 py-2.5" />
                              <td className="px-4 py-2.5 text-right font-mono tabular-nums text-sm">
                                {formatInvoiceNgn(cakeSec.costStructure.totalAmount)}
                              </td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* 4. BAKED GOODS ORDER DETAILS (SEPARATED PER PRODUCT & SUB-SECTION)    */}
      {/* ===================================================================== */}
      {data.bakedGoodsSections.length > 0 && (
        <section className="space-y-6 border-b border-[#D8C4AC] pb-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-xs font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
              {breakdown.isJointOrder
                ? 'SECTION B · BAKED GOODS PRE-ORDER DETAILS'
                : 'ORDER DETAILS'}
            </h3>
            {breakdown.isJointOrder && (
              <span className="text-[11px] font-mono text-[#735659]">
                100% Payment Upfront · Non-Splittable
              </span>
            )}
          </div>

          <div className="space-y-7">
            {data.bakedGoodsSections.map((itemSec) => {
              const hasExtraSections =
                itemSec.flavors.some((f) => (f.extraAmount || 0) > 0 || (f.thirdFlavorCharge || 0) > 0) ||
                itemSec.fillings.length > 0 ||
                itemSec.extras.some((e) => (e.amount || 0) > 0);
              const totalBaseQty = itemSec.baseRows.reduce((s, r) => s + r.quantity, 0);
              const baseSum = itemSec.baseRows.reduce((s, r) => s + r.amount, 0);
              const totalFillQty = itemSec.fillings.reduce((s, f) => s + f.quantity, 0);
              const fillingsSum = itemSec.fillings.reduce((s, f) => s + f.amount, 0);

              return (
                <div key={itemSec.id} className="space-y-4 text-xs">
                  <h4 className="font-serif text-base sm:text-lg font-bold text-[#2D161A] break-words">
                    {itemSec.productName}
                  </h4>

                  {/* Base Item Table: Description | Qty. | Amount (for one) | Subtotal */}
                  <div className="bg-white border border-[#C8A49F] overflow-x-auto">
                    <table className="w-full border-collapse text-xs min-w-[440px]">
                      <thead>
                        <tr className="bg-[#4D0E13] text-[#FBF7F2] text-[10px] font-mono font-bold uppercase tracking-wider">
                          <th className="text-left px-4 py-2.5 w-[48%]">Description</th>
                          <th className="text-center px-3 py-2.5 w-[12%]">Qty.</th>
                          <th className="text-right px-3 py-2.5 w-[20%]">Amount</th>
                          <th className="text-right px-4 py-2.5 w-[20%]">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6D9CD]">
                        {itemSec.baseRows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            <td className="px-4 py-2.5 text-[#2D161A] font-medium break-words">
                              {row.description}
                            </td>
                            <td className="px-3 py-2.5 text-center font-mono font-semibold text-[#4D0E13] tabular-nums">
                              {row.quantity}x
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-[#2D161A] tabular-nums">
                              {formatInvoiceNgn(row.unitAmount)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#2D161A] tabular-nums">
                              {formatInvoiceNgn(row.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        {!hasExtraSections ? (
                          <tr className="bg-[#FBF7F2] border-t border-[#C8A49F] font-bold text-[#4D0E13]">
                            <td className="px-4 py-2.5 font-mono text-[11px] uppercase tracking-wider">
                              Total
                            </td>
                            <td className="px-3 py-2.5 text-center font-mono tabular-nums">
                              {totalBaseQty}x
                            </td>
                            <td className="px-3 py-2.5" />
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                              {formatInvoiceNgn(itemSec.itemTotal)}
                            </td>
                          </tr>
                        ) : (itemSec.baseRows.length > 1 || baseSum !== itemSec.itemTotal) ? (
                          <tr className="bg-[#FBF7F2] border-t border-[#E6D9CD] font-semibold text-[#4D0E13]">
                            <td className="px-4 py-2">Base Subtotal</td>
                            <td className="px-3 py-2 text-center font-mono tabular-nums">
                              {totalBaseQty}x
                            </td>
                            <td className="px-3 py-2" />
                            <td className="px-4 py-2 text-right font-mono font-bold tabular-nums">
                              {formatInvoiceNgn(baseSum)}
                            </td>
                          </tr>
                        ) : null}
                      </tfoot>
                    </table>
                  </div>

                  {/* Separate Flavours List */}
                  {itemSec.flavors.length > 0 && (
                    <div className="space-y-1.5 pl-1">
                      <h5 className="font-serif font-bold text-sm text-[#2D161A]">
                        {itemSec.flavorsTitle}
                      </h5>
                      <ul className="space-y-1 text-[#52393B] list-disc pl-5">
                        {itemSec.flavors.map((fl, fIdx) => {
                          const notes: string[] = [];
                          if (fl.extraAmount && fl.extraAmount > 0) {
                            notes.push(`+${formatInvoiceNgn(fl.extraAmount)}`);
                          }
                          if (fl.thirdFlavorCharge && fl.thirdFlavorCharge > 0) {
                            notes.push(`3rd flavour extra charge: ${formatInvoiceNgn(fl.thirdFlavorCharge)}`);
                          }
                          return (
                            <li key={fIdx} className="break-words">
                              <span className="text-[#2D161A]">{fl.name}</span>
                              {notes.length > 0 && (
                                <span className="text-[#4D0E13] font-medium">
                                  {' '}
                                  ({notes.join(' · ')})
                                </span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {/* Separate Fillings Table: Filling | Qty. | Amount (for one) | Subtotal */}
                  {itemSec.fillings.length > 0 && (
                    <div className="space-y-2">
                      <h5 className="font-serif font-bold text-sm text-[#2D161A]">
                        Fillings
                      </h5>
                      <div className="bg-white border border-[#C8A49F] overflow-x-auto">
                        <table className="w-full border-collapse text-xs min-w-[440px]">
                          <thead>
                            <tr className="bg-[#4D0E13] text-[#FBF7F2] text-[10px] font-mono font-bold uppercase tracking-wider">
                              <th className="text-left px-4 py-2.5 w-[48%]">Filling</th>
                              <th className="text-center px-3 py-2.5 w-[12%]">Qty.</th>
                              <th className="text-right px-3 py-2.5 w-[20%]">Amount</th>
                              <th className="text-right px-4 py-2.5 w-[20%]">Subtotal</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E6D9CD]">
                            {itemSec.fillings.map((fillRow, fIdx) => (
                              <tr key={fIdx}>
                                <td className="px-4 py-2.5 text-[#2D161A] break-words">
                                  {fillRow.name}
                                </td>
                                <td className="px-3 py-2.5 text-center font-mono font-semibold text-[#4D0E13] tabular-nums">
                                  {fillRow.quantity}x
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono text-[#2D161A] tabular-nums">
                                  {formatInvoiceNgn(fillRow.unitAmount)}
                                </td>
                                <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#2D161A] tabular-nums">
                                  {formatInvoiceNgn(fillRow.amount)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="bg-[#FBF7F2] border-t border-[#E6D9CD] font-semibold text-[#4D0E13]">
                              <td className="px-4 py-2">Fillings Subtotal</td>
                              <td className="px-3 py-2 text-center font-mono tabular-nums">
                                {totalFillQty}x
                              </td>
                              <td className="px-3 py-2" />
                              <td className="px-4 py-2 text-right font-mono font-bold tabular-nums">
                                {formatInvoiceNgn(fillingsSum)}
                              </td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Separate Extras / Custom Requests */}
                  {itemSec.extras.length > 0 && (
                    <div className="space-y-1.5 pl-1">
                      <h5 className="font-serif font-bold text-sm text-[#2D161A]">
                        Extras
                      </h5>
                      <div className="space-y-1 text-[#52393B]">
                        {itemSec.extras.map((ex, eIdx) => (
                          <div key={eIdx} className="flex items-baseline justify-between gap-3">
                            <span className="break-words">
                              {ex.name}
                              {ex.note ? `: “${ex.note}”` : ''}
                            </span>
                            {ex.amount && ex.amount > 0 ? (
                              <span className="font-mono font-semibold text-[#2D161A] tabular-nums shrink-0">
                                {formatInvoiceNgn(ex.amount)}
                              </span>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Separated Frosting & Colour Theme Lines */}
                  {(itemSec.frosting || itemSec.colorTheme) && (
                    <div className="space-y-1 pl-1 pt-0.5 text-[#2D161A]">
                      {itemSec.frosting && (
                        <p className="break-words">
                          <span className="text-[#735659]">Frosting:</span>{' '}
                          <span className="font-medium">{itemSec.frosting}</span>
                        </p>
                      )}
                      {itemSec.colorTheme && (
                        <p className="break-words">
                          <span className="text-[#735659]">Colour Theme:</span>{' '}
                          <span className="font-medium">{itemSec.colorTheme}</span>
                        </p>
                      )}
                    </div>
                  )}

                  {/* Item Subtotal Reconciliation Line when broken down across multiple sub-sections */}
                  {hasExtraSections && (
                    <div className="flex items-center justify-between pt-2 border-t border-dashed border-[#D8C4AC] text-xs font-bold">
                      <span className="text-[#52393B]">{itemSec.productName} Total</span>
                      <span className="font-mono text-[#4D0E13] tabular-nums">
                        {formatInvoiceNgn(itemSec.itemTotal)}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}

            {(breakdown.isJointOrder || data.bakedGoodsSections.length > 1) && (
              <div className="bg-[#EEE4DA] border border-[#D8C4AC] px-4 py-2.5 flex items-center justify-between text-xs font-bold">
                <span className="text-[#2D161A]">
                  {breakdown.isJointOrder
                    ? 'Baked Goods Total (100% Payment Upfront · Non-Splittable)'
                    : 'Baked Goods Total'}
                </span>
                <span className="font-mono text-[#4D0E13] tabular-nums">
                  {formatInvoiceNgn(breakdown.bakedGoodsSubtotal)}
                </span>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* 5. PAYMENT SUMMARY                                                    */}
      {/* ===================================================================== */}
      {(isInvoice || data.customCakeSections.length === 0) && (
      <section className="space-y-4 border-b border-[#D8C4AC] pb-7 text-xs">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-xs font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
            {breakdown.isSplitPayment
              ? stage === 'initial'
                ? 'FIRST PAYMENT SUMMARY'
                : 'SECOND PAYMENT SUMMARY'
              : 'PAYMENT SUMMARY'}
          </h3>
          {!breakdown.isBakedGoodsOnly && (
            <span className="text-[11px] font-mono text-[#735659]">
              {!breakdown.isSplitPayment
                ? '100% Full Payment · Single Settlement'
                : breakdown.isJointOrder
                ? `100% Baked Goods + ${breakdown.initialPercent}% / ${breakdown.finalPercent}% Custom Cake Split`
                : `${breakdown.initialPercent}% Initial Payment / ${breakdown.finalPercent}% Final Payment`}
            </span>
          )}
        </div>

        {!breakdown.isSpecIssued && !breakdown.isBakedGoodsOnly ? (
          <div className="bg-white border border-[#D8C4AC] p-4 text-[#4D0E13] font-medium">
            Official specification &amp; pricing pending — Chef Mima is finalising your custom quote.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-white border border-[#C8A49F] overflow-hidden">
              <div className="grid grid-cols-12 bg-[#4D0E13] px-4 py-2 text-[10px] font-mono font-bold uppercase tracking-wider text-[#FBF7F2]">
                <span className="col-span-8">Description</span>
                <span className="col-span-4 text-right">Amount</span>
              </div>
              <div className="divide-y divide-[#E6D9CD]">
                {breakdown.customCakeSubtotal > 0 && (
                  <div className="grid grid-cols-12 px-4 py-2.5 gap-2">
                    <span className="col-span-8 text-[#2D161A]">Custom Cake Total</span>
                    <span className="col-span-4 text-right font-mono text-[#2D161A] tabular-nums">
                      {formatInvoiceNgn(breakdown.customCakeSubtotal)}
                    </span>
                  </div>
                )}

                {breakdown.bakedGoodsSubtotal > 0 && (
                  <div className="grid grid-cols-12 px-4 py-2.5 gap-2">
                    <span className="col-span-8 text-[#2D161A]">
                      {breakdown.isJointOrder
                        ? 'Baked Goods Total (100% Payment Upfront · Non-Splittable)'
                        : 'Baked Goods Total (100% Payment Upfront · Non-Splittable)'}
                    </span>
                    <span className="col-span-4 text-right font-mono text-[#2D161A] tabular-nums">
                      {formatInvoiceNgn(breakdown.bakedGoodsSubtotal)}
                    </span>
                  </div>
                )}

                {data.orderLevelExtras.map((ex, idx) => (
                  <div key={idx} className="grid grid-cols-12 px-4 py-2.5 gap-2">
                    <span className="col-span-8 text-[#2D161A]">{ex.name}</span>
                    <span className="col-span-4 text-right font-mono text-[#2D161A] tabular-nums">
                      {formatInvoiceNgn(ex.amount)}
                    </span>
                  </div>
                ))}

                {breakdown.rushFee > 0 && (
                  <div className="grid grid-cols-12 px-4 py-2.5 gap-2">
                    <span className="col-span-8 text-[#4D0E13]">Express 24h Priority Rush</span>
                    <span className="col-span-4 text-right font-mono text-[#4D0E13] tabular-nums">
                      {formatInvoiceNgn(breakdown.rushFee)}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-12 px-4 py-2.5 gap-2">
                  <span className="col-span-8 text-[#2D161A]">Courier Logistics</span>
                  <span className="col-span-4 text-right font-mono text-[#2D161A] tabular-nums">
                    {formatInvoiceNgn(breakdown.deliveryFee, true)}
                  </span>
                </div>

                <div className="grid grid-cols-12 px-4 py-3 gap-2 bg-[#34080C] text-[#FBF7F2] font-bold text-sm">
                  <span className="col-span-8 font-serif">
                    {breakdown.isBakedGoodsOnly ? 'Total Amount' : 'TOTAL ORDER AMOUNT'}
                  </span>
                  <span className="col-span-4 text-right font-mono tabular-nums">
                    {formatInvoiceNgn(breakdown.totalOrderAmount)}
                  </span>
                </div>
              </div>
            </div>

            {/* Split Payment Cards vs Single Payment Status */}
            {breakdown.isSplitPayment ? (
              stage === 'initial' ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-[#34080C] text-white p-4 space-y-1">
                      <span className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#C8A49F]">
                        {breakdown.isJointOrder
                          ? `FIRST PAYMENT (${breakdown.initialPercent}% CAKE + 100% BAKED GOODS)`
                          : `INITIAL PAYMENT (${breakdown.initialPercent}%)`}
                      </span>
                      <p className="text-xl font-mono font-bold tabular-nums">
                        {formatInvoiceNgn(breakdown.initialPaymentAmount)}
                      </p>
                      {breakdown.isJointOrder && (
                        <p className="text-[11px] text-[#EEE4DA]/85">
                          {breakdown.initialPercent}% Cake ({formatInvoiceNgn(breakdown.customCakeInitialShare)}) + 100% Baked Goods ({formatInvoiceNgn(breakdown.upfrontFixedComponent)})
                        </p>
                      )}
                    </div>

                    <div className="bg-white border border-[#D8C4AC] p-4 space-y-1">
                      <span className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#735659]">
                        OUTSTANDING BALANCE ({breakdown.finalPercent}%)
                      </span>
                      <p className="text-xl font-mono font-bold text-[#2D161A] tabular-nums">
                        {formatInvoiceNgn(breakdown.finalBalanceAmount)}
                      </p>
                      <p className="text-[11px] text-[#735659]">
                        The outstanding balance applies to the custom cake only.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1 text-xs pt-1">
                    <p>
                      <span className="text-[#735659]">Invoice Stage:</span>{' '}
                      <strong className="text-[#2D161A]">First Invoice – Initial Payment</strong>
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-white border border-[#D8C4AC] p-4 space-y-1">
                      <span className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#735659]">
                        {breakdown.isJointOrder
                          ? `INITIAL PAYMENT COMPLETED (${breakdown.initialPercent}% CAKE + 100% BAKED)`
                          : `INITIAL PAYMENT COMPLETED (${breakdown.initialPercent}%)`}
                      </span>
                      <p className="text-xl font-mono font-bold text-emerald-800 tabular-nums">
                        {formatInvoiceNgn(breakdown.initialPaymentAmount)}
                      </p>
                      <p className="text-[11px] text-[#735659]">
                        Settled and verified prior to production.
                      </p>
                    </div>

                    <div className="bg-[#34080C] text-white p-4 space-y-1">
                      <span className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[#C8A49F]">
                        SECOND &amp; FINAL BALANCE ({breakdown.finalPercent}% CUSTOM CAKE ONLY)
                      </span>
                      <p className="text-xl font-mono font-bold tabular-nums">
                        {formatInvoiceNgn(breakdown.finalBalanceAmount)}
                      </p>
                      <p className="text-[11px] text-[#EEE4DA]/85">
                        {breakdown.finalPaid
                          ? 'Final balance confirmed and settled.'
                          : 'Due prior to dispatch or studio pickup.'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1 text-xs pt-1">
                    <p>
                      <span className="text-[#735659]">Invoice Stage:</span>{' '}
                      <strong className="text-[#2D161A]">Second Invoice – Final Payment</strong>
                    </p>
                  </div>
                </div>
              )
            ) : breakdown.isBakedGoodsOnly ? (
              <p className="text-xs pt-1">
                <span className="text-[#735659]">Payment Status:</span>{' '}
                <strong className={breakdown.isFullyPaid ? 'text-emerald-800' : 'text-[#4D0E13]'}>
                  {breakdown.isFullyPaid
                    ? 'PAID'
                    : order.status === 'payment_proof_received'
                    ? 'Transfer Receipt Attached (Pending Verification)'
                    : 'Pending Full Payment'}
                </strong>
              </p>
            ) : null}
          </div>
        )}
      </section>
      )}

      {/* ===================================================================== */}
      {/* 6. PRE-ORDER CONFIRMATION (BAKED GOODS) OR PAYMENT DETAILS (CUSTOM)   */}
      {/* ===================================================================== */}
      {breakdown.isBakedGoodsOnly ? (
        <section className="space-y-2 border-b border-[#D8C4AC] pb-7 text-xs">
          <h3 className="text-xs font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
            PRE-ORDER CONFIRMATION
          </h3>
          <p className="font-semibold text-[#2D161A]">
            {data.fulfillmentConfirmation.statusHeadline}
          </p>
          <p className="text-[#52393B] leading-relaxed break-words">
            {data.fulfillmentConfirmation.confirmationLine}
          </p>
          {data.fulfillmentConfirmation.pickupCode && (
            <p className="pt-1 font-mono font-bold text-[#4D0E13]">
              Pickup Code: {data.fulfillmentConfirmation.pickupCode}
              {data.fulfillmentConfirmation.pickupCodeUsed ? ' (COLLECTED)' : ''}
            </p>
          )}
          {data.fulfillmentConfirmation.courierNote && (
            <p className="text-[11px] text-[#735659] break-words">
              {data.fulfillmentConfirmation.courierNote}
            </p>
          )}
        </section>
      ) : (
        <section className="space-y-3 border-b border-[#D8C4AC] pb-7 text-xs">
          {showBankDetails ? (
            <div className="bg-white border border-[#D8C4AC] p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
                  PAYMENT DETAILS
                </h3>
                <button
                  type="button"
                  onClick={handleCopyAccount}
                  className="no-print inline-flex items-center gap-1.5 border border-[#D8C4AC] bg-[#F6EFEA] hover:bg-[#EEE4DA] text-[#34080C] px-3 py-1.5 text-[11px] font-bold transition"
                >
                  {copiedBank ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5 text-[#4D0E13]" />}
                  {copiedBank ? 'Copied' : 'Copy Account'}
                </button>
              </div>
              <div className="space-y-1 text-[#2D161A] pt-1">
                <p className="break-words">
                  <span className="text-[#735659]">Account Name:</span>{' '}
                  <strong>{bakerySettings.accountName}</strong>
                </p>
                <p className="font-mono break-all">
                  <span className="text-[#735659] font-sans">Account Number:</span>{' '}
                  <strong>{bakerySettings.accountNumber}</strong>
                </p>
                <p className="break-words">
                  <span className="text-[#735659]">Bank:</span>{' '}
                  <strong>{bakerySettings.bankName}</strong>
                </p>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#D8C4AC] p-4 text-[#52393B]">
              <h3 className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-[#4D0E13] mb-1">
                SPECIFICATION NOTICE
              </h3>
              <p>
                Approve this specification in your Order Tracker to generate your invoice with official payment instructions.
              </p>
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* 7. WARM STUDIO FOOTER                                                 */}
      {/* ===================================================================== */}
      <footer className="text-center space-y-2.5 pt-2">
        <div className="inline-block bg-[#34080C] text-[#FBF7F2] px-5 py-1.5">
          <h4 className="text-[11px] font-mono font-bold uppercase tracking-[0.2em]">
            {data.thankYouHeading}
          </h4>
        </div>
        <p className="font-serif italic text-2xl sm:text-3xl text-[#4D0E13] pt-1">
          {data.thankYouSignature}
        </p>
        <p className="font-serif italic text-xs text-[#735659] max-w-lg mx-auto leading-relaxed break-words">
          {data.thankYouMessage}
        </p>
        <div className="pt-4 mt-3 border-t border-[#C8A49F] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] font-mono uppercase tracking-wider text-[#735659]">
          <span>{bakerySettings.whatsappNumber}</span>
          <span aria-hidden="true">·</span>
          <span>{bakerySettings.location}</span>
          <span aria-hidden="true">·</span>
          <span>Ref: {order.orderNumber}</span>
        </div>
      </footer>
      </div>
    </div>
  );
};
