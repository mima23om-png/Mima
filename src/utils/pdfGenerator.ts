import jsPDF from 'jspdf';
import {
  BakerySettings,
  CakeFilling,
  InvoiceStage,
  MenuItem,
  Order,
  SpecialtyDecoration
} from '../types';
import {
  CAKE_FILLINGS,
  DEFAULT_BAKERY_SETTINGS,
  INITIAL_DECORATIONS,
  INITIAL_MENU_ITEMS
} from '../data/initialData';
import { buildStructuredInvoiceData } from './invoiceData';
import { getOrderPaymentBreakdown, resolveInvoiceStage } from './paymentSchedule';

const readBakerySettings = (override?: BakerySettings): BakerySettings => {
  if (override) return override;
  try {
    const raw = localStorage.getItem('mima_bakery_settings');
    if (raw) {
      return { ...DEFAULT_BAKERY_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // Fallback
  }
  return DEFAULT_BAKERY_SETTINGS;
};

const formatNgnPdf = (amount: number, showDecimalsWhenZero = false) => {
  const safe = Number.isFinite(amount) ? amount : 0;
  const hasCents = Math.abs(safe - Math.round(safe)) > 0.001;
  const useDecimals = hasCents || (showDecimalsWhenZero && safe === 0);
  return `NGN ${safe.toLocaleString('en-NG', {
    minimumFractionDigits: useDecimals ? 2 : 0,
    maximumFractionDigits: 2
  })}`;
};

// Strip emoji/non-latin1 characters jsPDF built-in Helvetica/Times cannot render cleanly
const pdfSafe = (value: string) =>
  value
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}]/gu, '')
    .replace(/[“”]/g, '"')
    .replace(/[’‘]/g, "'")
    .replace(/[—–]/g, '-')
    .replace(/₦/g, 'NGN ')
    .replace(/\s{2,}/g, ' ')
    .trim();

