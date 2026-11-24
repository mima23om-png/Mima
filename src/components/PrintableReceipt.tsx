import React, { useState } from 'react';
import { InvoiceStage, Order, OrderSpecification } from '../types';
import { useBakery } from '../context/BakeryContext';
import { generateOrderPdf, shareOrDownloadOrderPdf } from '../utils/pdfGenerator';
import { getOrderPaymentBreakdown, resolveInvoiceStage } from '../utils/paymentSchedule';
import { EditorialInvoiceBody } from './EditorialInvoiceBody';
import { Printer, Download, Share2, X, ArrowLeft } from 'lucide-react';

interface PrintableReceiptProps {
  order: Order;
  specification?: OrderSpecification;
  defaultDocType?: 'invoice' | 'specification';
  defaultInvoiceStage?: 'auto' | InvoiceStage;
  onClose: () => void;
}

export const PrintableReceipt: React.FC<PrintableReceiptProps> = ({
  order,
  specification,
  defaultDocType,
  defaultInvoiceStage = 'auto',
  onClose
}) => {
  const { bakerySettings, menuItems, cakeFillings, decorations } = useBakery();

  const activeSpecInput = specification || order.specification;
  const breakdown = getOrderPaymentBreakdown(order, activeSpecInput);

  const inferredDocType: 'invoice' | 'specification' = breakdown.isBakedGoodsOnly
    ? 'invoice'
    : defaultDocType ??
      (order.invoiceGenerated ||
      order.status === 'invoice_sent' ||
      order.status === 'payment_proof_received' ||
      order.status === 'payment_confirmed' ||
      order.status === 'in_production' ||
      order.status === 'completed'
        ? 'invoice'
        : 'specification');

  const [docType, setDocType] = useState<'invoice' | 'specification'>(inferredDocType);
  const [invoiceStage, setInvoiceStage] = useState<InvoiceStage>(() =>
    resolveInvoiceStage(breakdown, defaultInvoiceStage)
  );

  const stage: InvoiceStage = docType === 'invoice' && breakdown.isSplitPayment ? invoiceStage : 'full';

  const cleanOrderNum = order.orderNumber.replace(/^MIMA-/, '');
  const stageSuffix =
    docType === 'invoice' && breakdown.isSplitPayment ? (stage === 'initial' ? '-P1' : '-P2') : '';
  const receiptRef =
    docType === 'specification' ? `SPEC-${cleanOrderNum}` : `INV-${cleanOrderNum}${stageSuffix}`;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="printable-receipt-overlay fixed inset-0 z-50 overflow-y-auto overflow-x-hidden bg-black/70 backdrop-blur-sm p-2 sm:p-6">
      <div className="printable-receipt-sheet relative w-full max-w-4xl mx-auto rounded-2xl sm:rounded-3xl bg-[#FBF7F2] border border-[#C8A49F] shadow-2xl text-[#2D161A] my-2 sm:my-6 overflow-hidden print:m-0 print:border-none print:shadow-none print:w-full">
        {/* Top Action Bar (Hidden in Print) */}
        <div className="no-print sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2.5 border-b border-[#D8C4AC] bg-[#EEE4DA] text-[#2D161A] px-3 sm:px-6 py-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-[#4D0E13]/30 text-[#34080C] px-3 py-1.5 text-xs font-bold hover:bg-[#F6EFEA] transition whitespace-nowrap shadow-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#4D0E13]" />
              Return
            </button>
            <span className="text-[11px] font-mono uppercase tracking-wider bg-white border border-[#D8C4AC] text-[#4D0E13] px-2.5 py-1 rounded-lg font-bold truncate max-w-[160px]">
              {receiptRef}
            </span>
            {!breakdown.isBakedGoodsOnly && (
              <div className="flex items-center gap-1 p-1 rounded-lg bg-white border border-[#D8C4AC]">
                <button
                  type="button"
                  onClick={() => setDocType('specification')}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition ${
                    docType === 'specification'
                      ? 'bg-[#4D0E13] text-white'
                      : 'text-[#52393B] hover:bg-[#F6EFEA]'
                  }`}
                >
                  Specification
                </button>
                <button
                  type="button"
                  onClick={() => setDocType('invoice')}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition ${
                    docType === 'invoice'
                      ? 'bg-[#4D0E13] text-white'
                      : 'text-[#52393B] hover:bg-[#F6EFEA]'
                  }`}
                >
                  Invoice
                </button>
              </div>
            )}
            {docType === 'invoice' && breakdown.isSplitPayment && (
              <div className="flex items-center gap-1 p-1 rounded-lg bg-white border border-[#D8C4AC]">
                <button
                  type="button"
                  onClick={() => setInvoiceStage('initial')}
                  className={`px-2 py-1 rounded text-[11px] font-bold whitespace-nowrap transition ${
                    stage === 'initial'
                      ? 'bg-[#4D0E13] text-white'
                      : 'text-[#52393B] hover:bg-[#F6EFEA]'
                  }`}
                >
                  First ({breakdown.initialPercent}%)
                </button>
                <button
                  type="button"
                  onClick={() => setInvoiceStage('final')}
                  className={`px-2 py-1 rounded text-[11px] font-bold whitespace-nowrap transition ${
                    stage === 'final'
                      ? 'bg-[#4D0E13] text-white'
                      : 'text-[#52393B] hover:bg-[#F6EFEA]'
                  }`}
                >
                  Second ({breakdown.finalPercent}%)
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-[#D8C4AC] text-[#34080C] px-3 py-1.5 text-xs font-bold hover:bg-[#F6EFEA] transition whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 text-[#4D0E13]" />
              Print
            </button>
            <button
              type="button"
              onClick={() =>
                void shareOrDownloadOrderPdf(order, docType, bakerySettings, stage, {
                  menuItems,
                  cakeFillings,
                  decorations
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#34080C] px-2.5 sm:px-3 py-1.5 text-xs font-bold text-white hover:bg-[#4D0E13] transition whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5 text-[#C8A49F]" />
              Send PDF
            </button>
            <button
              type="button"
              onClick={() =>
                generateOrderPdf(order, docType, bakerySettings, stage, {
                  menuItems,
                  cakeFillings,
                  decorations
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4D0E13] px-2.5 sm:px-3 py-1.5 text-xs font-bold text-white hover:bg-[#3D0A0F] transition whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#C8A49F]" />
              Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="p-1.5 text-[#735659] hover:text-[#4D0E13] rounded-lg hover:bg-white transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <EditorialInvoiceBody
          order={order}
          specification={specification}
          docType={docType}
          stage={stage}
        />

        {/* Bottom Action Bar (Hidden in Print) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-5 sm:px-10 py-4 bg-[#EEE4DA]/60 border-t border-[#D8C4AC]">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-[#4D0E13] text-[#4D0E13] px-4 py-2 text-xs font-bold hover:bg-[#F6EFEA] transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Return
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4D0E13] text-white px-4 py-2 text-xs font-bold hover:bg-[#34080C] transition"
            >
              <Printer className="w-4 h-4 text-[#C8A49F]" />
              Print Sheet
            </button>
            <button
              type="button"
              onClick={() =>
                void shareOrDownloadOrderPdf(order, docType, bakerySettings, stage, {
                  menuItems,
                  cakeFillings,
                  decorations
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#34080C] text-white px-4 py-2 text-xs font-bold hover:bg-[#4D0E13] transition"
            >
              <Share2 className="w-4 h-4 text-[#C8A49F]" />
              Send PDF
            </button>
            <button
              type="button"
              onClick={() =>
                generateOrderPdf(order, docType, bakerySettings, stage, {
                  menuItems,
                  cakeFillings,
                  decorations
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-[#D8C4AC] text-[#34080C] px-4 py-2 text-xs font-bold hover:bg-[#F6EFEA] transition"
            >
              <Download className="w-4 h-4 text-[#4D0E13]" />
              Save PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
