import React, { useState } from 'react';
import { InvoiceStage, Order, OrderSpecification } from '../types';
import { useBakery } from '../context/BakeryContext';
import { Printer, Download, Share2, X, ArrowLeft } from 'lucide-react';
import { generateOrderPdf, shareOrDownloadOrderPdf } from '../utils/pdfGenerator';
import { getOrderPaymentBreakdown, resolveInvoiceStage } from '../utils/paymentSchedule';
import { EditorialInvoiceBody } from './EditorialInvoiceBody';

interface DocumentModalProps {
  order: Order;
  specification?: OrderSpecification;
  type?: 'specification' | 'invoice';
  defaultInvoiceStage?: 'auto' | InvoiceStage;
  onClose: () => void;
}

export const DocumentModal: React.FC<DocumentModalProps> = ({
  order,
  specification,
  type = 'specification',
  defaultInvoiceStage = 'auto',
  onClose
}) => {
  const { bakerySettings, menuItems, cakeFillings, decorations } = useBakery();

  const activeSpecInput = specification || order.specification;
  const breakdown = getOrderPaymentBreakdown(order, activeSpecInput);
  const [selectedStage, setSelectedStage] = useState<InvoiceStage>(() =>
    resolveInvoiceStage(breakdown, defaultInvoiceStage)
  );

  const isInvoice =
    breakdown.isBakedGoodsOnly ||
    type === 'invoice' ||
    order.invoiceGenerated ||
    order.status === 'invoice_sent' ||
    order.status === 'payment_proof_received' ||
    order.status === 'payment_confirmed' ||
    order.status === 'in_production' ||
    order.status === 'completed';

  const docType: 'invoice' | 'specification' = isInvoice ? 'invoice' : 'specification';
  const stage: InvoiceStage = isInvoice && breakdown.isSplitPayment ? selectedStage : 'full';

  const cleanOrderNum = order.orderNumber.replace(/^MIMA-/, '');
  const stageCode =
    isInvoice && breakdown.isSplitPayment ? (stage === 'initial' ? '-P1' : '-P2') : '';
  const docRef = isInvoice ? `INV-${cleanOrderNum}${stageCode}` : `SPEC-${cleanOrderNum}`;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="printable-receipt-overlay fixed inset-0 z-50 overflow-y-auto overflow-x-hidden bg-black/65 backdrop-blur-sm p-2 sm:p-6">
      <div className="printable-receipt-sheet relative w-full max-w-4xl mx-auto rounded-2xl sm:rounded-3xl bg-[#FBF7F2] border border-[#C8A49F] shadow-2xl text-[#2D161A] my-2 sm:my-6 overflow-hidden print:m-0 print:border-none print:shadow-none print:w-full">
        {/* Top Action Bar (hidden in print) */}
        <div className="no-print sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C4AC] bg-[#EEE4DA] px-3 sm:px-6 py-3 shadow-xs">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-[#4D0E13]/30 px-3 py-1.5 text-xs font-bold text-[#34080C] hover:bg-[#F6EFEA] transition whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#4D0E13]" />
              Return
            </button>
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] font-semibold bg-white border border-[#D8C4AC] px-2.5 py-1 rounded-md truncate max-w-[155px]">
              {docRef}
            </span>

            {isInvoice && breakdown.isSplitPayment && (
              <div className="flex items-center gap-1 p-1 rounded-lg bg-white border border-[#D8C4AC]">
                <button
                  type="button"
                  onClick={() => setSelectedStage('initial')}
                  className={`px-2 py-1 rounded text-[11px] font-bold transition whitespace-nowrap ${
                    stage === 'initial'
                      ? 'bg-[#4D0E13] text-white'
                      : 'text-[#52393B] hover:bg-[#F6EFEA]'
                  }`}
                >
                  First ({breakdown.initialPercent}%)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedStage('final')}
                  className={`px-2 py-1 rounded text-[11px] font-bold transition whitespace-nowrap ${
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

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-[#D8C4AC] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#2D161A] hover:bg-[#F6EFEA] transition whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 text-[#4D0E13]" />
              <span>Print</span>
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#34080C] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-white hover:bg-[#4D0E13] transition whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5 text-[#C8A49F]" />
              <span>Send PDF</span>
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#4D0E13] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-white hover:bg-[#3D0A0F] transition whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close document"
              className="p-1.5 text-[#735659] hover:text-[#4D0E13] transition rounded-lg hover:bg-white"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>

        <EditorialInvoiceBody
          order={order}
          specification={specification}
          docType={docType}
          stage={stage}
        />

        {/* Bottom Return / Print / PDF Footer Bar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 px-5 sm:px-10 py-4 bg-[#EEE4DA]/60 border-t border-[#D8C4AC]">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-[#4D0E13] px-4 py-2 text-xs font-bold text-[#4D0E13] hover:bg-[#F6EFEA] transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Return
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#4D0E13] px-4 py-2 text-xs font-bold text-white hover:bg-[#3D0A0F] transition"
            >
              <Printer className="w-3.5 h-3.5 text-[#C8A49F]" />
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#34080C] px-4 py-2 text-xs font-bold text-white hover:bg-[#4D0E13] transition"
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-[#D8C4AC] px-4 py-2 text-xs font-bold text-[#2D161A] hover:bg-[#F6EFEA] transition"
            >
              <Download className="w-3.5 h-3.5 text-[#4D0E13]" />
              Save PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