const buildOrderPdfDocument = (
  order: Order,
  type: 'invoice' | 'specification',
  settingsOverride?: BakerySettings,
  invoiceStageOverride: 'auto' | InvoiceStage = 'auto',
  catalogs?: {
    menuItems?: MenuItem[];
    cakeFillings?: CakeFilling[];
    decorations?: SpecialtyDecoration[];
  }
): {
  doc: jsPDF;
  filename: string;
  docTitle: string;
  settings: BakerySettings;
} => {
  const settings = readBakerySettings(settingsOverride);
  const doc = new jsPDF({
    unit: 'pt',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 34;
  const contentWidth = pageWidth - margin * 2;

  const baseBreakdown = getOrderPaymentBreakdown(order);
  const effectiveType: 'invoice' | 'specification' = baseBreakdown.isBakedGoodsOnly
    ? 'invoice'
    : type;
  const stage: InvoiceStage =
    effectiveType === 'invoice'
      ? resolveInvoiceStage(baseBreakdown, invoiceStageOverride)
      : 'full';

  const data = buildStructuredInvoiceData({
    order,
    specification: order.specification,
    docType: effectiveType,
    stage,
    bakerySettings: settings,
    menuItems: catalogs?.menuItems || INITIAL_MENU_ITEMS,
    cakeFillings: catalogs?.cakeFillings || CAKE_FILLINGS,
    decorations: catalogs?.decorations || INITIAL_DECORATIONS
  });

  const { breakdown } = data;
  // Rule 1: Bakery bank account details NEVER appear on Baked Goods invoices
  const showBankDetails =
    effectiveType === 'invoice' && !breakdown.isBakedGoodsOnly && breakdown.isSpecIssued;

  const paintPageCanvas = () => {
    doc.setFillColor(251, 247, 242); // #FBF7F2 cream stationery
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
    doc.setFillColor(77, 14, 19); // Signature burgundy top ribbon
    doc.rect(0, 0, pageWidth, 8, 'F');
  };

  const paintPageFooter = () => {
    doc.setDrawColor(216, 196, 172);
    doc.setLineWidth(0.7);
    doc.line(margin, pageHeight - 40, pageWidth - margin, pageHeight - 40);
    doc.setFont('courier', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(115, 86, 89);
    doc.text(
      pdfSafe(
        `${settings.whatsappNumber} · ${settings.location} · Ref: ${order.orderNumber}`
      ),
      pageWidth / 2,
      pageHeight - 24,
      { align: 'center' }
    );
  };

  paintPageCanvas();
  let y = 34;

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - 56) {
      paintPageFooter();
      doc.addPage();
      paintPageCanvas();
      y = 38;
    }
  };

  const drawHorizontalRule = (topGap = 6, bottomGap = 14) => {
    y += topGap;
    doc.setDrawColor(200, 164, 159);
    doc.setLineWidth(0.85);
    doc.line(margin, y, pageWidth - margin, y);
    y += bottomGap;
  };

  // ===========================================================================
  // 1. CLEAN STATIONERY HEADER
  // ===========================================================================
  if (breakdown.isBakedGoodsOnly) {
    const cx = pageWidth / 2;
    // Delicate line-art patisserie flourish
    doc.setDrawColor(77, 14, 19);
    doc.setLineWidth(0.85);
    doc.circle(cx - 24, y + 6, 5.5, 'S');
    doc.circle(cx, y + 6, 7, 'S');
    doc.line(cx - 3.5, y + 6, cx + 3.5, y + 6);
    doc.line(cx, y + 2.5, cx, y + 9.5);
    doc.rect(cx + 18, y + 1, 10, 10, 'S');

    y += 28;
    doc.setFont('times', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(77, 14, 19);
    doc.text(pdfSafe(settings.bakeryName).toUpperCase(), cx, y, { align: 'center' });

    y += 14;
    doc.setFont('times', 'italic');
    doc.setFontSize(9.2);
    doc.setTextColor(115, 86, 89);
    const taglineWrapped = doc.splitTextToSize(
      pdfSafe(settings.tagline),
      contentWidth - 60
    ) as string[];
    taglineWrapped.forEach((line) => {
      doc.text(line, cx, y, { align: 'center' });
      y += 12;
    });

    y += 6;
    doc.setFont('times', 'normal');
    doc.setFontSize(22);
    doc.setTextColor(45, 22, 26);
    doc.text('I N V O I C E', cx, y, { align: 'center' });

    drawHorizontalRule(12, 16);

    // Clean 2-column metadata block
    const leftX = margin;
    const rightX = pageWidth - margin;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(115, 86, 89);
    doc.text('Prepared for:', leftX, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(45, 22, 26);
    doc.text(pdfSafe(order.customerName), leftX + 66, y);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(115, 86, 89);
    doc.text(`Date: ${data.issuedDateFormatted}`, rightX, y, { align: 'right' });

    y += 15;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(115, 86, 89);
    doc.text('Order:', leftX, y);
    doc.setFont('courier', 'bold');
    doc.setTextColor(77, 14, 19);
    doc.text(`${order.orderNumber} (${data.docRef})`, leftX + 34, y);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(115, 86, 89);
    doc.text(
      pdfSafe(`Scheduled for: ${data.scheduledDateAndTimeLabel}`),
      rightX,
      y,
      { align: 'right' }
    );

    if (order.customerPhone) {
      y += 14;
      doc.setFont('courier', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(115, 86, 89);
      doc.text(`Phone: ${order.customerPhone}`, leftX, y);
    }

    drawHorizontalRule(10, 18);
  } else {
    // Custom Cake or Joint Order clean stationery header
    doc.setFillColor(238, 228, 218);
    doc.setDrawColor(200, 164, 159);
    doc.setLineWidth(1.1);
    doc.circle(margin + 20, y + 20, 20, 'FD');
    doc.setFont('times', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(77, 14, 19);
    doc.text('M', margin + 20, y + 25, { align: 'center' });

    doc.setFont('times', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(77, 14, 19);
    doc.text(pdfSafe(settings.bakeryName).toUpperCase().substring(0, 38), margin + 50, y + 14);

    doc.setFont('times', 'italic');
    doc.setFontSize(8.8);
    doc.setTextColor(115, 86, 89);
    doc.text(pdfSafe(settings.tagline).substring(0, 56), margin + 50, y + 27);

    doc.setFont('courier', 'normal');
    doc.setFontSize(8.2);
    doc.text(pdfSafe(settings.location).substring(0, 52), margin + 50, y + 40);

    const primaryCakeName = data.customCakeSections[0]?.cakeName;

    const docTitleText =
      effectiveType === 'specification'
        ? breakdown.isJointOrder
          ? 'BESPOKE JOINT CAKE SPECIFICATION'
          : 'BESPOKE CUSTOM CAKE SPECIFICATION'
        : breakdown.isJointOrder
        ? 'JOINT INVOICE'
        : 'INVOICE';

    doc.setFont('times', 'bold');
    doc.setFontSize(effectiveType === 'specification' ? 13 : 20);
    doc.setTextColor(45, 22, 26);
    doc.text(docTitleText, pageWidth - margin, y + 18, { align: 'right' });

    doc.setFont('courier', 'bold');
    doc.setFontSize(8.6);
    doc.setTextColor(115, 86, 89);
    doc.text(`${data.docRef} · Ref: ${order.orderNumber}`, pageWidth - margin, y + 32, {
      align: 'right'
    });

    if (effectiveType === 'specification' && primaryCakeName) {
      doc.setFont('times', 'italic');
      doc.setFontSize(9.5);
      doc.setTextColor(77, 14, 19);
      doc.text(pdfSafe(primaryCakeName), pageWidth - margin, y + 44, { align: 'right' });
    }

    y += 54;

    const stageBannerText =
      effectiveType === 'specification'
        ? breakdown.isJointOrder
          ? `BESPOKE JOINT CAKE SPECIFICATION · REF: ${order.orderNumber}`
          : `BESPOKE CUSTOM CAKE SPECIFICATION · REF: ${order.orderNumber}`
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

    doc.setFillColor(238, 228, 218);
    doc.setDrawColor(216, 196, 172);
    doc.rect(margin, y, contentWidth, 24, 'FD');
    doc.setFont('courier', 'bold');
    doc.setFontSize(8.6);
    doc.setTextColor(77, 14, 19);
    doc.text(pdfSafe(stageBannerText), margin + 12, y + 15.5);
    y += 38;

    // 3 Uncrowded Metadata Columns
    const colW = (contentWidth - 24) / 3;
    const c1 = margin;
    const c2 = margin + colW + 12;
    const c3 = margin + (colW + 12) * 2;

    doc.setFont('courier', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(77, 14, 19);
    doc.text(effectiveType === 'specification' ? 'SPECIFICATION DETAILS' : 'INVOICE DETAILS', c1, y);
    doc.text('BILLED TO', c2, y);
    doc.text('SCHEDULE & FULFILMENT', c3, y);

    let y1 = y + 14;
    let y2 = y + 14;
    let y3 = y + 14;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(45, 22, 26);
    doc.text(`Doc No.: ${data.docRef}`, c1, y1);
    y1 += 13;
    doc.text(`Order Ref: ${order.orderNumber}`, c1, y1);
    y1 += 13;
    doc.text(`Issued: ${data.issuedDateFormatted}`, c1, y1);
    y1 += 13;

    doc.setFont('times', 'bold');
    doc.setFontSize(10.5);
    doc.text(pdfSafe(order.customerName).substring(0, 26), c2, y2);
    y2 += 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Contact: ${order.customerPhone}`, c2, y2);
    y2 += 13;
    doc.text(`Occasion: ${pdfSafe(order.eventType).substring(0, 26)}`, c2, y2);
    y2 += 13;

    doc.text(`Date: ${data.scheduledDateFormatted}`, c3, y3);
    y3 += 13;
    const timeLines = doc.splitTextToSize(pdfSafe(`Time: ${data.timeWindowLabel}`), colW) as string[];
    timeLines.forEach((tl) => {
      doc.text(tl, c3, y3);
      y3 += 12;
    });
    doc.text(
      `Fulfilment: ${order.fulfillmentMethod === 'pickup' ? 'Studio Pickup' : 'Courier Delivery'}`,
      c3,
      y3
    );
    y3 += 13;
    const locStr =
      order.fulfillmentMethod === 'pickup'
        ? `Location: ${pdfSafe(settings.location)}`
        : `Address: ${pdfSafe(order.deliveryAddress || settings.location)}`;
    const locLines = doc.splitTextToSize(locStr, colW) as string[];
    locLines.forEach((ll) => {
      doc.text(ll, c3, y3);
      y3 += 12;
    });
    if (order.fulfillmentMethod === 'pickup' && order.pickupCode) {
      doc.setFont('courier', 'bold');
      doc.setTextColor(77, 14, 19);
      doc.text(`Pickup Code: ${order.pickupCode}`, c3, y3);
      y3 += 12;
    } else if (order.fulfillmentMethod === 'delivery' && order.dispatchRiderPhone) {
      doc.setFont('courier', 'bold');
      doc.setTextColor(77, 14, 19);
      doc.text(`Rider: ${order.dispatchRiderPhone}`, c3, y3);
      y3 += 12;
    }

    y = Math.max(y1, y2, y3);
    drawHorizontalRule(6, 18);
  }

  // ===========================================================================
  // 2. CUSTOM CAKE SPECIFICATIONS & COST BREAKDOWN
  // ===========================================================================
  if (data.customCakeSections.length > 0) {
    if (effectiveType === 'specification') {
      const drawSpecSectionHeader = (label: string) => {
        ensureSpace(26);
        doc.setFont('courier', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(77, 14, 19);
        doc.text(pdfSafe(label), margin, y);
        y += 12;
      };

      const drawSpecBoxRow = (leftText: string, rightText?: string, highlight = false, darkFooter = false) => {
        const leftW = rightText ? contentWidth - 130 : contentWidth - 20;
        const lines = doc.splitTextToSize(pdfSafe(leftText), leftW) as string[];
        const rowH = Math.max(20, lines.length * 12 + 8);
        ensureSpace(rowH);

        if (darkFooter) {
          doc.setFillColor(52, 8, 12);
          doc.setDrawColor(52, 8, 12);
        } else if (highlight) {
          doc.setFillColor(238, 228, 218);
          doc.setDrawColor(200, 164, 159);
        } else {
          doc.setFillColor(255, 255, 255);
          doc.setDrawColor(230, 217, 205);
        }
        doc.rect(margin, y, contentWidth, rowH, 'FD');

        doc.setFont('helvetica', darkFooter || highlight ? 'bold' : 'normal');
        doc.setFontSize(darkFooter ? 9.4 : 8.8);
        doc.setTextColor(darkFooter ? 251 : highlight ? 77 : 45, darkFooter ? 247 : highlight ? 14 : 22, darkFooter ? 242 : highlight ? 19 : 26);
        let ly = y + 13;
        lines.forEach((ln) => {
          doc.text(ln, margin + 10, ly);
          ly += 12;
        });

        if (rightText) {
          doc.setFont('courier', 'bold');
          doc.setFontSize(darkFooter ? 9.6 : 8.8);
          doc.setTextColor(darkFooter ? 251 : highlight ? 77 : 45, darkFooter ? 247 : highlight ? 14 : 22, darkFooter ? 242 : highlight ? 19 : 26);
          doc.text(pdfSafe(rightText), pageWidth - margin - 10, y + 13, { align: 'right' });
        }
        y += rowH;
      };

      data.customCakeSections.forEach((cakeSec) => {
        ensureSpace(46);
        doc.setFont('times', 'bold');
        doc.setFontSize(13);
        doc.setTextColor(45, 22, 26);
        doc.text(pdfSafe(cakeSec.cakeName), margin, y);
        doc.setFont('courier', 'bold');
        doc.setFontSize(8.8);
        doc.setTextColor(77, 14, 19);
        doc.text(pdfSafe(`${cakeSec.orderQuantityLabel} · Ref: ${order.orderNumber}`), pageWidth - margin, y, { align: 'right' });
        y += 18;

        // 01 — CAKE DETAILS
        const filteredDetails = cakeSec.detailsRows.filter((r) => !/^tier\s+\d+/i.test(r.spec));
        if (filteredDetails.length > 0) {
          drawSpecSectionHeader('01 - CAKE DETAILS');
          filteredDetails.forEach((row) => {
            const valLines = doc.splitTextToSize(pdfSafe(row.selection), contentWidth - 175) as string[];
            const rowH = Math.max(20, valLines.length * 12 + 8);
            ensureSpace(rowH);
            doc.setFillColor(255, 255, 255);
            doc.setDrawColor(230, 217, 205);
            doc.rect(margin, y, contentWidth, rowH, 'FD');
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.8);
            doc.setTextColor(115, 86, 89);
            doc.text(pdfSafe(row.spec), margin + 10, y + 13.5);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(45, 22, 26);
            let vy = y + 13.5;
            valLines.forEach((vl) => {
              doc.text(vl, margin + 160, vy);
              vy += 12;
            });
            y += rowH;
          });
          y += 14;
        }

        // 02 — DYNAMIC CONFIGURATION
        if (cakeSec.tierConfigs.length > 0) {
          drawSpecSectionHeader(cakeSec.configSectionTitle.replace('—', '-'));
          cakeSec.tierConfigs.forEach((tier) => {
            const flavorStr = `Flavours: ${tier.flavors.join(', ')}`;
            const flavorLines = doc.splitTextToSize(pdfSafe(flavorStr), contentWidth - 20) as string[];
            const boxH = 44 + flavorLines.length * 12;
            ensureSpace(boxH + 6);
            doc.setFillColor(255, 255, 255);
            doc.setDrawColor(200, 164, 159);
            doc.rect(margin, y, contentWidth, boxH, 'FD');

            doc.setFont('times', 'bold');
            doc.setFontSize(10.5);
            doc.setTextColor(77, 14, 19);
            doc.text(pdfSafe(tier.title), margin + 10, y + 15);
            if (tier.notation) {
              doc.setFont('courier', 'normal');
              doc.setFontSize(8.5);
              doc.setTextColor(115, 86, 89);
              doc.text(pdfSafe(tier.notation), pageWidth - margin - 10, y + 15, { align: 'right' });
            }

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.8);
            doc.setTextColor(45, 22, 26);
            const metaLine = [
              `Shape & Size: ${tier.shape} (${tier.dimensions})`,
              tier.layersLabel ? `Layers: ${tier.layersLabel}` : ''
            ].filter(Boolean).join('   |   ');
            doc.text(pdfSafe(metaLine), margin + 10, y + 30);

            doc.setFont('helvetica', 'bold');
            let fy = y + 43;
            flavorLines.forEach((fl) => {
              doc.text(fl, margin + 10, fy);
              fy += 12;
            });
            y += boxH + 8;
          });
          y += 8;
        }

        // 03 — INTERIOR FILLINGS & COST BREAKDOWN
        if (cakeSec.tierFillingsCostGroups.length > 0 || cakeSec.interiorFillings.length > 0) {
          drawSpecSectionHeader('03 - INTERIOR FILLINGS & COST BREAKDOWN');
          if (cakeSec.tierFillingsCostGroups.length > 0) {
            cakeSec.tierFillingsCostGroups.forEach((grp) => {
              drawSpecBoxRow(grp.groupTitle, undefined, true);
              grp.rows.forEach((fRow) => {
                drawSpecBoxRow(fRow.name, formatNgnPdf(fRow.amount));
              });
              drawSpecBoxRow('Subtotal', formatNgnPdf(grp.subtotal), true);
            });
            drawSpecBoxRow('TOTAL INTERIOR FILLINGS', formatNgnPdf(cakeSec.totalFillingsAmount), false, true);
          } else {
            cakeSec.interiorFillings.forEach((fill) => {
              drawSpecBoxRow(`• ${fill}`);
            });
          }
          y += 14;
        }

        // 04 — FROSTING & COLOUR PALETTE
        if (cakeSec.frostingAndColors.length > 0) {
          drawSpecSectionHeader('04 - FROSTING & COLOUR PALETTE');
          cakeSec.frostingAndColors.forEach((line) => {
            drawSpecBoxRow(line);
          });
          y += 14;
        }

        // 05 — SPECIALTY DECORATIONS
        if (
          cakeSec.finishesAndPackaging.length > 0 ||
          (cakeSec.costStructure?.decorations.rows.length ?? 0) > 0
        ) {
          drawSpecSectionHeader('05 - SPECIALTY DECORATIONS');
          if (cakeSec.costStructure && cakeSec.costStructure.decorations.rows.length > 0) {
            cakeSec.costStructure.decorations.rows.forEach((dRow) => {
              drawSpecBoxRow(
                dRow.name,
                dRow.isQuotedPending ? 'Quoted' : formatNgnPdf(dRow.amount)
              );
            });
            drawSpecBoxRow(
              'Specialty Decorations Subtotal',
              formatNgnPdf(cakeSec.costStructure.decorations.subtotal),
              true
            );
          } else {
            cakeSec.finishesAndPackaging.forEach((dec) => {
              drawSpecBoxRow(`• ${dec}`);
            });
          }
          y += 14;
        }

        // 06 — LETTERING & DESIGN INSTRUCTIONS
        if (
          cakeSec.designDirection ||
          cakeSec.inscription ||
          cakeSec.specialNotes ||
          cakeSec.hasReferencePhoto
        ) {
          drawSpecSectionHeader('06 - LETTERING & DESIGN INSTRUCTIONS');
          if (cakeSec.designDirection) {
            drawSpecBoxRow(`Design Direction: ${cakeSec.designDirection}`);
          }
          if (cakeSec.inscription) {
            drawSpecBoxRow(`Cake Inscription: "${cakeSec.inscription}"`);
          }
          if (cakeSec.specialNotes) {
            drawSpecBoxRow(`Special Notes: ${cakeSec.specialNotes}`);
          }
          if (cakeSec.hasReferencePhoto) {
            drawSpecBoxRow('Reference inspiration photos attached to order record.');
          }
          y += 14;
        }

        // 07 — PRICING SUMMARY
        drawSpecSectionHeader('07 - PRICING SUMMARY');
        if (!breakdown.isSpecIssued) {
          drawSpecBoxRow('Official specification & pricing pending - Chef Mima is finalising your custom quote.');
        } else {
          const ps = cakeSec.pricingSummary;
          drawSpecBoxRow('Base Cake Price', formatNgnPdf(ps.baseCakePrice));
          drawSpecBoxRow('Interior Fillings', formatNgnPdf(ps.interiorFillingsTotal));
          drawSpecBoxRow('Specialty Decorations', formatNgnPdf(ps.specialtyDecorationsTotal));
          if (ps.additionalExtrasTotal > 0) {
            drawSpecBoxRow('Additional Extras', formatNgnPdf(ps.additionalExtrasTotal));
          }
          if (ps.bakedGoodsTotal > 0) {
            drawSpecBoxRow(
              'Baked Goods Total (100% Payment Upfront · Non-Splittable)',
              formatNgnPdf(ps.bakedGoodsTotal)
            );
          }
          if (ps.rushFee > 0) {
            drawSpecBoxRow('Express 24h Priority Rush', formatNgnPdf(ps.rushFee));
          }
          drawSpecBoxRow('Courier Logistics', formatNgnPdf(ps.deliveryFee, true));
          if (ps.discountsTotal > 0) {
            drawSpecBoxRow('Discounts', `-${formatNgnPdf(ps.discountsTotal)}`);
          }
          drawSpecBoxRow('FINAL QUOTATION', formatNgnPdf(ps.finalQuotation), false, true);
        }
        y += 16;
      });
      drawHorizontalRule(4, 18);
    } else {
      ensureSpace(80);
      doc.setFont('courier', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(77, 14, 19);
      doc.text(
        breakdown.isJointOrder
          ? 'SECTION A · BESPOKE CUSTOM CAKE SPECIFICATIONS'
          : 'BESPOKE CUSTOM CAKE SPECIFICATIONS',
        margin,
        y
      );
      if (breakdown.isJointOrder) {
        doc.setFontSize(8);
        doc.setTextColor(115, 86, 89);
        doc.text(
          breakdown.isSplitPayment
            ? `Split Eligible (${breakdown.initialPercent}% / ${breakdown.finalPercent}%)`
            : '100% Full Payment',
          pageWidth - margin,
          y,
          { align: 'right' }
        );
      }
      y += 18;

      data.customCakeSections.forEach((cakeSec) => {
        ensureSpace(40);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.2);
        doc.setTextColor(115, 86, 89);
        doc.text('Order Quantity:', margin, y);
        doc.setFont('times', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(45, 22, 26);
        doc.text(pdfSafe(cakeSec.orderQuantityLabel), margin + 76, y);
        y += 20;

        if (cakeSec.detailsRows.length > 0) {
          ensureSpace(50);
          doc.setFont('times', 'bold');
          doc.setFontSize(10.5);
          doc.setTextColor(45, 22, 26);
          doc.text('Cake Details', margin, y);
          y += 8;

          doc.setFillColor(77, 14, 19);
          doc.setDrawColor(77, 14, 19);
          doc.rect(margin, y, contentWidth, 21, 'FD');
          doc.setFont('courier', 'bold');
          doc.setFontSize(8);
          doc.setTextColor(251, 247, 242);
          doc.text('SPECIFICATION', margin + 10, y + 13.5);
          doc.text('SELECTION', margin + 160, y + 13.5);
          y += 21;

          cakeSec.detailsRows.forEach((row) => {
            const valLines = doc.splitTextToSize(pdfSafe(row.selection), contentWidth - 175) as string[];
            const rowH = Math.max(20, valLines.length * 12 + 8);
            ensureSpace(rowH);

            doc.setFillColor(255, 255, 255);
            doc.setDrawColor(230, 217, 205);
            doc.rect(margin, y, contentWidth, rowH, 'FD');

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.8);
            doc.setTextColor(115, 86, 89);
            doc.text(pdfSafe(row.spec), margin + 10, y + 13.5);

            doc.setFont('helvetica', 'bold');
            doc.setTextColor(45, 22, 26);
            let vy = y + 13.5;
            valLines.forEach((vl) => {
              doc.text(vl, margin + 160, vy);
              vy += 12;
            });
            y += rowH;
          });
          y += 14;
        }

        const drawBulletSection = (title: string, items: string[]) => {
          if (items.length === 0) return;
          ensureSpace(24 + items.length * 14);
          doc.setFont('times', 'bold');
          doc.setFontSize(10.5);
          doc.setTextColor(45, 22, 26);
          doc.text(title, margin, y);
          y += 14;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(82, 57, 59);
          items.forEach((itemText) => {
            const wrapped = doc.splitTextToSize(`•  ${pdfSafe(itemText)}`, contentWidth - 16) as string[];
            wrapped.forEach((wl) => {
              ensureSpace(14);
              doc.text(wl, margin + 8, y);
              y += 13;
            });
          });
          y += 6;
        };

        drawBulletSection('Interior Fillings', cakeSec.interiorFillings);
        drawBulletSection('Frosting & Colour Palette', cakeSec.frostingAndColors);
        drawBulletSection('Finishes & Packaging', cakeSec.finishesAndPackaging);

        if (cakeSec.designDirection) {
          ensureSpace(18);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(115, 86, 89);
          doc.text('Design Direction: ', margin, y);
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(45, 22, 26);
          doc.text(pdfSafe(cakeSec.designDirection), margin + 80, y);
          y += 15;
        }

        if (cakeSec.inscription) {
          ensureSpace(18);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(115, 86, 89);
          doc.text('Cake Inscription: ', margin, y);
          doc.setFont('times', 'italic');
          doc.setTextColor(45, 22, 26);
          doc.text(pdfSafe(`"${cakeSec.inscription}"`), margin + 78, y);
          y += 15;
        }

        if (cakeSec.specialNotes) {
          ensureSpace(20);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(82, 57, 59);
          const noteLines = doc.splitTextToSize(pdfSafe(`Special Notes: ${cakeSec.specialNotes}`), contentWidth) as string[];
          noteLines.forEach((nl) => {
            doc.text(nl, margin, y);
            y += 13;
          });
        }

        if (cakeSec.costStructure) {
          const cs = cakeSec.costStructure;
          y += 8;
          ensureSpace(90);
          doc.setFont('courier', 'bold');
          doc.setFontSize(8.8);
          doc.setTextColor(77, 14, 19);
          doc.text('CAKE COST BREAKDOWN', margin, y);
          y += 8;

          const descW = contentWidth * 0.50;
          const qtyColX = margin + descW + contentWidth * 0.05;
          const amtColX = margin + contentWidth * 0.80 - 8;
          const subColX = pageWidth - margin - 10;

          const drawBreakdownHeader = () => {
            doc.setFillColor(77, 14, 19);
            doc.setDrawColor(77, 14, 19);
            doc.rect(margin, y, contentWidth, 21, 'FD');
            doc.setFont('courier', 'bold');
            doc.setFontSize(8);
            doc.setTextColor(251, 247, 242);
            doc.text('DESCRIPTION', margin + 10, y + 13.5);
            doc.text('QTY.', qtyColX, y + 13.5, { align: 'center' });
            doc.text('AMOUNT', amtColX, y + 13.5, { align: 'right' });
            doc.text('SUBTOTAL', subColX, y + 13.5, { align: 'right' });
            y += 21;
          };

          const drawGroupHeading = (title: string) => {
            ensureSpace(20);
            doc.setFillColor(238, 228, 218);
            doc.setDrawColor(200, 164, 159);
            doc.rect(margin, y, contentWidth, 18, 'FD');
            doc.setFont('times', 'bold');
            doc.setFontSize(9.5);
            doc.setTextColor(77, 14, 19);
            doc.text(title, margin + 10, y + 12.5);
            y += 18;
          };

          const drawFourColRow = (opts: {
            desc: string;
            qty?: string;
            amount?: string;
            subtotal?: string;
          }) => {
            const descLines = doc.splitTextToSize(pdfSafe(opts.desc), descW - 14) as string[];
            const rowH = Math.max(20, descLines.length * 12 + 8);
            ensureSpace(rowH);

            doc.setFillColor(255, 255, 255);
            doc.setDrawColor(230, 217, 205);
            doc.rect(margin, y, contentWidth, rowH, 'FD');

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.8);
            doc.setTextColor(45, 22, 26);
            let dy = y + 13;
            descLines.forEach((dl) => {
              doc.text(dl, margin + 10, dy);
              dy += 12;
            });

            if (opts.qty) {
              doc.setFont('courier', 'bold');
              doc.setTextColor(77, 14, 19);
              doc.text(opts.qty, qtyColX, y + 13, { align: 'center' });
            }

            if (opts.amount) {
              doc.setFont('courier', 'normal');
              doc.setTextColor(45, 22, 26);
              doc.text(opts.amount, amtColX, y + 13, { align: 'right' });
            }

            if (opts.subtotal) {
              doc.setFont('courier', 'bold');
              doc.setTextColor(77, 14, 19);
              doc.text(opts.subtotal, subColX, y + 13, { align: 'right' });
            }

            y += rowH;
          };

          const drawSubtotalRow = (label: string, subtotal: string) => {
            ensureSpace(20);
            doc.setFillColor(251, 247, 242);
            doc.setDrawColor(230, 217, 205);
            doc.rect(margin, y, contentWidth, 20, 'FD');

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8.6);
            doc.setTextColor(77, 14, 19);
            doc.text(pdfSafe(label), margin + 10, y + 13);

            doc.setFont('courier', 'bold');
            doc.setFontSize(8.8);
            doc.setTextColor(77, 14, 19);
            doc.text(subtotal, subColX, y + 13, { align: 'right' });
            y += 20;
          };

          drawBreakdownHeader();

          drawGroupHeading('Cake');
          drawFourColRow({ desc: `Shape: ${cs.cake.shape}` });
          drawFourColRow({ desc: `Size: ${cs.cake.size}`, qty: `${cs.cake.quantity}x` });
          drawFourColRow({
            desc: `Flavours: ${cs.cake.flavorsText}`,
            amount: formatNgnPdf(cs.cake.unitAmount),
            subtotal: formatNgnPdf(cs.cake.subtotal)
          });
          drawSubtotalRow('Cake Subtotal', formatNgnPdf(cs.cake.subtotal));

          if (cs.fillings.rows.length > 0) {
            drawGroupHeading('Fillings');
            cs.fillings.rows.forEach((fRow) => {
              drawFourColRow({
                desc: fRow.name,
                qty: `${fRow.quantity}x`,
                amount: formatNgnPdf(fRow.unitAmount),
                subtotal: formatNgnPdf(fRow.amount)
              });
            });
            drawSubtotalRow('Fillings Subtotal', formatNgnPdf(cs.fillings.subtotal));
          }

          if (cs.decorations.rows.length > 0) {
            drawGroupHeading('Specialty Decorations');
            cs.decorations.rows.forEach((dRow) => {
              drawFourColRow({
                desc: dRow.name,
                qty: `${dRow.quantity}x`,
                amount: dRow.isQuotedPending ? 'Quoted' : formatNgnPdf(dRow.unitAmount),
                subtotal: dRow.isQuotedPending ? 'Quoted' : formatNgnPdf(dRow.amount)
              });
            });
            drawSubtotalRow(
              'Specialty Decorations Subtotal',
              formatNgnPdf(cs.decorations.subtotal)
            );
          }

          if (cs.extraRows.length > 0) {
            drawGroupHeading('Additional Adjustments');
            const extraSub = cs.extraRows.reduce((s, r) => s + r.amount, 0);
            cs.extraRows.forEach((eRow) => {
              drawFourColRow({
                desc: eRow.name,
                qty: `${eRow.quantity}x`,
                amount: formatNgnPdf(eRow.unitAmount),
                subtotal: formatNgnPdf(eRow.amount)
              });
            });
            drawSubtotalRow('Additional Adjustments Subtotal', formatNgnPdf(extraSub));
          }

          ensureSpace(24);
          doc.setFillColor(52, 8, 12);
          doc.setDrawColor(52, 8, 12);
          doc.rect(margin, y, contentWidth, 23, 'FD');
          doc.setFont('courier', 'bold');
          doc.setFontSize(9);
          doc.setTextColor(251, 247, 242);
          doc.text('CAKE TOTAL', margin + 10, y + 15);
          doc.setTextColor(200, 164, 159);
          doc.text(`${cs.totalQuantity}x`, qtyColX, y + 15, { align: 'center' });
          doc.setTextColor(251, 247, 242);
          doc.text(formatNgnPdf(cs.totalAmount), subColX, y + 15, { align: 'right' });
          y += 30;
        }
      });

      drawHorizontalRule(4, 18);
    }
  }

  // ===========================================================================
  // 3. BAKED GOODS ORDER DETAILS (SEPARATED PER PRODUCT & SUB-SECTION)
  // ===========================================================================
  if (data.bakedGoodsSections.length > 0) {
    ensureSpace(60);
    doc.setFont('courier', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(77, 14, 19);
    doc.text(
      breakdown.isJointOrder
        ? 'SECTION B · BAKED GOODS PRE-ORDER DETAILS'
        : 'ORDER DETAILS',
      margin,
      y
    );
    if (breakdown.isJointOrder) {
      doc.setFontSize(8);
      doc.setTextColor(115, 86, 89);
      doc.text('100% Payment Upfront · Non-Splittable', pageWidth - margin, y, { align: 'right' });
    }
    y += 18;

    data.bakedGoodsSections.forEach((itemSec) => {
      ensureSpace(64);
      doc.setFont('times', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(45, 22, 26);
      doc.text(pdfSafe(itemSec.productName), margin, y);
      y += 10;

      const bgDescW = contentWidth * 0.48;
      const bgQtyColX = margin + bgDescW + contentWidth * 0.06;
      const bgAmtColX = margin + contentWidth * 0.80 - 8;
      const bgSubColX = pageWidth - margin - 10;

      const hasExtraSections =
        itemSec.flavors.some((f) => (f.extraAmount || 0) > 0 || (f.thirdFlavorCharge || 0) > 0) ||
        itemSec.fillings.length > 0 ||
        itemSec.extras.some((e) => (e.amount || 0) > 0);
      const totalBaseQty = itemSec.baseRows.reduce((s, r) => s + r.quantity, 0);
      const baseSum = itemSec.baseRows.reduce((s, r) => s + r.amount, 0);
      const totalFillQty = itemSec.fillings.reduce((s, f) => s + f.quantity, 0);
      const fillingsSum = itemSec.fillings.reduce((s, f) => s + f.amount, 0);

      // Base Item Table: Description | Qty. | Amount (for one) | Subtotal (Signature Burgundy)
      doc.setFillColor(77, 14, 19);
      doc.setDrawColor(77, 14, 19);
      doc.rect(margin, y, contentWidth, 21, 'FD');
      doc.setFont('courier', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(251, 247, 242);
      doc.text('DESCRIPTION', margin + 10, y + 13.5);
      doc.text('QTY.', bgQtyColX, y + 13.5, { align: 'center' });
      doc.text('AMOUNT', bgAmtColX, y + 13.5, { align: 'right' });
      doc.text('SUBTOTAL', bgSubColX, y + 13.5, { align: 'right' });
      y += 21;

      itemSec.baseRows.forEach((row) => {
        const descLines = doc.splitTextToSize(pdfSafe(row.description), bgDescW - 14) as string[];
        const rowH = Math.max(22, descLines.length * 12 + 10);
        ensureSpace(rowH);

        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(230, 217, 205);
        doc.rect(margin, y, contentWidth, rowH, 'FD');

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.8);
        doc.setTextColor(45, 22, 26);
        let dy = y + 14;
        descLines.forEach((dl) => {
          doc.text(dl, margin + 10, dy);
          dy += 12;
        });

        doc.setFont('courier', 'bold');
        doc.setTextColor(77, 14, 19);
        doc.text(`${row.quantity}x`, bgQtyColX, y + 14, { align: 'center' });

        doc.setFont('courier', 'normal');
        doc.setTextColor(45, 22, 26);
        doc.text(formatNgnPdf(row.unitAmount), bgAmtColX, y + 14, { align: 'right' });

        doc.setFont('courier', 'bold');
        doc.setTextColor(45, 22, 26);
        doc.text(formatNgnPdf(row.amount), bgSubColX, y + 14, { align: 'right' });

        y += rowH;
      });

      if (!hasExtraSections) {
        ensureSpace(22);
        doc.setFillColor(251, 247, 242);
        doc.setDrawColor(200, 164, 159);
        doc.rect(margin, y, contentWidth, 21, 'FD');
        doc.setFont('courier', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(77, 14, 19);
        doc.text('TOTAL', margin + 10, y + 13.5);
        doc.text(`${totalBaseQty}x`, bgQtyColX, y + 13.5, { align: 'center' });
        doc.text(formatNgnPdf(itemSec.itemTotal), bgSubColX, y + 13.5, { align: 'right' });
        y += 21;
      } else if (itemSec.baseRows.length > 1 || baseSum !== itemSec.itemTotal) {
        ensureSpace(20);
        doc.setFillColor(251, 247, 242);
        doc.setDrawColor(230, 217, 205);
        doc.rect(margin, y, contentWidth, 20, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(77, 14, 19);
        doc.text('Base Subtotal', margin + 10, y + 13);
        doc.setFont('courier', 'bold');
        doc.text(`${totalBaseQty}x`, bgQtyColX, y + 13, { align: 'center' });
        doc.text(formatNgnPdf(baseSum), bgSubColX, y + 13, { align: 'right' });
        y += 20;
      }
      y += 14;

      // Flavours bullet list
      if (itemSec.flavors.length > 0) {
        ensureSpace(24 + itemSec.flavors.length * 14);
        doc.setFont('times', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(45, 22, 26);
        doc.text(itemSec.flavorsTitle, margin, y);
        y += 14;

        itemSec.flavors.forEach((fl) => {
          const notes: string[] = [];
          if (fl.extraAmount && fl.extraAmount > 0) {
            notes.push(`+${formatNgnPdf(fl.extraAmount)}`);
          }
          if (fl.thirdFlavorCharge && fl.thirdFlavorCharge > 0) {
            notes.push(`3rd flavour extra charge: ${formatNgnPdf(fl.thirdFlavorCharge)}`);
          }
          const lineText = `•  ${pdfSafe(fl.name)}${notes.length > 0 ? ` (${notes.join(' · ')})` : ''}`;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(45, 22, 26);
          ensureSpace(14);
          doc.text(lineText, margin + 8, y);
          y += 14;
        });
        y += 6;
      }

      // Fillings table: Filling | Qty. | Amount (for one) | Subtotal
      if (itemSec.fillings.length > 0) {
        ensureSpace(64 + itemSec.fillings.length * 22);
        doc.setFont('times', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(45, 22, 26);
        doc.text('Fillings', margin, y);
        y += 8;

        doc.setFillColor(77, 14, 19);
        doc.setDrawColor(77, 14, 19);
        doc.rect(margin, y, contentWidth, 21, 'FD');
        doc.setFont('courier', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(251, 247, 242);
        doc.text('FILLING', margin + 10, y + 13.5);
        doc.text('QTY.', bgQtyColX, y + 13.5, { align: 'center' });
        doc.text('AMOUNT', bgAmtColX, y + 13.5, { align: 'right' });
        doc.text('SUBTOTAL', bgSubColX, y + 13.5, { align: 'right' });
        y += 21;

        itemSec.fillings.forEach((fillRow) => {
          const fillLines = doc.splitTextToSize(pdfSafe(fillRow.name), bgDescW - 14) as string[];
          const rowH = Math.max(22, fillLines.length * 12 + 10);
          ensureSpace(rowH);
          doc.setFillColor(255, 255, 255);
          doc.setDrawColor(230, 217, 205);
          doc.rect(margin, y, contentWidth, rowH, 'FD');

          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8.8);
          doc.setTextColor(45, 22, 26);
          let dy = y + 14;
          fillLines.forEach((fl) => {
            doc.text(fl, margin + 10, dy);
            dy += 12;
          });

          doc.setFont('courier', 'bold');
          doc.setTextColor(77, 14, 19);
          doc.text(`${fillRow.quantity}x`, bgQtyColX, y + 14, { align: 'center' });

          doc.setFont('courier', 'normal');
          doc.setTextColor(45, 22, 26);
          doc.text(formatNgnPdf(fillRow.unitAmount), bgAmtColX, y + 14, { align: 'right' });

          doc.setFont('courier', 'bold');
          doc.setTextColor(45, 22, 26);
          doc.text(formatNgnPdf(fillRow.amount), bgSubColX, y + 14, {
            align: 'right'
          });
          y += rowH;
        });

        ensureSpace(20);
        doc.setFillColor(251, 247, 242);
        doc.setDrawColor(230, 217, 205);
        doc.rect(margin, y, contentWidth, 20, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(77, 14, 19);
        doc.text('Fillings Subtotal', margin + 10, y + 13);
        doc.setFont('courier', 'bold');
        doc.text(`${totalFillQty}x`, bgQtyColX, y + 13, { align: 'center' });
        doc.text(formatNgnPdf(fillingsSum), bgSubColX, y + 13, { align: 'right' });
        y += 32;
      }

      // Extras
      if (itemSec.extras.length > 0) {
        ensureSpace(24 + itemSec.extras.length * 14);
        doc.setFont('times', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(45, 22, 26);
        doc.text('Extras', margin, y);
        y += 14;
        itemSec.extras.forEach((ex) => {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(45, 22, 26);
          const label = `${pdfSafe(ex.name)}${ex.note ? `: "${pdfSafe(ex.note)}"` : ''}`;
          doc.text(label, margin + 8, y);
          if (ex.amount && ex.amount > 0) {
            doc.setFont('courier', 'bold');
            doc.text(formatNgnPdf(ex.amount), pageWidth - margin - 10, y, { align: 'right' });
          }
          y += 14;
        });
        y += 4;
      }

      // Separated Frosting & Colour Theme Lines
      if (itemSec.frosting) {
        ensureSpace(15);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(115, 86, 89);
        doc.text('Frosting: ', margin, y);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(45, 22, 26);
        doc.text(pdfSafe(itemSec.frosting), margin + 45, y);
        y += 14;
      }

      if (itemSec.colorTheme) {
        ensureSpace(15);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(115, 86, 89);
        doc.text('Colour Theme: ', margin, y);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(45, 22, 26);
        doc.text(pdfSafe(itemSec.colorTheme), margin + 70, y);
        y += 14;
      }

      if (hasExtraSections) {
        ensureSpace(18);
        doc.setDrawColor(216, 196, 172);
        doc.line(margin, y + 2, pageWidth - margin, y + 2);
        y += 14;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(82, 57, 59);
        doc.text(`${pdfSafe(itemSec.productName)} Total`, margin, y);
        doc.setFont('courier', 'bold');
        doc.setTextColor(77, 14, 19);
        doc.text(formatNgnPdf(itemSec.itemTotal), pageWidth - margin, y, { align: 'right' });
        y += 14;
      } else {
        y += 8;
      }
    });

    if (breakdown.isJointOrder || data.bakedGoodsSections.length > 1) {
      ensureSpace(26);
      doc.setFillColor(238, 228, 218);
      doc.setDrawColor(216, 196, 172);
      doc.rect(margin, y, contentWidth, 22, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(45, 22, 26);
      doc.text(
        breakdown.isJointOrder
          ? 'Baked Goods Total (100% Payment Upfront · Non-Splittable)'
          : 'Baked Goods Total',
        margin + 10,
        y + 14.5
      );
      doc.setFont('courier', 'bold');
      doc.setTextColor(77, 14, 19);
      doc.text(formatNgnPdf(breakdown.bakedGoodsSubtotal), pageWidth - margin - 10, y + 14.5, {
        align: 'right'
      });
      y += 28;
    }

    drawHorizontalRule(4, 18);
  }

  // ===========================================================================
  // 4. PAYMENT SUMMARY (Invoices or Baked Goods Only)
  // ===========================================================================
  if (effectiveType === 'invoice' || data.customCakeSections.length === 0) {
  ensureSpace(130);
  doc.setFont('courier', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(77, 14, 19);
  doc.text(
    breakdown.isSplitPayment
      ? stage === 'initial'
        ? 'FIRST PAYMENT SUMMARY'
        : 'SECOND PAYMENT SUMMARY'
      : 'PAYMENT SUMMARY',
    margin,
    y
  );

  if (!breakdown.isBakedGoodsOnly) {
    const planLabel = !breakdown.isSplitPayment
      ? '100% Full Payment · Single Settlement'
      : breakdown.isJointOrder
      ? `100% Baked Goods + ${breakdown.initialPercent}% / ${breakdown.finalPercent}% Cake Split`
      : `${breakdown.initialPercent}% Initial Payment / ${breakdown.finalPercent}% Final Payment`;
    doc.setFontSize(8);
    doc.setTextColor(115, 86, 89);
    doc.text(pdfSafe(planLabel), pageWidth - margin, y, { align: 'right' });
  }
  y += 12;

  if (!breakdown.isSpecIssued && !breakdown.isBakedGoodsOnly) {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(216, 196, 172);
    doc.rect(margin, y, contentWidth, 30, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(77, 14, 19);
    doc.text(
      'Official specification & pricing pending - Chef Mima is finalising your custom quote.',
      margin + 12,
      y + 18.5
    );
    y += 42;
  } else {
    doc.setFillColor(77, 14, 19);
    doc.setDrawColor(77, 14, 19);
    doc.rect(margin, y, contentWidth, 21, 'FD');
    doc.setFont('courier', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(251, 247, 242);
    doc.text('DESCRIPTION', margin + 10, y + 13.5);
    doc.text('AMOUNT', pageWidth - margin - 10, y + 13.5, { align: 'right' });
    y += 21;

    const addPayRow = (label: string, amtText: string, highlightBg = false, bold = false) => {
      ensureSpace(24);
      if (highlightBg) {
        doc.setFillColor(52, 8, 12);
        doc.setDrawColor(52, 8, 12);
      } else {
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(230, 217, 205);
      }
      doc.rect(margin, y, contentWidth, 22, 'FD');
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.setFontSize(bold ? 9.6 : 9);
      doc.setTextColor(highlightBg ? 251 : 45, highlightBg ? 247 : 22, highlightBg ? 242 : 26);
      doc.text(pdfSafe(label), margin + 10, y + 14.5);
      doc.setFont('courier', bold ? 'bold' : 'normal');
      doc.setTextColor(highlightBg ? 251 : bold ? 77 : 45, highlightBg ? 247 : bold ? 14 : 22, highlightBg ? 242 : bold ? 19 : 26);
      doc.text(amtText, pageWidth - margin - 10, y + 14.5, { align: 'right' });
      y += 22;
    };

    if (breakdown.customCakeSubtotal > 0) {
      addPayRow('Custom Cake Total', formatNgnPdf(breakdown.customCakeSubtotal));
    }
    if (breakdown.bakedGoodsSubtotal > 0) {
      addPayRow(
        'Baked Goods Complete Amount (100% Required Upfront · Non-Splittable)',
        formatNgnPdf(breakdown.bakedGoodsSubtotal)
      );
    }
    data.orderLevelExtras.forEach((ex) => {
      addPayRow(ex.name, formatNgnPdf(ex.amount));
    });
    if (breakdown.rushFee > 0) {
      addPayRow('Express 24h Priority Rush', formatNgnPdf(breakdown.rushFee));
    }
    addPayRow('Courier Logistics', formatNgnPdf(breakdown.deliveryFee, true));
    addPayRow(
      breakdown.isBakedGoodsOnly ? 'Total Amount' : 'TOTAL ORDER AMOUNT',
      formatNgnPdf(breakdown.totalOrderAmount),
      true,
      true
    );

    y += 14;

    if (breakdown.isSplitPayment) {
      ensureSpace(95);
      const boxGap = 12;
      const boxW = (contentWidth - boxGap) / 2;

      if (stage === 'initial') {
        doc.setFillColor(52, 8, 12);
        doc.rect(margin, y, boxW, 56, 'F');
        doc.setFont('courier', 'bold');
        doc.setFontSize(7.6);
        doc.setTextColor(200, 164, 159);
        doc.text(
          breakdown.isJointOrder
            ? `FIRST PAYMENT (${breakdown.initialPercent}% CAKE + 100% BAKED)`
            : `INITIAL PAYMENT (${breakdown.initialPercent}%)`,
          margin + 12,
          y + 16
        );
        doc.setFontSize(13);
        doc.setTextColor(255, 255, 255);
        doc.text(formatNgnPdf(breakdown.initialPaymentAmount), margin + 12, y + 36);

        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(216, 196, 172);
        doc.rect(margin + boxW + boxGap, y, boxW, 56, 'FD');
        doc.setFont('courier', 'bold');
        doc.setFontSize(7.6);
        doc.setTextColor(115, 86, 89);
        doc.text(`OUTSTANDING BALANCE (${breakdown.finalPercent}%)`, margin + boxW + boxGap + 12, y + 16);
        doc.setFontSize(13);
        doc.setTextColor(45, 22, 26);
        doc.text(formatNgnPdf(breakdown.finalBalanceAmount), margin + boxW + boxGap + 12, y + 36);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.4);
        doc.setTextColor(115, 86, 89);
        doc.text(
          'Applies to custom cake only.',
          margin + boxW + boxGap + 12,
          y + 49
        );

        y += 70;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(115, 86, 89);
        doc.text('Invoice Stage: ', margin, y);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(45, 22, 26);
        doc.text('First Invoice - Initial Payment', margin + 65, y);
        y += 10;
      } else {
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(216, 196, 172);
        doc.rect(margin, y, boxW, 56, 'FD');
        doc.setFont('courier', 'bold');
        doc.setFontSize(7.6);
        doc.setTextColor(115, 86, 89);
        doc.text(
          breakdown.isJointOrder
            ? `INITIAL PAID (${breakdown.initialPercent}% CAKE + 100% BAKED)`
            : `INITIAL COMPLETED (${breakdown.initialPercent}%)`,
          margin + 12,
          y + 16
        );
        doc.setFontSize(13);
        doc.setTextColor(22, 101, 52);
        doc.text(formatNgnPdf(breakdown.initialPaymentAmount), margin + 12, y + 36);

        doc.setFillColor(52, 8, 12);
        doc.rect(margin + boxW + boxGap, y, boxW, 56, 'F');
        doc.setFont('courier', 'bold');
        doc.setFontSize(7.6);
        doc.setTextColor(200, 164, 159);
        doc.text(
          `FINAL BALANCE (${breakdown.finalPercent}% CAKE ONLY)`,
          margin + boxW + boxGap + 12,
          y + 16
        );
        doc.setFontSize(13);
        doc.setTextColor(255, 255, 255);
        doc.text(formatNgnPdf(breakdown.finalBalanceAmount), margin + boxW + boxGap + 12, y + 36);

        y += 70;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(115, 86, 89);
        doc.text('Invoice Stage: ', margin, y);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(45, 22, 26);
        doc.text('Second Invoice - Final Payment', margin + 65, y);
        y += 10;
      }
    } else if (breakdown.isBakedGoodsOnly) {
      ensureSpace(18);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(115, 86, 89);
      doc.text('Payment Status: ', margin, y);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(breakdown.isFullyPaid ? 22 : 77, breakdown.isFullyPaid ? 101 : 14, breakdown.isFullyPaid ? 52 : 19);
      const statusText = breakdown.isFullyPaid
        ? 'PAID'
        : order.status === 'payment_proof_received'
        ? 'Transfer Receipt Attached (Pending Verification)'
        : 'Pending Full Payment';
      doc.text(statusText, margin + 75, y);
      y += 10;
    }
  }

  drawHorizontalRule(6, 18);
  }

  // ===========================================================================
  // 5. PRE-ORDER CONFIRMATION (BAKED GOODS) OR PAYMENT DETAILS (CUSTOM / JOINT)
  // ===========================================================================
  if (breakdown.isBakedGoodsOnly) {
    ensureSpace(80);
    doc.setFont('courier', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(77, 14, 19);
    doc.text('PRE-ORDER CONFIRMATION', margin, y);
    y += 16;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(45, 22, 26);
    doc.text(pdfSafe(data.fulfillmentConfirmation.statusHeadline), margin, y);
    y += 14;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(82, 57, 59);
    const confLines = doc.splitTextToSize(
      pdfSafe(data.fulfillmentConfirmation.confirmationLine),
      contentWidth
    ) as string[];
    confLines.forEach((cl) => {
      doc.text(cl, margin, y);
      y += 13;
    });

    if (data.fulfillmentConfirmation.pickupCode) {
      y += 4;
      doc.setFont('courier', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(77, 14, 19);
      doc.text(
        `Pickup Code: ${data.fulfillmentConfirmation.pickupCode}${
          data.fulfillmentConfirmation.pickupCodeUsed ? ' (COLLECTED)' : ''
        }`,
        margin,
        y
      );
      y += 14;
    }

    if (data.fulfillmentConfirmation.courierNote) {
      y += 2;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.4);
      doc.setTextColor(115, 86, 89);
      const cNotes = doc.splitTextToSize(
        pdfSafe(data.fulfillmentConfirmation.courierNote),
        contentWidth
      ) as string[];
      cNotes.forEach((cn) => {
        doc.text(cn, margin, y);
        y += 12;
      });
    }
  } else {
    ensureSpace(88);
    if (showBankDetails) {
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(216, 196, 172);
      doc.rect(margin, y, contentWidth, 68, 'FD');

      doc.setFont('courier', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(77, 14, 19);
      doc.text('PAYMENT DETAILS', margin + 12, y + 16);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(45, 22, 26);
      doc.text(`Account Name: ${pdfSafe(settings.accountName)}`, margin + 12, y + 32);
      doc.setFont('courier', 'bold');
      doc.text(`Account Number: ${pdfSafe(settings.accountNumber)}`, margin + 12, y + 46);
      doc.setFont('helvetica', 'normal');
      doc.text(`Bank: ${pdfSafe(settings.bankName)}`, margin + 12, y + 60);
      y += 76;
    } else {
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(216, 196, 172);
      doc.rect(margin, y, contentWidth, 40, 'FD');
      doc.setFont('courier', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(77, 14, 19);
      doc.text('SPECIFICATION NOTICE', margin + 12, y + 15);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(82, 57, 59);
      doc.text(
        'Approve this specification in your Order Tracker to generate your invoice with bank details.',
        margin + 12,
        y + 30
      );
      y += 48;
    }
  }

  drawHorizontalRule(6, 18);

  // ===========================================================================
  // 6. WARM STUDIO FOOTER
  // ===========================================================================
  ensureSpace(80);
  const cx = pageWidth / 2;

  doc.setFillColor(52, 8, 12);
  doc.rect(cx - 95, y - 10, 190, 20, 'F');
  doc.setFont('courier', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(251, 247, 242);
  doc.text(pdfSafe(data.thankYouHeading), cx, y + 3.5, { align: 'center' });
  y += 28;

  doc.setFont('times', 'italic');
  doc.setFontSize(20);
  doc.setTextColor(77, 14, 19);
  doc.text(data.thankYouSignature, cx, y, { align: 'center' });
  y += 16;

  doc.setFont('times', 'italic');
  doc.setFontSize(9.2);
  doc.setTextColor(115, 86, 89);
  const thanksWrapped = doc.splitTextToSize(pdfSafe(data.thankYouMessage), contentWidth - 40) as string[];
  thanksWrapped.forEach((line) => {
    doc.text(line, cx, y, { align: 'center' });
    y += 12;
  });

  paintPageFooter();

  const fileSuffix =
    effectiveType === 'specification'
      ? 'specification'
      : breakdown.isSplitPayment
      ? stage === 'initial'
        ? `invoice_${breakdown.initialPercent}_initial`
        : `invoice_${breakdown.finalPercent}_final`
      : 'invoice';

  const filename = `${order.orderNumber}_${fileSuffix}.pdf`;
  const docTitle = `${settings.bakeryName} · ${order.orderNumber} (${
    effectiveType === 'specification' ? 'Specification' : 'Invoice'
  })`;

  return { doc, filename, docTitle, settings };
};

export const generateOrderPdf = (
  order: Order,
  type: 'invoice' | 'specification',
  settingsOverride?: BakerySettings,
  invoiceStageOverride: 'auto' | InvoiceStage = 'auto',
  catalogs?: {
    menuItems?: MenuItem[];
    cakeFillings?: CakeFilling[];
    decorations?: SpecialtyDecoration[];
  }
) => {
  const { doc, filename } = buildOrderPdfDocument(
    order,
    type,
    settingsOverride,
    invoiceStageOverride,
    catalogs
  );
  doc.save(filename);
};

export const shareOrDownloadOrderPdf = async (
  order: Order,
  type: 'invoice' | 'specification',
  settingsOverride?: BakerySettings,
  invoiceStageOverride: 'auto' | InvoiceStage = 'auto',
  catalogs?: {
    menuItems?: MenuItem[];
    cakeFillings?: CakeFilling[];
    decorations?: SpecialtyDecoration[];
  }
): Promise<{ outcome: 'shared' | 'downloaded' | 'cancelled'; filename: string }> => {
  const { doc, filename, docTitle } = buildOrderPdfDocument(
    order,
    type,
    settingsOverride,
    invoiceStageOverride,
    catalogs
  );

  try {
    const blob = doc.output('blob');
    const pdfFile = new File([blob], filename, { type: 'application/pdf' });
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [pdfFile] })
    ) {
      await navigator.share({
        title: docTitle,
        files: [pdfFile]
      });
      return { outcome: 'shared', filename };
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { outcome: 'cancelled', filename };
    }
    // Fall through to save locally so user still receives the PDF
  }

  doc.save(filename);
  return { outcome: 'downloaded', filename };
};
