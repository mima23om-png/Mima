import React, { useState, useEffect } from 'react';
import { useBakery } from '../context/BakeryContext';
import { Order, OrderStatus, InvoiceStage } from '../types';
import { compressImageDataUrl } from '../utils/trackSecurity';
import { DocumentModal } from '../components/DocumentModal';
import { PrintableReceipt } from '../components/PrintableReceipt';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { OrderTrackSkeleton } from '../components/SkeletonLoader';
import { LoyaltyPointsTracker } from '../components/LoyaltyPointsTracker';
import { generateOrderPdf } from '../utils/pdfGenerator';
import { doesOrderBelongToClient, normalizePhone } from '../utils/orderGuards';
import { getHoursUntilOrder } from '../utils/reminderScheduler';
import { getOrderPaymentBreakdown } from '../utils/paymentSchedule';
import { extractItemInspoPhotos } from '../utils/imageUpload';
import { SubmittedCakeOrderCard } from '../components/SubmittedCakeOrderCard';
import { buildStructuredInvoiceData, formatInvoiceNgn } from '../utils/invoiceData';
import {
  buildClientAcceptedProposedTimeMessage,
  buildClientDeclinedProposedTimeMessage,
  buildOwnerDeclinedTimeMessage,
  buildOwnerProposedTimeMessage,
  formatOrderRequestedTimeLabel
} from '../utils/timeDecisionMessages';
import confetti from 'canvas-confetti';
import {
  Search,
  CheckCircle2,
  FileText,
  DollarSign,
  Upload,
  Copy,
  Check,
  Sparkles,
  Phone,
  X,
  Star,
  Download,
  AlertTriangle,
  Truck,
  KeyRound,
  Lock,
  Printer,
  CreditCard,
  LogOut,
  Bell,
  RotateCcw,
  UserCheck,
  Clock,
  ArrowLeft,
  ShieldCheck
} from 'lucide-react';

interface OrderTrackViewProps {
  setCurrentTab: (tab: string) => void;
}

const CUSTOM_CAKE_STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'pending', label: 'Pending' },
  { key: 'negotiation', label: 'Negotiation / Specs sent' },
  { key: 'client_agreed', label: 'Client agreed' },
  { key: 'invoice_sent', label: 'Invoice sent' },
  { key: 'payment_proof_received', label: 'Payment proof received' },
  { key: 'payment_confirmed', label: 'Payment confirmed' },
  { key: 'in_production', label: 'In production' },
  { key: 'completed', label: 'Completed' }
];

const BAKED_GOODS_STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'pending', label: 'Pending' },
  { key: 'payment_proof_received', label: 'Confirmed / Proof of payment received' },
  { key: 'invoice_sent', label: 'Invoice sent' },
  { key: 'in_production', label: 'In production' },
  { key: 'completed', label: 'Completed' }
];

const getClientOrderStatusBadge = (
  status: OrderStatus
): { label: string; badgeClass: string } => {
  switch (status) {
    case 'completed':
      return {
        label: 'Completed',
        badgeClass: 'bg-emerald-100 border-emerald-300 text-emerald-900'
      };
    case 'cancelled':
      return {
        label: 'Cancelled',
        badgeClass: 'bg-red-100 border-red-300 text-red-800'
      };
    case 'pending':
      return {
        label: 'Pending',
        badgeClass: 'bg-amber-100 border-amber-300 text-amber-900'
      };
    case 'negotiation':
      return {
        label: 'Specs Ready',
        badgeClass: 'bg-blue-100 border-blue-300 text-blue-900'
      };
    case 'client_agreed':
      return {
        label: 'Agreed',
        badgeClass: 'bg-blue-100 border-blue-300 text-blue-900'
      };
    case 'invoice_sent':
      return {
        label: 'Invoice Sent',
        badgeClass: 'bg-blue-100 border-blue-300 text-blue-900'
      };
    case 'payment_proof_received':
      return {
        label: 'Proof Received',
        badgeClass: 'bg-blue-100 border-blue-300 text-blue-900'
      };
    case 'payment_confirmed':
      return {
        label: 'Payment Confirmed',
        badgeClass: 'bg-blue-100 border-blue-300 text-blue-900'
      };
    case 'in_production':
    default:
      return {
        label: 'In Progress',
        badgeClass: 'bg-blue-100 border-blue-300 text-blue-900'
      };
  }
};

