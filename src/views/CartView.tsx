import React, { useState } from 'react';
import { useBakery } from '../context/BakeryContext';
import { Order } from '../types';
import { generateOrderPdf } from '../utils/pdfGenerator';
import { PrintableReceipt } from '../components/PrintableReceipt';
import { JointOrderForm } from '../components/JointOrderForm';
import { CartSkeleton } from '../components/SkeletonLoader';
import { extractItemInspoPhotos } from '../utils/imageUpload';
import {
  ShoppingBag,
  Plus,
  Minus,
  CheckCircle2,
  ArrowRight,
  Share2,
  Download,
  KeyRound,
  Printer,
  AlertTriangle,
  Mail,
  ShieldCheck,
  Layers
} from 'lucide-react';

interface CartViewProps {
  setCurrentTab: (tab: string) => void;
}

export const CartView: React.FC<CartViewProps> = ({ setCurrentTab }) => {
  const {
    cart,
    cartItemsCount,
    orders,
    currentClient,
    isFirestoreLoading,
    updateCartQuantity,
    removeFromCart,
    cartTotal,
    isBakeryOpen,
    setActiveOrderSearch,
    bakerySettings,
    customerAuthUid,
    customerAuthEmail,
    signInCustomerWithGoogle,
    signOutCustomer,
    lastOrderEmailStatus
  } = useBakery();

  const [isJointOrder, setIsJointOrder] = useState<boolean>(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [placedMeta, setPlacedMeta] = useState<{ fullName: string; exactDate: string }>({
    fullName: '',
    exactDate: ''
  });
  const [showReceiptModal, setShowReceiptModal] = useState(false);

  const bakedGoodsItems = React.useMemo(
    () => cart.filter((item) => item.type !== 'custom_cake'),
    [cart]
  );

  const bakedGoodsUnits = React.useMemo(
    () => bakedGoodsItems.reduce((sum, item) => sum + item.quantity, 0),
    [bakedGoodsItems]
  );

  const bakedGoodsTotal = React.useMemo(
    () => bakedGoodsItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [bakedGoodsItems]
  );

  const getWhatsAppShareUrl = (orderNumber: string) => {
    const rawDigits = bakerySettings.whatsappNumber.replace(/\D/g, '');
    const waDigits =
      rawDigits.startsWith('0') && rawDigits.length === 11
        ? `234${rawDigits.slice(1)}`
        : rawDigits || '2348136945273';
    const msg = `Hello ${bakerySettings.bakeryName}! I just submitted an order (${orderNumber}) for ${placedMeta.fullName || placedOrder?.customerName || 'Guest'} on ${placedMeta.exactDate || placedOrder?.scheduledDate || ''}. Please check my order thread!`;
    return `https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}`;
  };

  if (placedOrder) {
    const isJoint = placedOrder.orderCategory === 'joint';
    const matchingEmailStatus =
      lastOrderEmailStatus && lastOrderEmailStatus.orderNumber === placedOrder.orderNumber
        ? lastOrderEmailStatus
        : null;

    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center space-y-6">
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-800 mx-auto flex items-center justify-center shadow-md">
          <CheckCircle2 className="w-9 h-9" />
        </div>

        <div>
          <span className="text-xs uppercase tracking-[0.25em] font-mono text-[#4D0E13] font-semibold">
            {isJoint ? 'Joint Cake & Treats Request Received' : 'Bakehouse Pre-Order Confirmed'}
          </span>
          <h1 className="text-4xl sm:text-5xl font-serif font-bold text-[#2D161A] mt-2">
            {isJoint ? 'Your joint dream order is in!' : 'Your pre-order is received!'}
          </h1>
          <p className="text-sm sm:text-base text-[#735659] mt-3 max-w-lg mx-auto leading-relaxed">
            Your private Order ID is{' '}
            <strong className="font-mono text-[#4D0E13] text-lg bg-[#F6EFEA] px-2.5 py-0.5 rounded border border-[#C8A49F]">
              {placedOrder.orderNumber}
            </strong>
            .{' '}
            {isJoint
              ? 'Chef Mima is reviewing your baked treats together with your bespoke cake specs to issue your unified joint specification & invoice. On invoice, you must pay the complete 100% amount for your baked goods alongside 60% for your custom cake (or 100% full for both).'
              : 'Chef Mima is reviewing your transfer proof now. Track your production stages, paid invoice, and pickup/dispatch details directly in your private thread.'}
          </p>
        </div>

        {matchingEmailStatus && (
          <div
            className={`max-w-md mx-auto rounded-2xl border p-4 text-xs text-left flex items-start gap-3 ${
              matchingEmailStatus.sent
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-[#F6EFEA] border-[#C8A49F] text-[#52393B]'
            }`}
          >
            <Mail
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                matchingEmailStatus.sent ? 'text-emerald-700' : 'text-[#4D0E13]'
              }`}
            />
            <div className="space-y-1 flex-1">
              <strong className="block text-[#2D161A]">
                {matchingEmailStatus.sent
                  ? 'Order email alert sent to Chef Mima (mima23om@gmail.com)'
                  : 'Email Alert Prepared for Chef Mima'}
              </strong>
              <p className="leading-relaxed">
                {matchingEmailStatus.sent
                  ? 'Chef Mima has received an automatic email notification with your full item summary.'
                  : 'Your order is synced to the studio queue. You can also send a direct email copy to mima23om@gmail.com below.'}
              </p>
              {!matchingEmailStatus.sent && matchingEmailStatus.mailtoUrl && (
                <a
                  href={matchingEmailStatus.mailtoUrl}
                  className="inline-flex items-center gap-1.5 font-bold text-[#4D0E13] underline pt-1"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Send Email Copy to Chef Mima
                </a>
              )}
            </div>
          </div>
        )}

        {placedOrder.fulfillmentMethod === 'pickup' && (
          <div className="max-w-md mx-auto rounded-2xl bg-[#F6EFEA] border border-[#C8A49F] p-4 flex items-center justify-between text-xs text-left">
            <div className="flex items-center gap-2.5">
              <KeyRound className="w-5 h-5 text-[#4D0E13] shrink-0" />
              <div>
                <strong className="text-[#2D161A] block">Studio Pickup Code</strong>
                <span className="text-[#735659]">Keep this safe for collection</span>
              </div>
            </div>
            <span className="font-mono text-base font-bold bg-[#4D0E13] text-white px-3 py-1 rounded-lg">
              {placedOrder.pickupCode}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
          <button
            onClick={() => {
              setActiveOrderSearch(placedOrder.orderNumber);
              setCurrentTab('track');
            }}
            className="w-full sm:w-auto rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-6 py-3.5 text-sm font-semibold transition flex items-center justify-center gap-2 shadow-sm"
          >
            Open My Order Thread
            <ArrowRight className="w-4 h-4" />
          </button>

          {(isJoint ||
            Boolean(placedOrder.invoiceGenerated) ||
            ['payment_confirmed', 'in_production', 'completed'].includes(placedOrder.status)) && (
            <>
              <button
                type="button"
                onClick={() => setShowReceiptModal(true)}
                className="w-full sm:w-auto rounded-xl border border-[#4D0E13] bg-[#F6EFEA] hover:bg-[#C8A49F]/40 text-[#4D0E13] px-6 py-3.5 text-sm font-semibold transition flex items-center justify-center gap-2 shadow-xs"
              >
                <Printer className="w-4 h-4" />
                Printable Receipt
              </button>

              <button
                type="button"
                onClick={() => generateOrderPdf(placedOrder, 'invoice', bakerySettings)}
                className="w-full sm:w-auto rounded-xl border border-[#4D0E13] bg-white hover:bg-[#F6EFEA] text-[#4D0E13] px-6 py-3.5 text-sm font-semibold transition flex items-center justify-center gap-2 shadow-xs"
              >
                <Download className="w-4 h-4" />
                {isJoint ? 'Download Joint Invoice PDF' : 'Download Invoice PDF'}
              </button>
            </>
          )}

          <a
            href={getWhatsAppShareUrl(placedOrder.orderNumber)}
            target="_blank"
            rel="noreferrer"
            className="w-full sm:w-auto rounded-xl bg-[#25D366] hover:bg-[#20BE59] text-white px-6 py-3.5 text-sm font-semibold transition flex items-center justify-center gap-2 shadow-sm"
          >
            <Share2 className="w-4 h-4" />
            Send on WhatsApp
          </a>
        </div>

        <div className="pt-6 border-t border-[#D8C4AC] text-xs text-[#735659]">
          <p>Keep your Order ID handy to check updates and unlock your review card after collection.</p>
        </div>

        {showReceiptModal && (
          <PrintableReceipt
            order={placedOrder}
            specification={placedOrder.specification}
            onClose={() => setShowReceiptModal(false)}
          />
        )}
      </div>
    );
  }

  if (isFirestoreLoading && !placedOrder) {
    return <CartSkeleton />;
  }

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center space-y-6">
        <div className="w-20 h-20 rounded-full bg-[#F6EFEA] border border-[#C8A49F] text-[#4D0E13] mx-auto flex items-center justify-center">
          <ShoppingBag className="w-10 h-10" />
        </div>
        <h2 className="text-3xl font-serif font-bold text-[#2D161A]">Your Basket is Empty</h2>
        <p className="text-sm text-[#735659] max-w-md mx-auto">
          Explore our oven-fresh treats, cupcakes, savory mini pies, or design your bespoke celebration cake in the Custom Cake Studio.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            onClick={() => setCurrentTab('menu')}
            className="rounded-xl bg-[#4D0E13] text-white px-6 py-3 text-sm font-semibold hover:bg-[#3D0A0F] transition"
          >
            Browse Treats Menu
          </button>
          <button
            onClick={() => setCurrentTab('cake-studio')}
            className="rounded-xl border border-[#4D0E13] bg-white text-[#4D0E13] px-6 py-3 text-sm font-semibold hover:bg-[#F6EFEA] transition"
          >
            Launch Custom Cake Studio
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] uppercase tracking-wider font-mono text-[#4D0E13] font-semibold">
            Bakehouse Basket &amp; Pre-Order Checkout
          </span>
          <h1 className="text-3xl sm:text-5xl font-serif font-bold text-[#2D161A]">
            Your Basket ({cart.length} {cart.length === 1 ? 'Product' : 'Products'} · {cartItemsCount} {cartItemsCount === 1 ? 'Unit' : 'Units'})
          </h1>
          <p className="text-xs sm:text-sm text-[#735659] mt-1">
            Review your treats, choose your Thursday–Saturday delivery or pickup window, and attach your transfer proof.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto shrink-0">
          <div className="rounded-xl bg-[#F6EFEA] border border-[#C8A49F] px-4 py-2 text-right">
            <span className="block text-[10px] font-mono uppercase tracking-wider text-[#735659]">
              Baked Goods Total
            </span>
            <span className="font-mono font-bold text-base text-[#4D0E13] tabular-nums">
              ₦{bakedGoodsTotal.toLocaleString()}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setCurrentTab('menu')}
            className="rounded-xl border border-[#4D0E13] bg-white hover:bg-[#F6EFEA] text-[#4D0E13] px-4 py-2.5 text-xs font-bold transition shrink-0"
          >
            + Add More Baked Goods
          </button>
        </div>
      </div>

      {/* Warm Bakehouse Cart Greeting & Optional Client Account Link */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[#F6EFEA] border border-[#C8A49F] p-4 flex items-start gap-3 text-xs text-[#52393B]">
          <ShoppingBag className="w-4 h-4 text-[#4D0E13] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <strong className="block text-[#2D161A]">
              Go on, fill your cart with more goodness! A little more freshly baked happiness never hurts.
            </strong>
            <p className="leading-relaxed text-[#735659]">
              Pre-orders run Monday – Wednesday for Thursday – Saturday evening delivery or studio pickup.
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#D8C4AC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#52393B]">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#4D0E13] shrink-0 mt-0.5" />
            <div>
              <strong className="block text-[#2D161A]">
                {customerAuthUid
                  ? `Private Client Account (${customerAuthEmail || 'Signed In'})`
                  : 'Optional: Link Order to Your Google Account'}
              </strong>
              <p className="text-[11px] text-[#735659] mt-0.5">
                {customerAuthUid
                  ? 'Your order is saved privately under your signed-in account.'
                  : 'Sign in with Google to save orders under your personal account, or check out as a guest.'}
              </p>
            </div>
          </div>
          {customerAuthUid ? (
            <button
              type="button"
              onClick={() => void signOutCustomer()}
              className="rounded-xl border border-[#D8C4AC] bg-[#EEE4DA] hover:bg-[#F6EFEA] text-[#4D0E13] px-3 py-1.5 text-[11px] font-bold transition shrink-0"
            >
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInCustomerWithGoogle()}
              className="rounded-xl border border-[#4D0E13] bg-[#F6EFEA] hover:bg-[#C8A49F]/40 text-[#4D0E13] px-3 py-1.5 text-[11px] font-bold transition shrink-0"
            >
              Sign In with Google
            </button>
          )}
        </div>
      </div>

      {!isBakeryOpen && (
        <div className="rounded-2xl bg-red-50 border-2 border-red-300 p-4 flex items-start gap-3 text-xs text-red-900">
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <strong className="block text-sm text-red-950">Bakery Is Currently Closed · Checkout Paused</strong>
            <p className="mt-0.5 leading-relaxed">
              Your basket items remain saved here, but new orders and joint cake requests cannot go through until Chef Mima reopens the studio.
            </p>
          </div>
        </div>
      )}

      {/* Basket Items List */}
      <div className="rounded-3xl bg-white border border-[#D8C4AC] overflow-hidden shadow-xs divide-y divide-[#D8C4AC]">
        {cart.map((item) => (
          <div key={item.id} className="p-6 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                {(() => {
                  const photos = extractItemInspoPhotos(item);
                  if (photos.length === 0) return null;
                  return (
                    <div className="flex flex-wrap gap-1.5 max-w-[140px] shrink-0">
                      {photos.map((photo, pIdx) => (
                        <img
                          key={pIdx}
                          src={photo}
                          alt={`Client Inspo ${pIdx + 1}`}
                          className="w-12 h-12 rounded-xl object-cover border border-[#C8A49F] shrink-0"
                        />
                      ))}
                    </div>
                  );
                })()}
                <div>
                  <h3 className="font-serif font-bold text-lg text-[#2D161A]">{item.name}</h3>
                  <p className="text-xs text-[#735659] mt-0.5 leading-relaxed">{item.details}</p>
                  <span className="font-mono text-xs text-[#4D0E13] font-semibold block mt-1 tabular-nums">
                    ₦{item.unitPrice.toLocaleString()} each
                  </span>
                </div>
              </div>

              <button
                onClick={() => removeFromCart(item.id)}
                className="text-xs text-red-600 hover:text-red-700 underline font-medium shrink-0"
              >
                Remove
              </button>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-2 rounded-xl bg-[#EEE4DA] border border-[#D8C4AC] p-1">
                <button
                  onClick={() => updateCartQuantity(item.id, -1)}
                  className="w-7 h-7 flex items-center justify-center rounded-lg text-[#52393B] hover:bg-white transition"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-6 text-center font-mono font-bold text-sm text-[#2D161A] tabular-nums">
                  {item.quantity}
                </span>
                <button
                  onClick={() => updateCartQuantity(item.id, 1)}
                  className="w-7 h-7 flex items-center justify-center rounded-lg text-[#52393B] hover:bg-white transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="text-right">
                <span className="font-mono font-bold text-base text-[#2D161A] tabular-nums">
                  ₦{(item.unitPrice * item.quantity).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        ))}

        {/* Combined Baked Goods Total Footer */}
        <div className="bg-[#F6EFEA] px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] font-semibold block">
              Baked Goods Summary · {bakedGoodsItems.length}{' '}
              {bakedGoodsItems.length === 1 ? 'Product' : 'Products'} ({bakedGoodsUnits}{' '}
              {bakedGoodsUnits === 1 ? 'Unit' : 'Units'})
            </span>
            <p className="text-xs text-[#735659] mt-0.5">
              Combined total of all baked goods currently in your basket
            </p>
          </div>
          <div className="sm:text-right">
            <span className="text-xs font-medium text-[#52393B] block sm:inline sm:mr-2">
              Baked Goods Total:
            </span>
            <span className="font-serif text-2xl font-bold text-[#4D0E13] tabular-nums">
              ₦{bakedGoodsTotal.toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* Dedicated JointOrderForm component combining custom cake enquiries & standard baked goods pre-orders */}
      <JointOrderForm
        isJointOrder={isJointOrder}
        setIsJointOrder={setIsJointOrder}
        cart={cart}
        cartTotal={cartTotal}
        onOrderPlaced={(order, meta) => {
          setPlacedMeta(meta);
          setPlacedOrder(order);
          window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
};