export const OrderTrackView: React.FC<OrderTrackViewProps> = ({ setCurrentTab }) => {
  const {
    orders,
    getOrderById,
    lookupPrivateOrderFromFirebase,
    fetchClientOrdersByPhoneFromFirebase,
    subscribeOrderTrackState,
    activeOrderSearch,
    clientOrderIds,
    setActiveOrderSearch,
    sendOrderMessage,
    clientAgreeSpecification,
    clientProposePrice,
    uploadPaymentProof,
    setDispatchChannelPreference,
    respondToProposedTime,
    addReview,
    notify,
    currentClient,
    loginClient,
    logoutClient,
    reorderFromOrder,
    pushRemindersEnabled,
    setPushRemindersEnabled,
    notificationPermission,
    requestPushPermission,
    reminderLogs,
    triggerTest24hReminder,
    bakerySettings,
    menuItems,
    cakeFillings,
    decorations,
    acrylicBoxPrices,
    currentClientLoyalty,
    customerAuthEmail
  } = useBakery();

  const [loginName, setLoginName] = useState<string>('');
  const [loginPhone, setLoginPhone] = useState<string>('');
  const [loginEmail, setLoginEmail] = useState<string>(customerAuthEmail || '');
  const [lookupPhone, setLookupPhone] = useState<string>('');
  const [privacyBlockedOrderNum, setPrivacyBlockedOrderNum] = useState<string>('');

  const canClientAccessOrder = (ord: Order | undefined, verifyPhone?: string): boolean => {
    if (!ord) return false;
    if (clientOrderIds.includes(ord.orderNumber)) return true;
    if (currentClient && doesOrderBelongToClient(ord, currentClient.phone, clientOrderIds)) {
      return true;
    }
    const cleanInputPhone = normalizePhone(verifyPhone || '');
    const cleanOrderPhone = normalizePhone(ord.customerPhone || '');
    if (cleanInputPhone.length >= 7 && cleanOrderPhone.length >= 7) {
      return cleanInputPhone === cleanOrderPhone || cleanInputPhone.slice(-9) === cleanOrderPhone.slice(-9);
    }
    return false;
  };

  const [searchInput, setSearchInput] = useState<string>(activeOrderSearch || '');
  const [currentOrder, setCurrentOrder] = useState<Order | undefined>(() => {
    if (!activeOrderSearch) return undefined;
    const found = getOrderById(activeOrderSearch);
    return canClientAccessOrder(found) ? found : undefined;
  });
  const [isLoading, setIsLoading] = useState(false);

  // Live Firestore subscription on the unlocked order (no email or password required)
  useEffect(() => {
    if (!currentOrder?.orderNumber) return;
    const phoneForLiveTrack =
      (normalizePhone(lookupPhone).length >= 7 ? lookupPhone : '') ||
      currentClient?.phone ||
      (normalizePhone(currentOrder.customerPhone).length >= 7 ? currentOrder.customerPhone : '');
    if (normalizePhone(phoneForLiveTrack).length < 7) return;
    return subscribeOrderTrackState(currentOrder.orderNumber, phoneForLiveTrack, (liveOrder) => {
      setCurrentOrder(liveOrder);
    });
  }, [currentOrder?.orderNumber, currentClient?.phone, lookupPhone]);

  // Sync whenever orders or activeOrderSearch changes (strictly scoped to client's own orders)
  useEffect(() => {
    if (activeOrderSearch) {
      setSearchInput(activeOrderSearch);
      const refreshed = getOrderById(activeOrderSearch);
      if (refreshed && canClientAccessOrder(refreshed, lookupPhone)) {
        setCurrentOrder(refreshed);
        setPrivacyBlockedOrderNum('');
        setReviewAuthor((prev) => prev || refreshed.customerName);
        setReviewOccasion(refreshed.eventType || (refreshed.orderCategory === 'baked_goods' ? 'Bakehouse Treats Pre-order' : 'Celebration Cake'));
        setReviewSubmitted(Boolean(refreshed.reviewSubmitted));
      } else {
        setCurrentOrder(undefined);
      }
    } else {
      setCurrentOrder(undefined);
    }
  }, [activeOrderSearch, orders, currentClient, clientOrderIds]);

  // Modals & Panels
  const [showDocModal, setShowDocModal] = useState(false);
  const [docModalStage, setDocModalStage] = useState<'auto' | InvoiceStage>('auto');
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [receiptModalStage, setReceiptModalStage] = useState<'auto' | InvoiceStage>('auto');
  const [showNegotiateModal, setShowNegotiateModal] = useState(false);
  const [showAgreementModal, setShowAgreementModal] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<'full_100' | 'split_60_40' | 'split_50_50'>('full_100');

  const handleClearOrderView = () => {
    setSearchInput('');
    setPrivacyBlockedOrderNum('');
    setCurrentOrder(undefined);
    setActiveOrderSearch('');
  };

  // Negotiation Form state
  const [counterPrice, setCounterPrice] = useState<number>(currentOrder?.subtotal || 25000);
  const [counterNote, setCounterNote] = useState<string>('');

  // Chat input & Bakers' Thread notification state
  const [chatInput, setChatInput] = useState<string>('');
  const [copiedBank, setCopiedBank] = useState(false);
  const [seenBakerMsgCounts, setSeenBakerMsgCounts] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem('mima_seen_baker_msgs_v1');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const markBakerThreadRead = (ordId: string, count: number) => {
    setSeenBakerMsgCounts((prev) => {
      const next = { ...prev, [ordId]: count };
      try {
        localStorage.setItem('mima_seen_baker_msgs_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Review submission state
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState<string>('');
  const [reviewAuthor, setReviewAuthor] = useState<string>(currentOrder?.customerName || '');
  const [reviewOccasion, setReviewOccasion] = useState<string>(currentOrder?.eventType || 'Celebration Experience');
  const [reviewSubmitted, setReviewSubmitted] = useState<boolean>(Boolean(currentOrder?.reviewSubmitted));

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchInput.trim().toUpperCase();
    if (!cleaned) {
      notify('Please enter your Order ID to look up your order.', 'warning');
      return;
    }

    const verifyPhone = currentClient?.phone || lookupPhone.trim();
    setIsLoading(true);

    try {
      const localFound = getOrderById(cleaned);
      if (localFound) {
        if (!canClientAccessOrder(localFound, verifyPhone)) {
          setCurrentOrder(undefined);
          setPrivacyBlockedOrderNum(localFound.orderNumber);
          if (currentClient) {
            notify('Client Privacy Protected: That Order ID does not belong to your WhatsApp account.', 'warning');
          } else {
            notify('Client Privacy Protected: Enter the WhatsApp phone number used for this order to unlock it.', 'warning');
          }
          return;
        }
        setPrivacyBlockedOrderNum('');
        setCurrentOrder(localFound);
        setActiveOrderSearch(localFound.orderNumber);
        setReviewAuthor(localFound.customerName);
        setReviewSubmitted(Boolean(localFound.reviewSubmitted));

        const phoneForRefresh = verifyPhone || localFound.customerPhone;
        if (normalizePhone(phoneForRefresh).length >= 7) {
          void lookupPrivateOrderFromFirebase(localFound.orderNumber, phoneForRefresh);
        }
        return;
      }

      // Cross-device passwordless Firebase SHA-256 verification (Order ID + WhatsApp Phone)
      const remoteResult = await lookupPrivateOrderFromFirebase(cleaned, verifyPhone);
      if (remoteResult.status === 'found' && remoteResult.order) {
        setPrivacyBlockedOrderNum('');
        setCurrentOrder(remoteResult.order);
        setActiveOrderSearch(remoteResult.order.orderNumber);
        setReviewAuthor(remoteResult.order.customerName);
        setReviewSubmitted(Boolean(remoteResult.order.reviewSubmitted));
        notify(`Order ${remoteResult.order.orderNumber} unlocked.`, 'success');
      } else if (remoteResult.status === 'needs_phone') {
        setCurrentOrder(undefined);
        setPrivacyBlockedOrderNum(cleaned);
        notify('Please enter the WhatsApp phone number used for this order to view it.', 'warning');
      } else if (remoteResult.status === 'offline') {
        setCurrentOrder(undefined);
        notify('Offline: Could not connect right now. Please check your internet and try again.', 'warning');
      } else {
        setPrivacyBlockedOrderNum('');
        setCurrentOrder(undefined);
        notify(`No order matched "${cleaned}" for that WhatsApp phone number. Please check both fields.`, 'warning');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickOrderPick = (ordNum: string) => {
    setSearchInput(ordNum);
    setIsLoading(true);
    setTimeout(() => {
      const found = getOrderById(ordNum);
      if (found && canClientAccessOrder(found, lookupPhone)) {
        setPrivacyBlockedOrderNum('');
        setCurrentOrder(found);
        setActiveOrderSearch(ordNum);
        setReviewAuthor(found.customerName);
        setReviewSubmitted(Boolean(found.reviewSubmitted));
        const phoneForRefresh = currentClient?.phone || lookupPhone || found.customerPhone;
        if (normalizePhone(phoneForRefresh).length >= 7) {
          void lookupPrivateOrderFromFirebase(found.orderNumber, phoneForRefresh);
        }
      }
      setIsLoading(false);
    }, 200);
  };

  const handleCopyAccount = () => {
    const accountText = `Bank: ${bakerySettings.bankName}\nAccount Number: ${bakerySettings.accountNumber}\nAccount Name: ${bakerySettings.accountName}`;
    navigator.clipboard.writeText(accountText);
    setCopiedBank(true);
    notify('Account details copied!', 'success');
    setTimeout(() => setCopiedBank(false), 2500);
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !currentOrder) return;
    sendOrderMessage(currentOrder.id, chatInput, 'client', currentOrder.customerName);
    setChatInput('');
  };

  const handleConfirmAgreement = () => {
    if (!currentOrder) return;
    clientAgreeSpecification(currentOrder.id, selectedPlan);
    setShowAgreementModal(false);
    try {
      confetti({ particleCount: 80, spread: 60 });
    } catch {}
  };

  const handleSubmitCounterPrice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrder) return;
    clientProposePrice(currentOrder.id, counterPrice, counterNote);
    setShowNegotiateModal(false);
    setCounterNote('');
  };

  const handleUploadProof = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && currentOrder) {
      const reader = new FileReader();
      reader.onload = async () => {
        const compressed = await compressImageDataUrl(reader.result as string);
        uploadPaymentProof(currentOrder.id, compressed);
        notify('Payment receipt uploaded! Chef Mima will confirm shortly.', 'success');
        try {
          confetti({ particleCount: 70, spread: 50 });
        } catch {}
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewComment.trim() || !currentOrder) return;

    addReview({
      clientName: reviewAuthor || currentOrder.customerName || 'Celebrant',
      author: reviewAuthor || currentOrder.customerName || 'Celebrant',
      stars: reviewRating,
      rating: reviewRating,
      flavorOrCake: reviewOccasion || (currentOrder.orderCategory === 'baked_goods' ? 'Bakehouse Treats' : 'Custom Cake'),
      title: reviewOccasion || 'Mima Celebration Experience',
      comment: reviewComment,
      quote: reviewComment,
      location: currentOrder.deliveryAddress ? bakerySettings.location : 'Studio Pickup',
      orderNumber: currentOrder.orderNumber
    });

    setReviewSubmitted(true);
    try {
      confetti({ particleCount: 90, spread: 70 });
    } catch {}
  };

  const handleClientLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginName.trim() || !loginPhone.trim()) {
      notify('Please enter your Full Name and WhatsApp phone number to view your orders.', 'warning');
      return;
    }
    const cleanPhone = loginPhone.trim();
    loginClient({
      name: loginName,
      phone: cleanPhone,
      email: loginEmail.trim() || undefined
    });
    setLoginName('');
    setLoginPhone('');
    await fetchClientOrdersByPhoneFromFirebase(cleanPhone);
  };

  const handleQuickReorder = (ord: Order) => {
    const result = reorderFromOrder(ord.id);
    if (result.success) {
      setCurrentTab('cart');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (result.hasCustomCake && ord.items.every((i) => i.type === 'custom_cake')) {
      notify(result.message, 'info');
      setCurrentTab('cake-studio');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Strictly scoped to logged-in client's phone or session order IDs (client privacy enforced), sorted most recent first
  const myClientOrders = (
    currentClient
      ? orders.filter((o) => doesOrderBelongToClient(o, currentClient.phone, clientOrderIds))
      : orders.filter((o) => clientOrderIds.includes(o.orderNumber))
  )
    .slice()
    .sort((a, b) =>
      (b.createdAt || b.scheduledDate || '').localeCompare(a.createdAt || a.scheduledDate || '')
    );

  const upcomingClientOrders = myClientOrders.filter((o) => {
    if (o.status === 'completed') return false;
    const hrs = getHoursUntilOrder(o);
    return hrs !== null && hrs > 0;
  });

  const clientReminderLogs = reminderLogs.filter((log) =>
    myClientOrders.some((o) => o.orderNumber === log.orderNumber || o.id === log.orderId) ||
    currentOrder?.orderNumber === log.orderNumber
  );

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-8">
        <OrderTrackSkeleton />
      </div>
    );
  }

  const currentBreakdown = currentOrder ? getOrderPaymentBreakdown(currentOrder) : null;
  const isBakedGoodsOrder = currentBreakdown?.category === 'baked_goods';
  const isCustomOrJoint =
    currentBreakdown?.category === 'custom_cake' || currentBreakdown?.category === 'joint';
  const isSpecIssued =
    !isCustomOrJoint ||
    Boolean(currentOrder?.specificationGenerated && currentOrder?.specification);
  const bakerMessagesCount = currentOrder
    ? currentOrder.messages.filter((m) => m.sender === 'baker').length
    : 0;
  const unreadBakerMessages = currentOrder
    ? Math.max(0, bakerMessagesCount - (seenBakerMsgCounts[currentOrder.id] ?? 0))
    : 0;
  const jointBakedGoodsSubtotal = currentBreakdown?.bakedGoodsSubtotal ?? 0;
  const stepperSteps = isBakedGoodsOrder ? BAKED_GOODS_STEPS : CUSTOM_CAKE_STEPS;
  const activeStepIndex = currentOrder
    ? (() => {
        if (isBakedGoodsOrder && currentOrder.status === 'payment_confirmed') {
          return 1; // Maps to Confirmed / Proof of payment received step cleanly
        }
        return stepperSteps.findIndex((s) => s.key === currentOrder.status);
      })()
    : -1;

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-8 space-y-6">
      {/* Search Header */}
      <div className="space-y-1.5">
        <span className="text-[11px] uppercase tracking-wider font-mono text-[#4D0E13] font-semibold block">
          Client Order Portal
        </span>
        <h1 className="text-3xl sm:text-4xl font-serif text-[#2D161A] font-bold">
          Track Your Order
        </h1>
        <p className="text-xs sm:text-sm text-[#735659]">
          Enter your Order ID and WhatsApp phone number below to check your order status privately.
        </p>
      </div>

      {/* 24-HOUR AUTOMATED PICKUP & DELIVERY PUSH REMINDERS CARD */}
      <div className="rounded-2xl border border-[#C8A49F] bg-[#F6EFEA]/80 p-4 sm:p-5 space-y-3 text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#4D0E13] text-white flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4 text-[#C8A49F]" />
            </div>
            <div>
              <strong className="text-sm font-serif text-[#2D161A] block">
                Automated 24-Hour Pickup &amp; Delivery Reminders
              </strong>
              <p className="text-[11px] text-[#52393B] mt-0.5 leading-relaxed">
                Receive automatic home-screen push alerts 24 hours before your scheduled bakehouse pickup or courier dispatch window — even outside the app once installed to your phone.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <PWAInstallButton />
            {notificationPermission !== 'granted' && notificationPermission !== 'unsupported' && (
              <button
                type="button"
                onClick={requestPushPermission}
                className="rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-3.5 py-2 text-[11px] font-bold transition shadow-xs"
              >
                Enable Push Alerts
              </button>
            )}
            <button
              type="button"
              onClick={() => setPushRemindersEnabled(!pushRemindersEnabled)}
              className={`rounded-xl px-3 py-2 text-[11px] font-bold border transition ${
                pushRemindersEnabled
                  ? 'bg-white border-[#4D0E13] text-[#4D0E13]'
                  : 'bg-gray-100 border-gray-300 text-gray-600'
              }`}
            >
              {pushRemindersEnabled ? '✓ 24h Reminders On' : 'Reminders Paused'}
            </button>
            <button
              type="button"
              onClick={() => triggerTest24hReminder(currentOrder?.id)}
              className="rounded-xl border border-[#D8C4AC] bg-white hover:bg-[#EEE4DA] text-[#34080C] px-3 py-2 text-[11px] font-semibold transition"
            >
              Send Test 24h Reminder
            </button>
          </div>
        </div>

        {upcomingClientOrders.length > 0 && (
          <div className="pt-2 border-t border-[#C8A49F] flex flex-wrap gap-2">
            {upcomingClientOrders.slice(0, 3).map((ord) => {
              const hrs = getHoursUntilOrder(ord) ?? 0;
              const hoursUntilTrigger = Math.max(0, hrs - 24);
              return (
                <div
                  key={ord.id}
                  className="rounded-xl bg-white border border-[#D8C4AC] px-3 py-2 flex items-center gap-2 text-[11px]"
                >
                  <Clock className="w-3.5 h-3.5 text-[#4D0E13] shrink-0" />
                  <span className="font-mono font-bold text-[#2D161A]">{ord.orderNumber}</span>
                  <span className="text-[#735659]">
                    · {hrs <= 24 ? '24h alert active now' : `Alert in ~${Math.round(hoursUntilTrigger)}h`}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {clientReminderLogs.length > 0 && (
          <div className="pt-2 border-t border-[#C8A49F] space-y-1.5">
            <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-[#4D0E13] block">
              Recent Automated Reminder Dispatches
            </span>
            {clientReminderLogs.slice(0, 2).map((log) => (
              <div
                key={log.id}
                className="rounded-xl bg-white border border-[#D8C4AC] px-3 py-2 flex items-start justify-between gap-2 text-[11px]"
              >
                <span className="text-[#2D161A]">{log.message}</span>
                <span className="font-mono text-[10px] text-[#735659] shrink-0">
                  {new Date(log.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Search Bar with Privacy Phone Verification */}
      <form onSubmit={handleSearch} className="space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#9D8580] absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Enter your Order ID (e.g. ORD-... or MIMA-...)"
              className="w-full rounded-xl border border-[#D8C4AC] bg-white pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#2D161A] font-mono uppercase focus:border-[#4D0E13] focus:outline-none"
            />
          </div>
          {!currentClient && (
            <input
              type="tel"
              value={lookupPhone}
              onChange={(e) => setLookupPhone(e.target.value)}
              placeholder="Your WhatsApp Phone (for private lookup)"
              className="sm:w-64 rounded-xl border border-[#D8C4AC] bg-white px-3.5 py-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
            />
          )}
          <button
            type="submit"
            className="rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-6 py-2.5 text-xs sm:text-sm font-semibold transition shadow-xs shrink-0"
          >
            Find Order
          </button>
        </div>

        {privacyBlockedOrderNum && (
          <div className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 text-xs text-amber-950 flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <strong>Private Client Protection:</strong> Order <strong>{privacyBlockedOrderNum}</strong> is hidden until verified with the order owner&apos;s WhatsApp phone number.
            </span>
          </div>
        )}
      </form>

      {/* User's Own Placed Orders (Strict Privacy: only orders placed by this client session) */}
      {clientOrderIds && clientOrderIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#735659]">
          <span>Your session orders:</span>
          {clientOrderIds.map((ordNum) => (
            <button
              key={ordNum}
              type="button"
              onClick={() => handleQuickOrderPick(ordNum)}
              className={`font-mono text-[11px] px-2.5 py-1 rounded-lg border transition ${
                currentOrder?.orderNumber === ordNum
                  ? 'bg-[#4D0E13] text-white border-[#4D0E13] font-bold'
                  : 'bg-white border-[#D8C4AC] text-[#52393B] hover:bg-[#F6EFEA]'
              }`}
            >
              {ordNum}
            </button>
          ))}
        </div>
      )}

      {/* Privacy-First Empty State when no order is searched yet */}
      {!currentOrder && (
        <div className="rounded-3xl border border-[#D8C4AC] bg-white p-10 text-center space-y-4 shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-[#F6EFEA] border border-[#C8A49F] text-[#4D0E13] mx-auto flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-xl font-serif font-bold text-[#2D161A]">
              Private Order Lookup
            </h2>
            <p className="text-xs sm:text-sm text-[#735659] leading-relaxed">
              Enter your Order ID and WhatsApp phone number above to check live progress, review specifications, upload payment proof, or message Chef Mima.
            </p>
          </div>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => setCurrentTab('menu')}
              className="rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-5 py-2.5 text-xs font-semibold transition"
            >
              Order Baked Treats
            </button>
            <button
              onClick={() => setCurrentTab('cake-studio')}
              className="rounded-xl border border-[#4D0E13] bg-white hover:bg-[#F6EFEA] text-[#4D0E13] px-5 py-2.5 text-xs font-semibold transition"
            >
              Design a Custom Cake
            </button>
          </div>
        </div>
      )}

      {currentOrder && (
        <div className="space-y-6">
          {/* Private Session Strip */}
          <div className="rounded-xl bg-[#F6EFEA] border border-[#C8A49F] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleClearOrderView}
                className="inline-flex items-center gap-1 rounded-lg border border-[#D8C4AC] bg-white hover:bg-[#EEE4DA] text-[#34080C] px-3 py-1.5 text-[11px] font-bold transition"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#4D0E13]" />
                Go Back
              </button>
              <span className="flex items-center gap-1.5 text-[#34080C] font-medium">
                <Lock className="w-3.5 h-3.5 text-[#4D0E13]" />
                Private View: Showing only <strong>{currentOrder.orderNumber}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              {(isBakedGoodsOrder
                ? Boolean(currentOrder.invoiceGenerated) ||
                  ['payment_confirmed', 'in_production', 'completed'].includes(currentOrder.status)
                : isSpecIssued || currentOrder.invoiceGenerated) && (
                <button
                  type="button"
                  onClick={() => setShowReceiptModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-3 py-1.5 text-[11px] font-semibold transition"
                >
                  <Printer className="w-3.5 h-3.5 text-[#C8A49F]" />
                  Printable Receipt
                </button>
              )}
            </div>
          </div>

          {/* Main Order Card with Conditional Stepper */}
          <div className="rounded-2xl border border-[#D8C4AC] bg-white p-6 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-2xl sm:text-3xl font-serif text-[#2D161A] font-bold">
                  {currentOrder.orderNumber}
                </h2>
                <p className="text-xs text-[#735659] mt-0.5 capitalize">
                  {currentOrder.orderCategory === 'joint'
                    ? 'Joint Cake + Baked Goods Order'
                    : currentOrder.orderCategory === 'custom_cake'
                    ? 'Bespoke Custom Cake'
                    : 'Bakehouse Treats Pre-order'}{' '}
                  · {currentOrder.fulfillmentMethod} on {currentOrder.scheduledDate}
                  {' · '}
                  {currentOrder.timeRequestStatus === 'accepted'
                    ? `Confirmed Time: ${
                        currentOrder.confirmedTimeLabel ||
                        formatOrderRequestedTimeLabel(currentOrder)
                      }`
                    : `Requested Time: ${
                        currentOrder.originalRequestedTimeLabel ||
                        formatOrderRequestedTimeLabel({
                          deliveryWindow:
                            currentOrder.originalDeliveryWindow || currentOrder.deliveryWindow,
                          customTime:
                            currentOrder.originalCustomTime !== undefined
                              ? currentOrder.originalCustomTime
                              : currentOrder.customTime
                        })
                      } (${
                        currentOrder.timeRequestStatus === 'proposed'
                          ? 'Alternative Proposed'
                          : currentOrder.timeRequestStatus === 'declined'
                          ? 'Declined'
                          : currentOrder.timeRequestStatus === 'client_declined'
                          ? 'Unconfirmed'
                          : 'Pending Confirmation'
                      })`}
                </p>
              </div>
              <span className="px-3.5 py-1 rounded-full text-xs bg-[#F6EFEA] border border-[#C8A49F] text-[#4D0E13] font-bold capitalize">
                {currentOrder.status === 'negotiation'
                  ? 'Negotiation / Specs sent'
                  : currentOrder.status.replace(/_/g, ' ')}
              </span>
            </div>

            {/* Pickup Address & Verification Code Box when fulfillment is pickup */}
            {currentOrder.fulfillmentMethod === 'pickup' && (
              <div className="p-3.5 rounded-xl bg-[#F6EFEA] border border-[#C8A49F] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <KeyRound className="w-4 h-4 text-[#4D0E13] shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <strong className="text-[#2D161A] block">
                      Bakery Studio Pickup &amp; Verification Code
                    </strong>
                    <span className="text-[11px] text-[#52393B] block">
                      Studio Address: <strong>{bakerySettings.location}</strong>
                    </span>
                    <span className="text-[11px] text-[#735659] block">
                      {currentOrder.pickupCodeUsed
                        ? 'Handover complete — this code has been verified by Chef Mima’s studio.'
                        : isBakedGoodsOrder &&
                          !currentOrder.invoiceGenerated &&
                          !['payment_confirmed', 'in_production', 'completed'].includes(currentOrder.status)
                        ? 'Your verification code activates automatically as soon as Chef Mima confirms your payment screenshot.'
                        : 'Present this code when collecting your order from Chef Mima’s studio.'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {currentOrder.pickupCodeUsed ? (
                    <span className="font-mono text-xs font-bold bg-emerald-700 text-white px-3 py-1.5 rounded-lg tracking-wider">
                      COLLECTED / VERIFIED ✓
                    </span>
                  ) : isBakedGoodsOrder &&
                    !currentOrder.invoiceGenerated &&
                    !['payment_confirmed', 'in_production', 'completed'].includes(currentOrder.status) ? (
                    <span className="font-mono text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 px-3 py-1 rounded-lg">
                      Awaiting Payment Check
                    </span>
                  ) : (
                    <span className="font-mono text-sm font-bold bg-[#4D0E13] text-white px-3 py-1 rounded-lg tracking-wider">
                      {currentOrder.pickupCode || `PICKUP-${currentOrder.orderNumber.slice(-4)}`}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Express 24h Rush Tag */}
            {currentOrder.isExpress24h && (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#F6EFEA] border border-[#C8A49F] text-[#4D0E13] text-xs">
                <AlertTriangle className="w-4 h-4 text-[#4D0E13] shrink-0" />
                <span>
                  <strong>Express 24h Priority Order:</strong> Scheduled for priority bakehouse handling.
                </span>
              </div>
            )}

            {/* Conditional Vertical Stepper (5 Steps Baked Goods vs 8 Steps Custom Cake / Joint) */}
            <div className="space-y-2.5 pt-2">
              {stepperSteps.map((step, idx) => {
                const isCurrent = idx === activeStepIndex;
                const isCompleted = activeStepIndex > -1 && idx <= activeStepIndex;
                return (
                  <div key={step.key} className="flex items-center gap-3 text-xs sm:text-sm">
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center border transition shrink-0 ${
                        isCurrent
                          ? 'border-[#4D0E13] bg-[#4D0E13] text-white ring-2 ring-[#C8A49F]'
                          : isCompleted
                          ? 'border-[#4D0E13] bg-[#C8A49F] text-[#34080C]'
                          : 'border-[#D8C4AC] bg-white'
                      }`}
                    >
                      {isCompleted ? (
                        <Check className="w-3 h-3 stroke-[3]" />
                      ) : null}
                    </div>
                    <span
                      className={
                        isCurrent
                          ? 'font-bold text-[#4D0E13]'
                          : isCompleted
                          ? 'font-medium text-[#2D161A]'
                          : 'text-[#9D8580]'
                      }
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Customer Delivery / Collection Time Status & Response Card */}
          {(() => {
            const origTimeLabel =
              currentOrder.originalRequestedTimeLabel ||
              formatOrderRequestedTimeLabel({
                deliveryWindow:
                  currentOrder.originalDeliveryWindow || currentOrder.deliveryWindow,
                customTime:
                  currentOrder.originalCustomTime !== undefined
                    ? currentOrder.originalCustomTime
                    : currentOrder.customTime
              });
            const tStatus = currentOrder.timeRequestStatus || 'pending';

            return (
              <div className="rounded-2xl border border-[#D8C4AC] bg-[#FBF7F2] p-5 space-y-3 text-xs shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#4D0E13] shrink-0" />
                    <h3 className="font-serif text-base font-bold text-[#2D161A]">
                      {currentOrder.fulfillmentMethod === 'pickup' ? 'Collection' : 'Delivery'} Time Status
                    </h3>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full border text-[11px] font-bold ${
                      tStatus === 'accepted'
                        ? 'bg-emerald-100 border-emerald-300 text-emerald-900'
                        : tStatus === 'proposed'
                        ? 'bg-blue-100 border-blue-300 text-blue-900'
                        : tStatus === 'declined' || tStatus === 'client_declined'
                        ? 'bg-red-100 border-red-300 text-red-900'
                        : 'bg-amber-100 border-amber-300 text-amber-900'
                    }`}
                  >
                    {tStatus === 'accepted'
                      ? 'Time Confirmed ✓'
                      : tStatus === 'proposed'
                      ? 'Alternative Time Proposed'
                      : tStatus === 'declined'
                      ? 'Requested Time Declined'
                      : tStatus === 'client_declined'
                      ? 'Alternative Declined · Unconfirmed'
                      : 'Pending Chef Mima Confirmation'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-white border border-[#D8C4AC] p-3">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#735659] block">
                      Your Original Requested Time
                    </span>
                    <strong className="text-xs text-[#2D161A] block mt-0.5">{origTimeLabel}</strong>
                  </div>
                  {tStatus === 'accepted' && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-300 p-3">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-800 block">
                        Confirmed Fulfilment Time
                      </span>
                      <strong className="text-xs text-emerald-950 block mt-0.5">
                        {currentOrder.confirmedTimeLabel || origTimeLabel}
                      </strong>
                    </div>
                  )}
                </div>

                {tStatus === 'proposed' && currentOrder.proposedTimeLabel && (
                  <div className="rounded-xl border-2 border-[#4D0E13] bg-white p-4 space-y-3">
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#4D0E13] block">
                        Proposed Alternative Time: {currentOrder.proposedTimeLabel}
                      </span>
                      <p className="text-xs text-[#2D161A] whitespace-pre-line leading-relaxed">
                        {buildOwnerProposedTimeMessage(currentOrder.proposedTimeLabel)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => respondToProposedTime(currentOrder.id, 'accept')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-xs font-bold transition shadow-xs"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Accept Proposed Time ({currentOrder.proposedTimeLabel})
                      </button>
                      <button
                        type="button"
                        onClick={() => respondToProposedTime(currentOrder.id, 'decline')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 text-red-900 px-4 py-2 text-xs font-bold transition"
                      >
                        <X className="w-3.5 h-3.5" />
                        Decline Proposed Time
                      </button>
                    </div>
                  </div>
                )}

                {tStatus === 'accepted' &&
                  currentOrder.timeDecisionHistory?.some(
                    (h) => h.action === 'client_accepted_proposal'
                  ) && (
                    <div className="rounded-xl border border-emerald-200 bg-white p-3.5 text-xs text-[#2D161A] whitespace-pre-line">
                      {buildClientAcceptedProposedTimeMessage(
                        currentOrder.confirmedTimeLabel || currentOrder.proposedTimeLabel || origTimeLabel
                      )}
                    </div>
                  )}

                {tStatus === 'declined' && (
                  <div className="rounded-xl border border-red-200 bg-white p-3.5 text-xs text-[#2D161A] whitespace-pre-line">
                    {buildOwnerDeclinedTimeMessage()}
                  </div>
                )}

                {tStatus === 'client_declined' && (
                  <div className="rounded-xl border border-amber-200 bg-white p-3.5 text-xs text-[#2D161A] whitespace-pre-line">
                    {buildClientDeclinedProposedTimeMessage()}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Bakers' Thread Alert Notification when Chef Mima drops a message */}
          {unreadBakerMessages > 0 && (
            <div className="rounded-2xl bg-[#34080C] text-white border border-[#C8A49F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-sm">
              <div className="flex items-start gap-2.5">
                <Bell className="w-4 h-4 text-[#C8A49F] shrink-0 mt-0.5" />
                <div>
                  <strong className="font-serif text-sm text-[#EEE4DA] block">
                    {unreadBakerMessages} New Message{unreadBakerMessages > 1 ? 's' : ''} from Chef Mima in Bakers&apos; Thread
                  </strong>
                  <span className="text-[11px] text-[#EEE4DA]/80">
                    Chef Mima dropped an update regarding your order specifications, confirmation, or dispatch details.
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  markBakerThreadRead(currentOrder.id, bakerMessagesCount);
                  document.getElementById('bakers-thread-section')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="rounded-xl bg-[#C8A49F] hover:bg-white text-[#34080C] px-3.5 py-2 text-[11px] font-bold transition shrink-0"
              >
                Read Message
              </button>
            </div>
          )}

          {/* Preferred Update & Dispatch/Pickup Contact Channel Selector (BOTH Delivery and Pickup) */}
          <div className="rounded-2xl border border-[#D8C4AC] bg-white p-5 space-y-3 shadow-xs">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#4D0E13]" />
              <h3 className="font-serif text-lg font-bold text-[#2D161A]">
                {currentOrder.fulfillmentMethod === 'pickup'
                  ? 'Pickup Contact & Exact Location Channel'
                  : 'Dispatch Courier & Spec Update Channel'}
              </h3>
            </div>
            <p className="text-xs text-[#735659]">
              {currentOrder.fulfillmentMethod === 'pickup'
                ? 'Choose where Chef Mima should send your dispatch/contact number and exact pickup location details:'
                : "Choose where Chef Mima should send your specifications (if custom cake) and your dispatch rider's direct phone number:"}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              {[
                { id: 'thread', label: 'Bakers’ Thread', sub: 'Notified when baker drops a message' },
                { id: 'whatsapp', label: 'WhatsApp', sub: 'Direct WhatsApp message' },
                {
                  id: 'social',
                  label: currentOrder.customerSocialPlatform
                    ? `Social (${currentOrder.customerSocialPlatform})`
                    : 'Social Media App',
                  sub: currentOrder.customerSocial || 'Direct social message'
                }
              ].map((opt) => {
                const active = (currentOrder.dispatchChannelPreference || 'thread') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDispatchChannelPreference(currentOrder.id, opt.id as any)}
                    className={`px-3 py-2.5 rounded-xl border text-left transition flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-[#4D0E13] text-white border-[#4D0E13] shadow-xs'
                        : 'bg-[#EEE4DA] border-[#D8C4AC] text-[#52393B] hover:bg-[#F6EFEA]'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="font-semibold block truncate">{opt.label}</span>
                      <span className={`text-[10px] block truncate ${active ? 'text-[#EEE4DA]/85' : 'text-[#735659]'}`}>
                        {opt.sub}
                      </span>
                    </div>
                    {active && <Check className="w-3.5 h-3.5 text-[#C8A49F] shrink-0" />}
                  </button>
                );
              })}
            </div>

            {currentOrder.fulfillmentMethod === 'delivery' ? (
              currentOrder.dispatchRiderPhone ? (
                <div className="mt-2 p-3 rounded-xl bg-[#F6EFEA] border border-[#C8A49F] space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-[#4D0E13]" />
                      <span>
                        <strong>Assigned Dispatch Rider:</strong>{' '}
                        <span className="font-mono font-bold text-[#2D161A]">{currentOrder.dispatchRiderPhone}</span>
                      </span>
                    </div>
                    <a
                      href={`tel:${currentOrder.dispatchRiderPhone}`}
                      className="px-3 py-1 rounded-lg bg-[#4D0E13] text-white font-semibold hover:bg-[#3D0A0F]"
                    >
                      Call Rider
                    </a>
                  </div>
                  <p className="text-[11px] text-[#52393B] italic">
                    {currentOrder.courierFeeNote ||
                      'Dispatch courier fee is arranged directly with the rider and is completely independent of Mima’s Pantry & Bake Studio.'}
                  </p>
                </div>
              ) : (
                <p className="text-[11px] text-[#9D8580] italic">
                  Chef Mima will send your dispatch rider&apos;s phone number on the day of delivery via your selected channel.
                </p>
              )
            ) : (
              <p className="text-[11px] text-[#735659] italic">
                On your pickup day, Chef Mima will send your contact number and exact studio pickup location details via your selected channel.
              </p>
            )}
          </div>

          {/* Messages with the Baker Card */}
          <div id="bakers-thread-section" className="rounded-2xl border border-[#D8C4AC] bg-white p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif text-2xl text-[#2D161A] font-bold">
                Messages with the Baker
              </h3>
              {unreadBakerMessages > 0 && (
                <button
                  type="button"
                  onClick={() => markBakerThreadRead(currentOrder.id, bakerMessagesCount)}
                  className="rounded-lg bg-[#4D0E13] text-white px-2.5 py-1 text-[10px] font-bold"
                >
                  Mark {unreadBakerMessages} Read ✓
                </button>
              )}
            </div>

            {currentOrder.messages.length === 0 ? (
              <p className="text-xs sm:text-sm text-[#735659]">
                No messages yet. Chef Mima will reply here with your specification and dispatch rider details.
              </p>
            ) : (
              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {currentOrder.messages.map((m) => {
                  const isClient = m.sender === 'client';
                  return (
                    <div
                      key={m.id}
                      className={`p-3.5 rounded-xl text-xs max-w-[85%] ${
                        isClient
                          ? 'bg-[#EEE4DA] border border-[#D8C4AC] text-[#2D161A] ml-auto'
                          : 'bg-[#4D0E13] text-white mr-auto'
                      }`}
                    >
                      <span className="font-bold text-[10px] block opacity-85 mb-0.5">
                        {m.senderName}
                      </span>
                      <p className="whitespace-pre-wrap">{m.text}</p>
                    </div>
                  );
                })}
              </div>
            )}

            <form onSubmit={handleSendMessage} className="flex gap-2 pt-1">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Write a message to Chef Mima..."
                className="flex-1 rounded-xl border border-[#D8C4AC] bg-[#EEE4DA]/50 px-3.5 py-2.5 text-xs sm:text-sm text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-6 py-2.5 text-xs sm:text-sm font-semibold transition"
              >
                Send
              </button>
            </form>
          </div>

          {/* Ordered Items Description Box */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#4D0E13]">
              {isSpecIssued ? 'Order Details & Specifications' : 'Your Submitted Order Selections'}
            </h3>
            <div className="rounded-2xl border border-[#D8C4AC] p-5 bg-white space-y-4 text-xs shadow-xs">
              {currentOrder.items.map((item) => {
                if (item.type === 'custom_cake') {
                  return (
                    <SubmittedCakeOrderCard
                      key={item.id}
                      item={item}
                      order={currentOrder}
                      bakeryLocation={bakerySettings.location}
                      cakeFillings={cakeFillings}
                      decorations={decorations}
                      acrylicBoxPrices={acrylicBoxPrices}
                      isSpecIssued={isSpecIssued}
                    />
                  );
                }
                const itemPhotos = extractItemInspoPhotos(item);
                return (
                  <div key={item.id} className="border-b border-[#D8C4AC] pb-3 last:border-b-0 last:pb-0">
                    <div className="flex items-center justify-between">
                      <strong className="font-serif text-sm text-[#2D161A]">
                        {item.quantity} × {item.name}
                      </strong>
                      <span className="font-mono text-[#4D0E13] font-bold tabular-nums">
                        {item.unitPrice > 0
                          ? `₦${(item.unitPrice * item.quantity).toLocaleString()}`
                          : 'Quoted by Chef'}
                      </span>
                    </div>
                    <p className="text-[#52393B] leading-relaxed mt-1 whitespace-pre-line">{item.details}</p>
                    {itemPhotos.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {itemPhotos.map((src, pIdx) => (
                          <img
                            key={pIdx}
                            src={src}
                            alt={`Reference photo ${pIdx + 1}`}
                            className="w-14 h-14 rounded-xl object-cover border border-[#C8A49F]"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {isSpecIssued ? (
                <div className="pt-2 border-t border-[#D8C4AC] space-y-1 text-xs">
                  <div className="flex justify-between text-[#735659]">
                    <span>Subtotal:</span>
                    <span className="font-mono tabular-nums">₦{currentOrder.subtotal.toLocaleString()}</span>
                  </div>
                  {currentOrder.rushFee && currentOrder.rushFee > 0 ? (
                    <div className="flex justify-between text-[#4D0E13] font-medium">
                      <span>Express 24h Rush Surcharge:</span>
                      <span className="font-mono tabular-nums">₦{currentOrder.rushFee.toLocaleString()}</span>
                    </div>
                  ) : null}
                  {currentOrder.deliveryFee > 0 ? (
                    <div className="flex justify-between text-[#735659]">
                      <span>Delivery Logistics:</span>
                      <span className="font-mono tabular-nums">₦{currentOrder.deliveryFee.toLocaleString()}</span>
                    </div>
                  ) : (
                    currentOrder.fulfillmentMethod === 'delivery' && (
                      <div className="flex justify-between gap-3 text-[#735659]">
                        <span>Delivery Logistics:</span>
                        <span className="font-mono text-right">
                          ₦0 <span className="font-sans italic">(Courier service charge depends on you)</span>
                        </span>
                      </div>
                    )
                  )}
                  <div className="flex justify-between text-base font-serif font-bold text-[#2D161A] pt-1">
                    <span>Total Cost:</span>
                    <span className="font-mono text-[#4D0E13] tabular-nums">₦{currentOrder.total.toLocaleString()}</span>
                  </div>
                </div>
              ) : (
                <div className="pt-2 border-t border-[#D8C4AC] flex items-center justify-between text-xs text-[#735659]">
                  <span>Specification &amp; Official Quote:</span>
                  <span className="font-mono font-semibold text-[#4D0E13]">
                    Pending Chef Mima Review
                  </span>
                </div>
              )}
            </div>
          </div>

          {!isSpecIssued && (
            <div className="rounded-2xl bg-[#F6EFEA]/70 border border-[#C8A49F] p-5 flex items-start gap-3 text-xs text-[#34080C]">
              <Clock className="w-5 h-5 text-[#4D0E13] shrink-0 mt-0.5" />
              <div>
                <strong className="font-serif text-sm text-[#2D161A] block">
                  Official Specification Sheet Not Yet Issued
                </strong>
                <p className="text-[#52393B] mt-1 leading-relaxed">
                  Chef Mima is reviewing your design wishes and ingredients. Your itemized specification sheet, payment plan breakdown, and printable receipt will appear right here as soon as they are issued.
                </p>
              </div>
            </div>
          )}

          {/* SPECIFICATION ACTIONS: Agreed to price / Negotiate (Hidden until Chef Mima issues spec) */}
          {isSpecIssued && currentOrder.specification && (
            <div className="rounded-2xl bg-white border border-[#C8A49F] p-5 space-y-4 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-serif text-lg font-bold text-[#2D161A]">
                    Chef&apos;s Specification Sheet
                  </h3>
                  <p className="text-xs text-[#735659]">
                    Review the official itemized breakdown. Agree to proceed or propose a counter-figure.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      generateOrderPdf(currentOrder, 'specification', bakerySettings, 'auto', {
                        menuItems,
                        cakeFillings,
                        decorations
                      })
                    }
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D8C4AC] bg-[#EEE4DA] text-xs font-semibold text-[#34080C] hover:bg-[#F6EFEA]"
                  >
                    <Download className="w-3.5 h-3.5 text-[#4D0E13]" />
                    Download PDF
                  </button>
                  <span className="font-mono text-base font-bold text-[#4D0E13] tabular-nums">
                    ₦{currentOrder.specification.totalAmount.toLocaleString()}
                  </span>
                </div>
              </div>

              {(() => {
                const structuredSpec = buildStructuredInvoiceData({
                  order: currentOrder,
                  specification: currentOrder.specification,
                  docType: 'specification',
                  stage: 'full',
                  bakerySettings,
                  menuItems,
                  cakeFillings,
                  decorations
                });
                if (structuredSpec.customCakeSections.length > 0) {
                  return (
                    <div className="space-y-5 text-xs">
                      {structuredSpec.customCakeSections.map((cakeSec) => (
                        <div key={cakeSec.id} className="space-y-4">
                          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[#D8C4AC]">
                            <div>
                              <span className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#735659]">
                                Official Specification Proposal
                              </span>
                              <h4 className="font-serif text-base font-bold text-[#2D161A]">
                                {cakeSec.cakeName}
                              </h4>
                            </div>
                            <span className="font-mono text-[11px] font-semibold text-[#4D0E13]">
                              {cakeSec.orderQuantityLabel} · Ref: {currentOrder.orderNumber}
                            </span>
                          </div>

                          {/* 01 — CAKE DETAILS */}
                          {cakeSec.detailsRows.length > 0 && (
                            <div className="space-y-1.5">
                              <h5 className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
                                01 — CAKE DETAILS
                              </h5>
                              <div className="bg-[#FBF7F2] border border-[#D8C4AC] rounded-xl divide-y divide-[#E6D9CD]">
                                {cakeSec.detailsRows
                                  .filter((r) => !/^tier\s+\d+/i.test(r.spec))
                                  .map((row, idx) => (
                                    <div key={idx} className="grid grid-cols-12 px-3.5 py-2 gap-2">
                                      <span className="col-span-4 text-[#735659] font-medium">
                                        {row.spec}
                                      </span>
                                      <span className="col-span-8 text-[#2D161A] font-semibold">
                                        {row.selection}
                                      </span>
                                    </div>
                                  ))}
                              </div>
                            </div>
                          )}

                          {/* 02 — DYNAMIC CAKE CONFIGURATION */}
                          {cakeSec.tierConfigs.length > 0 && (
                            <div className="space-y-2">
                              <h5 className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
                                {cakeSec.configSectionTitle}
                              </h5>
                              <div className="grid grid-cols-1 gap-2.5">
                                {cakeSec.tierConfigs.map((tier, tIdx) => (
                                  <div
                                    key={tIdx}
                                    className="bg-[#FBF7F2] border border-[#D8C4AC] rounded-xl p-3.5 space-y-2"
                                  >
                                    <div className="flex items-center justify-between border-b border-[#EEE4DA] pb-1.5">
                                      <span className="font-serif font-bold text-[#4D0E13]">
                                        {tier.title}
                                      </span>
                                      {tier.notation && (
                                        <span className="font-mono text-[11px] text-[#735659]">
                                          {tier.notation}
                                        </span>
                                      )}
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                      <div>
                                        <span className="text-[#735659] block text-[11px]">Shape &amp; Size</span>
                                        <span className="font-semibold text-[#2D161A]">
                                          {tier.shape} · {tier.dimensions}
                                        </span>
                                      </div>
                                      {tier.layersLabel && (
                                        <div>
                                          <span className="text-[#735659] block text-[11px]">Layers</span>
                                          <span className="font-semibold text-[#2D161A]">
                                            {tier.layersLabel}
                                          </span>
                                        </div>
                                      )}
                                      <div>
                                        <span className="text-[#735659] block text-[11px]">Flavours</span>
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
                            <div className="space-y-1.5">
                              <h5 className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
                                03 — INTERIOR FILLINGS &amp; COST BREAKDOWN
                              </h5>
                              <div className="bg-[#FBF7F2] border border-[#D8C4AC] rounded-xl divide-y divide-[#E6D9CD] overflow-hidden">
                                {cakeSec.tierFillingsCostGroups.length > 0 ? (
                                  <>
                                    {cakeSec.tierFillingsCostGroups.map((grp, gIdx) => (
                                      <div key={gIdx} className="p-3.5 space-y-1.5">
                                        <p className="font-serif font-bold text-[#4D0E13]">
                                          {grp.groupTitle}
                                        </p>
                                        {grp.rows.map((fRow, rIdx) => (
                                          <div
                                            key={rIdx}
                                            className="flex justify-between gap-3 text-[#2D161A]"
                                          >
                                            <span>{fRow.name}</span>
                                            <span className="font-mono font-semibold tabular-nums shrink-0">
                                              {formatInvoiceNgn(fRow.amount)}
                                            </span>
                                          </div>
                                        ))}
                                        <div className="flex justify-between pt-1.5 border-t border-dashed border-[#D8C4AC] font-semibold text-[#4D0E13]">
                                          <span>Subtotal</span>
                                          <span className="font-mono tabular-nums">
                                            {formatInvoiceNgn(grp.subtotal)}
                                          </span>
                                        </div>
                                      </div>
                                    ))}
                                    <div className="px-3.5 py-2.5 bg-[#EEE4DA] flex justify-between font-bold text-[#34080C]">
                                      <span className="font-mono text-[10px] uppercase tracking-wider">
                                        TOTAL INTERIOR FILLINGS
                                      </span>
                                      <span className="font-mono tabular-nums">
                                        {formatInvoiceNgn(cakeSec.totalFillingsAmount)}
                                      </span>
                                    </div>
                                  </>
                                ) : (
                                  <ul className="p-3.5 space-y-1 text-[#52393B] list-disc pl-7">
                                    {cakeSec.interiorFillings.map((fill, idx) => (
                                      <li key={idx}>{fill}</li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            </div>
                          )}

                          {/* 04 — FROSTING & COLOUR PALETTE */}
                          {cakeSec.frostingAndColors.length > 0 && (
                            <div className="space-y-1.5">
                              <h5 className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
                                04 — FROSTING &amp; COLOUR PALETTE
                              </h5>
                              <div className="bg-[#FBF7F2] border border-[#D8C4AC] rounded-xl p-3.5 space-y-1 text-[#2D161A]">
                                {cakeSec.frostingAndColors.map((line, idx) => (
                                  <p key={idx} className="font-medium">
                                    {line}
                                  </p>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* 05 — SPECIALTY DECORATIONS */}
                          {(cakeSec.finishesAndPackaging.length > 0 ||
                            (cakeSec.costStructure?.decorations.rows.length ?? 0) > 0) && (
                            <div className="space-y-1.5">
                              <h5 className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
                                05 — SPECIALTY DECORATIONS
                              </h5>
                              <div className="bg-[#FBF7F2] border border-[#D8C4AC] rounded-xl divide-y divide-[#E6D9CD] overflow-hidden">
                                {cakeSec.costStructure && cakeSec.costStructure.decorations.rows.length > 0 ? (
                                  <>
                                    {cakeSec.costStructure.decorations.rows.map((dRow, idx) => (
                                      <div
                                        key={idx}
                                        className="px-3.5 py-2 flex justify-between gap-3 text-[#2D161A]"
                                      >
                                        <span>{dRow.name}</span>
                                        <span className="font-mono font-semibold tabular-nums shrink-0">
                                          {dRow.isQuotedPending ? 'Quoted' : formatInvoiceNgn(dRow.amount)}
                                        </span>
                                      </div>
                                    ))}
                                    <div className="px-3.5 py-2 bg-[#EEE4DA] flex justify-between font-bold text-[#4D0E13]">
                                      <span>Specialty Decorations Subtotal</span>
                                      <span className="font-mono tabular-nums">
                                        {formatInvoiceNgn(cakeSec.costStructure.decorations.subtotal)}
                                      </span>
                                    </div>
                                  </>
                                ) : (
                                  <ul className="p-3.5 space-y-1 text-[#2D161A] list-disc pl-7">
                                    {cakeSec.finishesAndPackaging.map((dec, idx) => (
                                      <li key={idx}>{dec}</li>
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
                            <div className="space-y-1.5">
                              <h5 className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
                                06 — LETTERING &amp; DESIGN INSTRUCTIONS
                              </h5>
                              <div className="bg-[#FBF7F2] border border-[#D8C4AC] rounded-xl p-3.5 space-y-1.5 text-[#2D161A]">
                                {cakeSec.designDirection && (
                                  <p>
                                    <span className="text-[#735659]">Design Direction:</span>{' '}
                                    <span className="font-semibold">{cakeSec.designDirection}</span>
                                  </p>
                                )}
                                {cakeSec.inscription && (
                                  <p>
                                    <span className="text-[#735659]">Cake Inscription:</span>{' '}
                                    <span className="font-serif italic font-semibold">
                                      “{cakeSec.inscription}”
                                    </span>
                                  </p>
                                )}
                                {cakeSec.specialNotes && (
                                  <p>
                                    <span className="text-[#735659]">Special Notes:</span>{' '}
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
                          <div className="space-y-1.5">
                            <h5 className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#4D0E13]">
                              07 — PRICING SUMMARY
                            </h5>
                            <div className="bg-[#FBF7F2] border border-[#C8A49F] rounded-xl divide-y divide-[#E6D9CD] overflow-hidden">
                              <div className="px-3.5 py-2 flex justify-between">
                                <span className="text-[#2D161A]">Base Cake Price</span>
                                <span className="font-mono font-semibold text-[#2D161A] tabular-nums">
                                  {formatInvoiceNgn(cakeSec.pricingSummary.baseCakePrice)}
                                </span>
                              </div>
                              <div className="px-3.5 py-2 flex justify-between">
                                <span className="text-[#2D161A]">Interior Fillings</span>
                                <span className="font-mono font-semibold text-[#2D161A] tabular-nums">
                                  {formatInvoiceNgn(cakeSec.pricingSummary.interiorFillingsTotal)}
                                </span>
                              </div>
                              <div className="px-3.5 py-2 flex justify-between">
                                <span className="text-[#2D161A]">Specialty Decorations</span>
                                <span className="font-mono font-semibold text-[#2D161A] tabular-nums">
                                  {formatInvoiceNgn(cakeSec.pricingSummary.specialtyDecorationsTotal)}
                                </span>
                              </div>
                              {cakeSec.pricingSummary.additionalExtrasTotal > 0 && (
                                <div className="px-3.5 py-2 flex justify-between">
                                  <span className="text-[#2D161A]">Additional Extras</span>
                                  <span className="font-mono font-semibold text-[#2D161A] tabular-nums">
                                    {formatInvoiceNgn(cakeSec.pricingSummary.additionalExtrasTotal)}
                                  </span>
                                </div>
                              )}
                              {cakeSec.pricingSummary.bakedGoodsTotal > 0 && (
                                <div className="px-3.5 py-2 flex justify-between">
                                  <span className="text-[#2D161A]">
                                    Baked Goods Total (100% Payment Upfront · Non-Splittable)
                                  </span>
                                  <span className="font-mono font-semibold text-[#2D161A] tabular-nums">
                                    {formatInvoiceNgn(cakeSec.pricingSummary.bakedGoodsTotal)}
                                  </span>
                                </div>
                              )}
                              {cakeSec.pricingSummary.rushFee > 0 && (
                                <div className="px-3.5 py-2 flex justify-between text-[#4D0E13]">
                                  <span>Express 24h Priority Rush</span>
                                  <span className="font-mono font-semibold tabular-nums">
                                    {formatInvoiceNgn(cakeSec.pricingSummary.rushFee)}
                                  </span>
                                </div>
                              )}
                              <div className="px-3.5 py-2 flex justify-between">
                                <span className="text-[#2D161A]">Courier Logistics</span>
                                <span className="font-mono font-semibold text-[#2D161A] tabular-nums">
                                  {formatInvoiceNgn(cakeSec.pricingSummary.deliveryFee, true)}
                                </span>
                              </div>
                              {cakeSec.pricingSummary.discountsTotal > 0 && (
                                <div className="px-3.5 py-2 flex justify-between text-emerald-800">
                                  <span>Discounts</span>
                                  <span className="font-mono font-semibold tabular-nums">
                                    -{formatInvoiceNgn(cakeSec.pricingSummary.discountsTotal)}
                                  </span>
                                </div>
                              )}
                              <div className="px-3.5 py-2.5 bg-[#34080C] text-[#FBF7F2] flex justify-between font-bold">
                                <span className="font-serif">FINAL QUOTATION</span>
                                <span className="font-mono tabular-nums">
                                  {formatInvoiceNgn(cakeSec.pricingSummary.finalQuotation)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                }
                return (
                  <div className="space-y-1.5 text-xs bg-[#EEE4DA]/60 p-3.5 rounded-xl border border-[#D8C4AC]">
                    {currentOrder.specification!.lineItems.map((l) => (
                      <div key={l.id} className="flex justify-between items-center py-1 border-b border-[#D8C4AC] last:border-b-0">
                        <span className="text-[#2D161A]">{l.description}</span>
                        <span className="font-mono font-medium text-[#4D0E13] tabular-nums">₦{l.amount.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                );
              })()}

              {/* Payment Plan Options & Breakdown (100% Payment vs 60%/40% Split; Joint keeps Baked Goods 100% upfront) */}
              {(() => {
                const quoteTotal = currentOrder.specification!.totalAmount;
                const nonSplitBakedBase =
                  currentBreakdown?.category === 'joint'
                    ? Math.min(quoteTotal, jointBakedGoodsSubtotal)
                    : 0;
                const splitEligibleCakePortion = Math.max(0, quoteTotal - nonSplitBakedBase);
                const split60Deposit = nonSplitBakedBase + Math.round(splitEligibleCakePortion * 0.6);
                const agreedPlan = currentOrder.specification?.selectedPaymentPlan;
                const plans = [
                  {
                    key: 'full_100' as const,
                    title: '100% Full Payment',
                    deposit: quoteTotal,
                    balance: 0,
                    note: 'Single invoice · Full settlement before production'
                  },
                  {
                    key: 'split_60_40' as const,
                    title:
                      nonSplitBakedBase > 0
                        ? 'Split Payment (100% Baked Goods + 60% Custom Cake)'
                        : 'Split Payment (60% / 40%)',
                    deposit: split60Deposit,
                    balance: Math.max(0, quoteTotal - split60Deposit),
                    note:
                      nonSplitBakedBase > 0
                        ? `Joint Order rule: You must pay the complete 100% baked goods amount (₦${nonSplitBakedBase.toLocaleString()}) alongside 60% for the custom cake. Remaining 40% balance applies to the custom cake only.`
                        : 'First invoice: 60% initial payment · Second invoice: 40% final balance before delivery'
                  }
                ];
                const isLegacy50Agreed =
                  Boolean(currentOrder.specification?.agreedByClient) && agreedPlan === 'split_50_50';

                return (
                  <div className="rounded-xl bg-[#F6EFEA]/70 border border-[#C8A49F] p-4 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-bold text-[#4D0E13] uppercase tracking-wider text-[10px] font-mono">
                        <CreditCard className="w-3.5 h-3.5" />
                        Payment Plan Options &amp; Breakdown
                      </span>
                      <span className="text-[11px] text-[#735659]">
                        {currentOrder.specification?.agreedByClient
                          ? 'Selected schedule locked'
                          : 'Choose 100% full or 60% / 40% split'}
                      </span>
                    </div>

                    {isLegacy50Agreed && (
                      <div className="p-2.5 rounded-lg bg-white border border-[#4D0E13] text-[11px] text-[#2D161A]">
                        <strong>Active Plan: Legacy 50% / 50% Split</strong> — First invoice 50% + second invoice 50% before delivery.
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {plans.map((p) => {
                        const activePlan = currentOrder.specification?.agreedByClient
                          ? (agreedPlan || 'full_100') === p.key
                          : selectedPlan === p.key;

                        return (
                          <button
                            key={p.key}
                            type="button"
                            disabled={Boolean(currentOrder.specification?.agreedByClient)}
                            onClick={() => setSelectedPlan(p.key)}
                            className={`p-3.5 rounded-xl border text-left transition ${
                              activePlan
                                ? 'border-2 border-[#4D0E13] bg-white shadow-xs'
                                : 'border-[#D8C4AC] bg-white/70 hover:bg-white'
                            }`}
                          >
                            <strong className="block text-[#2D161A]">{p.title}</strong>
                            <p className="text-[11px] text-[#735659] mt-0.5 leading-relaxed">{p.note}</p>
                            <div className="mt-2.5 pt-2 border-t border-[#D8C4AC] space-y-1 font-mono text-[11px]">
                              {p.key === 'full_100' ? (
                                <div className="flex justify-between">
                                  <span className="text-[#735659]">Full Amount:</span>
                                  <strong className="text-[#4D0E13]">₦{p.deposit.toLocaleString()}</strong>
                                </div>
                              ) : (
                                <>
                                  <div className="flex justify-between">
                                    <span className="text-[#735659]">
                                      {nonSplitBakedBase > 0 ? 'First Payment (60% Cake + 100% Baked):' : 'First Payment (60%):'}
                                    </span>
                                    <strong className="text-[#4D0E13]">₦{p.deposit.toLocaleString()}</strong>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-[#735659]">
                                      {nonSplitBakedBase > 0 ? 'Final Balance (40% Cake Only):' : 'Outstanding Balance (40%):'}
                                    </span>
                                    <strong className="text-[#2D161A]">₦{p.balance.toLocaleString()}</strong>
                                  </div>
                                </>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {!currentOrder.specification.agreedByClient ? (
                  <>
                    <button
                      onClick={() => setShowAgreementModal(true)}
                      className="rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-5 py-2.5 text-xs font-semibold transition flex items-center gap-1.5 shadow-xs"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#C8A49F]" />
                      Agreed to Price
                    </button>

                    <button
                      onClick={() => {
                        setCounterPrice(currentOrder.specification?.totalAmount || 25000);
                        setShowNegotiateModal(true);
                      }}
                      className="rounded-xl border border-[#4D0E13] bg-white text-[#4D0E13] hover:bg-[#F6EFEA] px-5 py-2.5 text-xs font-semibold transition flex items-center gap-1.5 shadow-xs"
                    >
                      <DollarSign className="w-4 h-4" />
                      Negotiate Figure
                    </button>
                  </>
                ) : (
                  <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>
                      Specification agreed on {new Date(currentOrder.specification.updatedAt).toLocaleDateString()}.
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* BAKED GOODS UNDER PAYMENT REVIEW (Strict verification gate before PAID invoice is issued) */}
          {isBakedGoodsOrder &&
            !currentOrder.invoiceGenerated &&
            !['payment_confirmed', 'in_production', 'completed'].includes(currentOrder.status) && (
              <div className="rounded-2xl bg-amber-50/90 border border-amber-300 p-5 flex items-start gap-3 text-xs text-amber-950 shadow-xs">
                <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <strong className="font-serif text-sm text-[#2D161A] block">
                    Payment Screenshot Under Studio Review
                  </strong>
                  <p className="text-[#52393B] leading-relaxed">
                    Thank you, buttercup! Chef Mima is verifying your bank transfer screenshot. Your official <strong>PAID</strong> invoice receipt, pickup address/code (for pickup orders), or dispatch schedule will appear right here as soon as your payment is confirmed.
                  </p>
                </div>
              </div>
            )}

          {/* INVOICE & PAYMENT PROOF SECTION (Custom/Joint after spec agreement OR Baked Goods strictly after payment confirmation) */}
          {currentBreakdown &&
            ((isSpecIssued && (currentOrder.specification?.agreedByClient || currentOrder.invoiceGenerated)) ||
              (isBakedGoodsOrder &&
                (Boolean(currentOrder.invoiceGenerated) ||
                  ['payment_confirmed', 'in_production', 'completed'].includes(currentOrder.status)))) && (
            <div className="rounded-2xl border border-[#C8A49F] bg-white p-5 space-y-4 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#D8C4AC] pb-3">
                <div>
                  <h3 className="font-serif text-lg font-bold text-[#2D161A]">
                    {isBakedGoodsOrder
                      ? 'Official Paid Baked Goods Invoice'
                      : currentBreakdown.category === 'joint'
                      ? currentBreakdown.isSplitPayment
                        ? 'Joint Order Milestone Invoices (Cake Split + 100% Baked Goods)'
                        : 'Official Joint Order Invoice & Bank Transfer'
                      : currentBreakdown.isSplitPayment
                      ? 'Custom Cake Split Invoices (60% Initial & 40% Final)'
                      : 'Official Custom Cake Invoice & Bank Transfer'}
                  </h3>
                  <p className="text-xs text-[#735659]">
                    {isBakedGoodsOrder
                      ? 'Full payment verified! Download or print your single official Baked Goods invoice below.'
                      : currentBreakdown.isSplitPayment
                      ? 'Split payment orders issue two separate invoices: First Invoice (initial payment) and Second Invoice (final balance before delivery).'
                      : 'Transfer the full order total using the studio account details below and upload your receipt.'}
                  </p>
                </div>
                {!currentBreakdown.isSplitPayment && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setReceiptModalStage('full');
                        setShowReceiptModal(true);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#4D0E13] bg-[#F6EFEA] text-xs font-semibold text-[#4D0E13] hover:bg-[#C8A49F]/40"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Printable Receipt
                    </button>
                    <button
                      type="button"
                      onClick={() => generateOrderPdf(currentOrder, 'invoice', bakerySettings, 'full')}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4D0E13] text-white text-xs font-semibold hover:bg-[#3D0A0F]"
                    >
                      <Download className="w-3.5 h-3.5 text-[#C8A49F]" />
                      Download Invoice PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDocModalStage('full');
                        setShowDocModal(true);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D8C4AC] bg-[#EEE4DA] text-xs font-semibold text-[#34080C]"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#4D0E13]" />
                      View Invoice
                    </button>
                  </div>
                )}
              </div>

              {/* Financial Summary Banner */}
              <div className="p-4 rounded-xl bg-[#EEE4DA] border border-[#D8C4AC] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs text-[#735659] block">Total Order Amount:</span>
                    <strong className="text-xl font-serif text-[#2D161A] tabular-nums">
                      ₦{currentBreakdown.totalOrderAmount.toLocaleString()}
                    </strong>
                  </div>
                  <div className="text-right text-xs">
                    <span className="text-[#735659] block">
                      {isBakedGoodsOrder ? 'Settlement Status:' : 'Active Payment Plan:'}
                    </span>
                    <span className="font-semibold text-[#4D0E13] uppercase font-mono">
                      {isBakedGoodsOrder
                        ? '100% Paid · Single Invoice'
                        : currentBreakdown.isSplitPayment
                        ? currentBreakdown.category === 'joint'
                          ? `100% Baked Goods + ${currentBreakdown.initialPercent}%/${currentBreakdown.finalPercent}% Cake Split`
                          : `${currentBreakdown.initialPercent}% / ${currentBreakdown.finalPercent}% Split Payment`
                        : '100% Full Payment · Single Invoice'}
                    </span>
                  </div>
                </div>

                {currentBreakdown.isSplitPayment && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-[#D8C4AC] text-xs">
                    <div className="rounded-lg bg-white border border-[#C8A49F] p-2.5">
                      <span className="text-[10px] uppercase font-mono text-[#735659] block">
                        Invoice 1 · Initial ({currentBreakdown.category === 'joint' ? `100% Baked + ${currentBreakdown.initialPercent}% Cake` : `${currentBreakdown.initialPercent}%`})
                      </span>
                      <strong className="font-mono text-sm text-[#4D0E13] tabular-nums">
                        ₦{currentBreakdown.initialPaymentAmount.toLocaleString()}
                      </strong>
                    </div>
                    <div className="rounded-lg bg-white border border-[#D8C4AC] p-2.5">
                      <span className="text-[10px] uppercase font-mono text-[#735659] block">
                        Invoice 2 · Balance ({currentBreakdown.category === 'joint' ? `${currentBreakdown.finalPercent}% Cake Only` : `${currentBreakdown.finalPercent}%`})
                      </span>
                      <strong className="font-mono text-sm text-[#2D161A] tabular-nums">
                        ₦{currentBreakdown.finalBalanceAmount.toLocaleString()}
                      </strong>
                    </div>
                    <div className="rounded-lg bg-white border border-[#D8C4AC] p-2.5">
                      <span className="text-[10px] uppercase font-mono text-[#735659] block">
                        Current Balance Due
                      </span>
                      <strong className={`font-mono text-sm tabular-nums ${currentBreakdown.outstandingBalance === 0 ? 'text-emerald-700' : 'text-[#4D0E13]'}`}>
                        {currentBreakdown.outstandingBalance === 0
                          ? '₦0 (Fully Paid)'
                          : `₦${currentBreakdown.outstandingBalance.toLocaleString()}`}
                      </strong>
                    </div>
                  </div>
                )}
              </div>

              {/* Dual Invoice Cards when Split Payment is active (Custom Cake or Joint Order) */}
              {currentBreakdown.isSplitPayment && !isBakedGoodsOrder && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {/* FIRST INVOICE – INITIAL PAYMENT */}
                  <div className="rounded-xl border border-[#C8A49F] bg-[#F6EFEA]/70 p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#4D0E13] font-bold block">
                          First Invoice · Initial Payment
                        </span>
                        <strong className="font-serif text-base text-[#2D161A]">
                          ₦{currentBreakdown.initialPaymentAmount.toLocaleString()}
                        </strong>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold border ${
                          currentBreakdown.initialPaid
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-amber-50 border-amber-200 text-amber-900'
                        }`}
                      >
                        {currentBreakdown.initialPaid ? 'Paid' : 'Due Now'}
                      </span>
                    </div>

                    <div className="space-y-1 text-[11px] text-[#52393B] bg-white/80 rounded-lg p-2.5 border border-[#D8C4AC]">
                      <div className="flex justify-between">
                        <span>Total Order:</span>
                        <strong className="font-mono">₦{currentBreakdown.totalOrderAmount.toLocaleString()}</strong>
                      </div>
                      <div className="flex justify-between text-[#4D0E13]">
                        <span>First Payment ({currentBreakdown.initialPercent}%{currentBreakdown.category === 'joint' ? ' Cake + 100% Baked' : ''}):</span>
                        <strong className="font-mono">₦{currentBreakdown.initialPaymentAmount.toLocaleString()}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span>Remaining Balance ({currentBreakdown.finalPercent}%{currentBreakdown.category === 'joint' ? ' Cake Only' : ''}):</span>
                        <strong className="font-mono">₦{currentBreakdown.finalBalanceAmount.toLocaleString()}</strong>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setDocModalStage('initial');
                          setShowDocModal(true);
                        }}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D8C4AC] bg-white text-[11px] font-semibold text-[#34080C] hover:bg-[#EEE4DA]"
                      >
                        <FileText className="w-3 h-3 text-[#4D0E13]" />
                        View 1st Invoice
                      </button>
                      <button
                        type="button"
                        onClick={() => generateOrderPdf(currentOrder, 'invoice', bakerySettings, 'initial')}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#4D0E13] text-white text-[11px] font-semibold hover:bg-[#3D0A0F]"
                      >
                        <Download className="w-3 h-3 text-[#C8A49F]" />
                        PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReceiptModalStage('initial');
                          setShowReceiptModal(true);
                        }}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#4D0E13] bg-white text-[11px] font-semibold text-[#4D0E13]"
                      >
                        <Printer className="w-3 h-3" />
                        Print
                      </button>
                    </div>
                  </div>

                  {/* SECOND INVOICE – FINAL BALANCE */}
                  <div className="rounded-xl border border-[#D8C4AC] bg-[#FBF7F2] p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#4D0E13] font-bold block">
                          Second Invoice · Final Balance
                        </span>
                        <strong className="font-serif text-base text-[#2D161A]">
                          ₦{currentBreakdown.finalBalanceAmount.toLocaleString()}
                        </strong>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold border ${
                          currentBreakdown.finalPaid
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : currentBreakdown.finalInvoiceIssued
                            ? 'bg-amber-50 border-amber-200 text-amber-900'
                            : 'bg-[#EEE4DA] border-[#D8C4AC] text-[#52393B]'
                        }`}
                      >
                        {currentBreakdown.finalPaid
                          ? '100% Fully Paid'
                          : currentBreakdown.finalInvoiceIssued
                          ? 'Issued · Due Before Delivery'
                          : 'Issued Before Delivery'}
                      </span>
                    </div>

                    <div className="space-y-1 text-[11px] text-[#52393B] bg-white/90 rounded-lg p-2.5 border border-[#D8C4AC]">
                      <div className="flex justify-between">
                        <span>Final Balance ({currentBreakdown.finalPercent}% Cake Only):</span>
                        <strong className="font-mono">₦{currentBreakdown.finalBalanceAmount.toLocaleString()}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span>Status:</span>
                        <strong className={currentBreakdown.finalPaid ? 'text-emerald-700' : 'text-[#4D0E13]'}>
                          {currentBreakdown.finalPaid ? 'Balance Completed · Paid in Full' : 'Pending Settlement'}
                        </strong>
                      </div>
                      {currentBreakdown.category === 'joint' && (
                        <p className="text-[10px] text-[#735659] pt-1 border-t border-[#D8C4AC]/60">
                          Baked goods are already 100% paid on Invoice 1 and excluded from this balance.
                        </p>
                      )}
                    </div>

                    {currentBreakdown.finalInvoiceIssued || currentBreakdown.finalPaid ? (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setDocModalStage('final');
                            setShowDocModal(true);
                          }}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D8C4AC] bg-white text-[11px] font-semibold text-[#34080C] hover:bg-[#EEE4DA]"
                        >
                          <FileText className="w-3 h-3 text-[#4D0E13]" />
                          View 2nd Invoice
                        </button>
                        <button
                          type="button"
                          onClick={() => generateOrderPdf(currentOrder, 'invoice', bakerySettings, 'final')}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#4D0E13] text-white text-[11px] font-semibold hover:bg-[#3D0A0F]"
                        >
                          <Download className="w-3 h-3 text-[#C8A49F]" />
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReceiptModalStage('final');
                            setShowReceiptModal(true);
                          }}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#4D0E13] bg-white text-[11px] font-semibold text-[#4D0E13]"
                        >
                          <Printer className="w-3 h-3" />
                          Print
                        </button>
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#735659] italic">
                        Chef Mima will issue this Second Invoice before delivery once cake completion begins.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Bank Account Card & Proof Uploader: STRICTLY OMITTED for Baked Goods (already paid on order form) */}
              {isBakedGoodsOrder ? (
                <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      <strong>Paid on Order Form</strong> · Your transfer receipt is already attached to this pre-order. Bank details are omitted from Baked Goods invoices.
                    </span>
                  </div>
                  {currentOrder.paymentProofUrl && (
                    <img
                      src={currentOrder.paymentProofUrl}
                      alt="Submitted payment proof"
                      className="w-10 h-10 rounded-lg object-cover border border-emerald-300 shrink-0"
                    />
                  )}
                </div>
              ) : (
                <>
                  <div className="p-4 rounded-xl bg-[#34080C] text-white space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#C8A49F]">
                      <span>{bakerySettings.bankName}</span>
                      <span className="font-mono">Account Name: {bakerySettings.accountName}</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-2xl font-bold tracking-wider text-white tabular-nums">
                        {bakerySettings.accountNumber}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyAccount}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C8A49F] hover:bg-white text-[#34080C] font-bold text-xs transition shrink-0"
                      >
                        {copiedBank ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedBank ? 'Copied Account Details!' : 'Copy Account Details'}
                      </button>
                    </div>
                  </div>

                  {!currentBreakdown.finalPaid && (
                    <div className="pt-2">
                      <label className="flex items-center justify-center gap-2 p-3.5 rounded-xl border-2 border-dashed border-[#4D0E13] bg-[#F6EFEA]/60 hover:bg-[#F6EFEA] cursor-pointer transition text-xs font-semibold text-[#4D0E13]">
                        <Upload className="w-4 h-4 text-[#4D0E13]" />
                        <span>
                          {currentBreakdown.isSplitPayment && currentBreakdown.initialPaid
                            ? currentOrder.status === 'payment_proof_received' && currentOrder.paymentProofUrl
                              ? '✓ 2nd Final Balance Proof Uploaded (Tap to replace screenshot)'
                              : `Upload Final Balance (${currentBreakdown.finalPercent}% · ₦${currentBreakdown.finalBalanceAmount.toLocaleString()}) Transfer Receipt`
                            : currentOrder.paymentProofUrl
                            ? '✓ Initial Payment Receipt Uploaded (Tap to replace screenshot)'
                            : `Upload Transfer Receipt (${currentBreakdown.isSplitPayment ? `₦${currentBreakdown.initialPaymentAmount.toLocaleString()} Initial` : `₦${currentBreakdown.totalOrderAmount.toLocaleString()} Full`})`}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleUploadProof}
                          className="hidden"
                        />
                      </label>

                      {currentBreakdown.isSplitPayment && currentBreakdown.initialPaid ? (
                        currentOrder.status === 'payment_proof_received' && currentOrder.paymentProofUrl && (
                          <div className="mt-2 flex items-center gap-3 p-2 bg-emerald-50 rounded-lg border border-emerald-200 text-xs text-emerald-800">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>Final balance receipt received! Chef Mima will confirm to mark your order 100% fully paid.</span>
                          </div>
                        )
                      ) : (
                        currentOrder.paymentProofUrl && (
                          <div className="mt-2 flex items-center gap-3 p-2 bg-emerald-50 rounded-lg border border-emerald-200 text-xs text-emerald-800">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>Receipt received by Chef Mima. Status updated to &quot;Payment proof received&quot;.</span>
                          </div>
                        )
                      )}
                    </div>
                  )}

                  {currentBreakdown.finalPaid && (
                    <div className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        <strong>Order 100% Settled</strong> · All payments verified by Chef Mima.
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* CLIENT REVIEW SPOT (Only unlocks after order is collected / completed) */}
          <div className="rounded-2xl border border-[#D8C4AC] bg-white p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-serif text-xl font-bold text-[#2D161A]">
                  Leave a Review for Chef Mima
                </h3>
                <p className="text-xs text-[#735659]">
                  {isBakedGoodsOrder
                    ? 'Tell Chef Mima how fresh, moist, and delicious your baked treats tasted!'
                    : 'Rate your celebration cake experience. Approved reviews appear on the Mima Homepage!'}
                </p>
              </div>
              {currentOrder.status === 'completed' && !reviewSubmitted && (
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setReviewRating(s)}
                      className="p-1 hover:scale-110 transition"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          s <= reviewRating
                            ? 'fill-[#4D0E13] text-[#4D0E13]'
                            : 'text-[#D8C4AC]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {currentOrder.status !== 'completed' ? (
              <div className="p-4 rounded-xl bg-[#F6EFEA] border border-[#C8A49F] text-xs text-[#34080C] flex items-start gap-3">
                <Star className="w-5 h-5 text-[#4D0E13] shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-serif text-sm text-[#2D161A]">
                    Reviews Open After Collection or Delivery
                  </strong>
                  <p className="mt-1 leading-relaxed text-[#735659]">
                    Our review form unlocks automatically once your {isBakedGoodsOrder ? 'baked goods pack' : 'cake'} is marked <strong>Completed / Collected</strong>. Current stage:{' '}
                    <span className="font-semibold text-[#4D0E13] capitalize">{currentOrder.status.replace(/_/g, ' ')}</span>.
                  </p>
                </div>
              </div>
            ) : reviewSubmitted ? (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="block text-sm font-semibold">Thank you for your warm words!</strong>
                  <p className="text-[11px] mt-0.5">
                    Your review is tied to order {currentOrder.orderNumber} and queued in Chef Mima's dashboard. Once approved, it appears on our homepage!
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitReview} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-[#4D0E13] block mb-1">Your Name / Title:</label>
                    <input
                      type="text"
                      required
                      value={reviewAuthor}
                      onChange={(e) => setReviewAuthor(e.target.value)}
                      placeholder="Your Full Name"
                      className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-[#4D0E13] block mb-1">
                      {isBakedGoodsOrder ? 'Treats Ordered:' : 'Occasion / Cake Flavor:'}
                    </label>
                    <input
                      type="text"
                      required
                      value={reviewOccasion}
                      onChange={(e) => setReviewOccasion(e.target.value)}
                      placeholder={isBakedGoodsOrder ? 'e.g. Mini Banana Bread & Small Chops' : 'e.g. 30th Birthday Bento / Mocha'}
                      className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-[#4D0E13] block mb-1">Your Review:</label>
                  <textarea
                    rows={3}
                    required
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder={
                      isBakedGoodsOrder
                        ? 'Tell Chef Mima how fresh your banana bread, pies, cupcakes, or small chops were...'
                        : 'Tell Chef Mima how the cake looked, tasted, and made you feel...'
                    }
                    className="w-full rounded-xl border border-[#D8C4AC] bg-white p-3 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-6 py-2.5 text-xs font-semibold shadow-xs flex items-center gap-2"
                >
                  <Sparkles className="w-4 h-4 text-[#C8A49F]" />
                  Submit Review to Chef Mima
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ORDER HISTORY & CLIENT PROFILE SECTION */}
      <section
        aria-label="Order History"
        className="rounded-2xl border border-[#D8C4AC] bg-white p-5 sm:p-6 space-y-5 shadow-xs text-xs"
      >
        {!currentClient ? (
          <form onSubmit={handleClientLogin} className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <UserCheck className="w-4 h-4 text-[#4D0E13] shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#2D161A]">
                    Order History &amp; Quick Re-Order
                  </h2>
                  <p className="text-[11px] text-[#735659] mt-0.5">
                    Sign in with your Name &amp; WhatsApp phone number to unlock past orders across devices and re-order your favorites in one click.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <input
                type="text"
                required
                value={loginName}
                onChange={(e) => setLoginName(e.target.value)}
                placeholder="Your Full Name *"
                className="rounded-xl border border-[#D8C4AC] bg-[#EEE4DA]/40 px-3 py-2 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
              />
              <input
                type="tel"
                required
                value={loginPhone}
                onChange={(e) => setLoginPhone(e.target.value)}
                placeholder="WhatsApp Phone * (+234801...)"
                className="rounded-xl border border-[#D8C4AC] bg-[#EEE4DA]/40 px-3 py-2 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
              />
              <input
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Email (optional)"
                className="rounded-xl border border-[#D8C4AC] bg-[#EEE4DA]/40 px-3 py-2 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-4 py-2 text-xs font-bold transition shadow-xs"
              >
                Unlock Order History
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8C4AC] pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#F6EFEA] border border-[#C8A49F] text-[#4D0E13] flex items-center justify-center shrink-0">
                <UserCheck className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-serif text-lg font-bold text-[#2D161A]">
                  Order History · {currentClient.name}
                </h2>
                <p className="text-[11px] font-mono text-[#735659]">
                  Verified Phone: {currentClient.phone}
                  {currentClient.email ? ` · ${currentClient.email}` : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={logoutClient}
              className="inline-flex items-center gap-1 rounded-xl border border-[#D8C4AC] bg-[#EEE4DA] hover:bg-[#F6EFEA] text-[#52393B] px-3 py-1.5 text-[11px] font-semibold transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        )}

        {currentClient && currentClientLoyalty?.loyaltyEnabled && (
          <LoyaltyPointsTracker
            loyalty={currentClientLoyalty}
            clientName={currentClient.name}
            whatsappNumber={bakerySettings.whatsappNumber}
            completedOrdersCount={myClientOrders.filter((o) => o.status === 'completed').length}
          />
        )}

        {/* Past Orders List (Visible for Signed-In Clients and Active Session Orders) */}
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[11px] font-mono uppercase tracking-wider font-bold text-[#4D0E13]">
              Past Orders · {myClientOrders.length} {myClientOrders.length === 1 ? 'Order' : 'Orders'}
            </h3>
            {!currentClient && myClientOrders.length > 0 && (
              <span className="text-[11px] text-[#735659]">
                Showing orders from this browser session
              </span>
            )}
          </div>

          {myClientOrders.length === 0 ? (
            <div className="rounded-xl bg-[#EEE4DA]/70 border border-[#D8C4AC] p-5 text-center space-y-2.5">
              <p className="text-xs text-[#735659]">
                {currentClient
                  ? `No past orders matched ${currentClient.phone} yet.`
                  : 'No past orders found on this browser yet. Place an order or sign in above to view your history.'}
              </p>
              <button
                type="button"
                onClick={() => setCurrentTab('menu')}
                className="rounded-xl bg-[#4D0E13] text-white px-4 py-2 text-xs font-semibold hover:bg-[#3D0A0F] transition"
              >
                Explore Bakehouse Menu
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {myClientOrders.map((ord) => {
                const hasBakedGoods = ord.items.some((i) => i.type !== 'custom_cake');
                const statusBadge = getClientOrderStatusBadge(ord.status);
                const placedDate = ord.createdAt
                  ? new Date(ord.createdAt).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric'
                    })
                  : ord.scheduledDate;

                return (
                  <div
                    key={ord.id}
                    className={`rounded-2xl border p-4 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 ${
                      currentOrder?.id === ord.id
                        ? 'border-2 border-[#4D0E13] bg-[#F6EFEA]/60'
                        : 'border-[#D8C4AC] bg-[#EEE4DA]/45 hover:bg-[#F6EFEA]/40'
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[#4D0E13] text-xs">
                          {ord.orderNumber}
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider ${statusBadge.badgeClass}`}
                        >
                          {statusBadge.label}
                        </span>
                        <span className="text-[11px] text-[#735659]">
                          ·{' '}
                          {ord.orderCategory === 'joint'
                            ? 'Joint Order'
                            : ord.orderCategory === 'custom_cake'
                            ? 'Custom Cake'
                            : 'Baked Goods'}
                          {' · '}
                          {placedDate}
                        </span>
                      </div>

                      <p className="text-xs font-medium text-[#2D161A] line-clamp-2">
                        {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(', ') || ord.eventType}
                      </p>

                      <p className="text-[11px] text-[#735659]">
                        Scheduled: {ord.scheduledDate} · {ord.fulfillmentMethod} · Total Cost:{' '}
                        <strong className="font-mono text-[#4D0E13] tabular-nums">
                          {ord.total > 0 ? `₦${ord.total.toLocaleString()}` : 'Quoted by Chef'}
                        </strong>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleQuickOrderPick(ord.orderNumber)}
                        className="rounded-xl border border-[#D8C4AC] bg-white hover:bg-[#F6EFEA] text-[#2D161A] px-3.5 py-2 text-[11px] font-bold transition"
                      >
                        View &amp; Track
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickReorder(ord)}
                        className="rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-3.5 py-2 text-[11px] font-bold transition inline-flex items-center gap-1.5 shadow-xs"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-[#C8A49F]" />
                        {hasBakedGoods ? 'Re-Order Same Items' : 'Re-Order in Studio'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* AGREEMENT MODAL */}
      {showAgreementModal && currentOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#D8C4AC] p-6 shadow-2xl text-[#2D161A] space-y-4">
            <div className="flex items-center justify-between border-b border-[#D8C4AC] pb-3">
              <h3 className="font-serif text-lg font-bold text-[#2D161A]">
                Confirm Agreement to Specification
              </h3>
              <button onClick={() => setShowAgreementModal(false)} className="text-[#735659] hover:text-black">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[#735659]">
              By agreeing, you approve the itemized specification total of{' '}
              <strong className="text-[#2D161A] font-mono tabular-nums">
                ₦{currentOrder.specification?.totalAmount.toLocaleString()}
              </strong>. Choose your payment milestone:
            </p>

            <div className="space-y-2.5 text-xs">
              {[
                {
                  key: 'full_100',
                  label: '100% Full Payment',
                  desc: 'Generates one single invoice for the full order total.',
                  ratio: 1
                },
                {
                  key: 'split_60_40',
                  label:
                    currentOrder.orderCategory === 'joint'
                      ? 'Split Payment (100% Baked Goods + 60% Custom Cake)'
                      : 'Split Payment (60% Initial / 40% Final)',
                  desc:
                    currentOrder.orderCategory === 'joint'
                      ? 'You must pay the complete 100% amount for baked goods alongside 60% for custom cake now; the 40% remaining balance is for custom cake only.'
                      : 'Generates First Invoice (60% initial) now and Second Invoice (40% balance) before delivery.',
                  ratio: 0.6
                }
              ].map((p) => {
                const specTotal = currentOrder.specification?.totalAmount || currentOrder.total;
                const nonSplitBakedBase =
                  currentOrder.orderCategory === 'joint'
                    ? Math.min(specTotal, jointBakedGoodsSubtotal)
                    : 0;
                const splitCakePortion = Math.max(0, specTotal - nonSplitBakedBase);
                const depositAmt =
                  p.key === 'full_100'
                    ? specTotal
                    : nonSplitBakedBase + Math.round(splitCakePortion * p.ratio);
                const balanceAmt = Math.max(0, specTotal - depositAmt);
                return (
                  <div
                    key={p.key}
                    onClick={() => setSelectedPlan(p.key as 'full_100' | 'split_60_40')}
                    className={`p-3.5 rounded-xl border cursor-pointer transition ${
                      selectedPlan === p.key
                        ? 'border-2 border-[#4D0E13] bg-[#F6EFEA] shadow-xs'
                        : 'border-[#D8C4AC] bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="block text-[#2D161A]">{p.label}</strong>
                      <span className="font-mono font-bold text-[#4D0E13]">
                        {p.key === 'full_100'
                          ? `₦${depositAmt.toLocaleString()} full`
                          : `₦${depositAmt.toLocaleString()} now`}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#735659] mt-1">
                      <span>{p.desc}</span>
                      {p.key !== 'full_100' && (
                        <span className="font-mono shrink-0">Bal: ₦{balanceAmt.toLocaleString()}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => setShowAgreementModal(false)}
                className="flex-1 rounded-xl border border-[#D8C4AC] bg-white py-2.5 text-xs font-semibold text-[#52393B]"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmAgreement}
                className="flex-1 rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white py-2.5 text-xs font-semibold shadow-xs"
              >
                Confirm & Request Invoice
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NEGOTIATION FORM MODAL */}
      {showNegotiateModal && currentOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#D8C4AC] p-6 shadow-2xl text-[#2D161A] space-y-4">
            <div className="flex items-center justify-between border-b border-[#D8C4AC] pb-3">
              <h3 className="font-serif text-lg font-bold text-[#2D161A]">
                Negotiate / Propose Counter Price
              </h3>
              <button onClick={() => setShowNegotiateModal(false)} className="text-[#735659] hover:text-black">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitCounterPrice} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-[#4D0E13] block mb-1">Proposed Amount (₦):</label>
                <input
                  type="number"
                  required
                  min={5000}
                  step={500}
                  value={counterPrice}
                  onChange={(e) => setCounterPrice(parseInt(e.target.value, 10) || 0)}
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-3 text-base font-mono font-bold text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
              </div>

              <div>
                <label className="font-semibold text-[#4D0E13] block mb-1">Reason / Note to Chef Mima:</label>
                <textarea
                  rows={3}
                  required
                  value={counterNote}
                  onChange={(e) => setCounterNote(e.target.value)}
                  placeholder="e.g. Can we adjust the topper or change sizing from 8 to 7 inches?"
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-3 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNegotiateModal(false)}
                  className="flex-1 rounded-xl border border-[#D8C4AC] bg-white py-2.5 text-xs font-semibold text-[#52393B]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white py-2.5 text-xs font-semibold shadow-xs"
                >
                  Send Proposal to Baker
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DOCUMENT PREVIEW MODAL */}
      {showDocModal && currentOrder && (
        <DocumentModal
          order={currentOrder}
          specification={currentOrder.specification}
          type="invoice"
          defaultInvoiceStage={docModalStage}
          onClose={() => {
            setShowDocModal(false);
            setDocModalStage('auto');
          }}
        />
      )}

      {/* DEDICATED PRINTABLE RECEIPT MODAL */}
      {showReceiptModal && currentOrder && (
        <PrintableReceipt
          order={currentOrder}
          specification={currentOrder.specification}
          defaultInvoiceStage={receiptModalStage}
          onClose={() => {
            setShowReceiptModal(false);
            setReceiptModalStage('auto');
          }}
        />
      )}
    </div>
  );
};
