import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { useBakery, getPlainCakePrice, getCakeLoafPrice } from '../context/BakeryContext';
import {
  BANANA_BREAD_FLAVORS,
  CAKE_SLICE_FLAVORS,
  CAKE_TUB_FLAVORS,
  CAKE_LOAF_SIZES,
  CAKE_LOAF_FLAVORS,
  SMALL_CHOPS_SIZES,
  PEPPERED_PROTEIN_ITEMS,
  CAKE_FLAVORS,
  FROSTING_OPTIONS,
  ACRYLIC_BOX_SIZES,
  DEFAULT_BOOKING_LIMITS,
  DEFAULT_EMAIL_TEMPLATES,
  EMAIL_TEMPLATE_VARIABLES,
  CANDLE_OPTION_ITEMS,
  CANDLE_STAPLE_COLORS,
  CUSTOM_CAKE_CATEGORY_OPTIONS,
  CUSTOM_CAKE_SHAPE_OPTIONS,
  FAQ_ITEMS
} from '../data/initialData';
import {
  BakerySettings,
  BookingCapacityLimits,
  CandleColorId,
  CandleOptionId,
  CustomCakeCategoryId,
  CustomCakeShapeOptionId,
  EmailTemplateConfig,
  EmailTemplateKey,
  FaqItem,
  InvoiceStage,
  Order,
  OrderStatus,
  PaymentPlanType,
  SpecificationLineItem
} from '../types';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import {
  extractItemInspoPhotos,
  extractOrderInspoPhotos,
  OrderInspoPhotoEntry,
  saveImageFile,
  saveMultipleImageFiles
} from '../utils/imageUpload';
import { getOrderPaymentBreakdown, resolveOrderCategory } from '../utils/paymentSchedule';
import { DocumentModal } from '../components/DocumentModal';
import { PrintableReceipt } from '../components/PrintableReceipt';
import { InspoPhotoModal } from '../components/InspoPhotoModal';
import { SubmittedCakeOrderCard } from '../components/SubmittedCakeOrderCard';
import { OwnerBookingCalendar } from '../components/OwnerBookingCalendar';
import { OwnerCustomCakeCalendar } from '../components/OwnerCustomCakeCalendar';
import { BrandLogo } from '../components/BrandLogo';
import {
  AdminAnalyticsCharts,
  MonthlyAnalyticsPoint,
  OrderStatusDistributionPoint
} from '../components/AdminAnalyticsCharts';
import { generateOrderPdf, shareOrDownloadOrderPdf } from '../utils/pdfGenerator';
import { exportOrdersToCsv } from '../utils/orderCsvExport';
import { buildStructuredInvoiceData, formatInvoiceNgn } from '../utils/invoiceData';
import {
  extractCakeSpecSummary,
  buildDefaultCustomSpecLines,
  buildFormattedSpecShareText,
  isCustomQuoteDecoration
} from '../utils/customCakeSpec';
import {
  buildOwnerDeclinedTimeMessage,
  buildOwnerProposedTimeMessage,
  formatOrderRequestedTimeLabel
} from '../utils/timeDecisionMessages';
import {
  Calendar,
  Clock,
  FileText,
  Package,
  TrendingUp,
  Plus,
  Trash2,
  Send,
  CheckCircle2,
  Flame,
  Check,
  Star,
  Download,
  Sparkles,
  GitMerge,
  MessageCircle,
  KeyRound,
  X,
  Printer,
  ArrowLeft,
  Settings,
  Save,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  ShieldCheck,
  LogOut,
  AlertTriangle,
  ExternalLink,
  Mail,
  XCircle,
  RefreshCw,
  FileSpreadsheet,
  CheckSquare,
  Square,
  Search,
  CalendarRange,
  Award,
  Gift,
  Copy,
  Cake,
  SlidersHorizontal,
  Image as ImageIcon,
  Share2
} from 'lucide-react';

interface AdminDashboardViewProps {
  setCurrentTab: (tab: string) => void;
}

const ADMIN_INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;

const getOrderStatusBadgeClass = (status: OrderStatus): string => {
  switch (status) {
    case 'completed':
      return 'bg-emerald-100 border-emerald-300 text-emerald-900';
    case 'payment_confirmed':
    case 'in_production':
    case 'payment_proof_received':
    case 'negotiation':
    case 'client_agreed':
    case 'invoice_sent':
      return 'bg-blue-100 border-blue-300 text-blue-900';
    case 'cancelled':
      return 'bg-red-100 border-red-300 text-red-800';
    case 'pending':
    default:
      return 'bg-amber-100 border-amber-300 text-amber-900';
  }
};

const EXTRA_CHARGES = [
  { id: 'extra_rush', label: '24h Express Rush Surcharge', amount: 5000 },
  { id: 'extra_dowels', label: 'Tier Dowels & Stacking Structure', amount: 4000 },
  { id: 'extra_armature', label: 'Sculpted Structural Armature', amount: 6000 }
];

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({ setCurrentTab }) => {
  const {
    orders,
    menuItems,
    decorations,
    cakeFillings,
    acrylicBoxStock,
    acrylicBoxPrices,
    updateOrderStatus,
    bulkUpdateOrderStatus,
    updateSpecification,
    sendOrderMessage,
    acceptRequestedTime,
    proposeAlternativeTime,
    declineRequestedTime,
    sendDispatchRiderToClient,
    verifyAndCompletePickup,
    confirmPayment,
    deleteOrder,
    clearAllOrders,
    clearAllReviews,
    updateMenuItem,
    addMenuItem,
    deleteMenuItem,
    updateDecoration,
    updateCakeFillingPrice,
    updateCakeFillingDetails,
    toggleCakeFillingAvailability,
    addCakeFilling,
    deleteCakeFilling,
    toggleAcrylicBoxStock,
    updateAcrylicBoxPrice,
    reviews,
    addReview,
    toggleApproveReview,
    setAllReviewsHomeVisibility,
    deleteReview,
    isBakeryOpen,
    toggleBakeryOpen,
    generateInvoice: createInvoiceDoc,
    setOrderPaymentPlan,
    issueFinalInvoice,
    confirmFinalBalancePayment,
    mergeOrders,
    notify,
    bakerySettings,
    updateBakerySettings,
    studioTaglines,
    updateStudioTaglines,
    faqItems,
    updateFaqItems,
    resetFaqItems,
    candleSettings,
    updateCandleSettings,
    customCakeAvailability,
    toggleCustomCategoryAvailability,
    toggleCustomShapeAvailability,
    toggleCustomFlavorAvailability,
    bookingLimits,
    updateBookingLimits,
    emailTemplates,
    updateEmailTemplates,
    authReady,
    ownerExists,
    isChefAuthenticated,
    authSessionRole,
    isRegularClientLoggedIn,
    ownerEmail,
    ownerAuthLoading,
    ownerAuthError,
    emailProviderDisabled,
    clearOwnerAuthError,
    createOwnerAccount,
    signInOwnerWithEmail,
    signInOwnerWithGoogle,
    verifyAdminSession,
    linkOwnerPassword,
    getOwnerIdToken,
    signOutOwner,
    getLoyaltyByPhone,
    activateCustomerLoyalty,
    toggleCustomerLoyalty,
    adjustCustomerLoyaltyPoints
  } = useBakery();

  const [sessionVerified, setSessionVerified] = useState(false);
  const [verifyingSession, setVerifyingSession] = useState(false);
  const [selectedOrderIdsForBulk, setSelectedOrderIdsForBulk] = useState<string[]>([]);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);
  const [recentlyUpdatedStatusIds, setRecentlyUpdatedStatusIds] = useState<Record<string, boolean>>({});
  const prevOrderStatusesRef = useRef<Record<string, OrderStatus>>({});
  const [inactivityMinutesLeft, setInactivityMinutesLeft] = useState<number>(30);
  const lastActivityAtRef = useRef<number>(Date.now());

  // Owner Authentication Lock Gate UI State
  const [authMode, setAuthMode] = useState<'create' | 'signin'>(ownerExists === false ? 'create' : 'signin');
  const [authEmailInput, setAuthEmailInput] = useState('');
  const [authPasswordInput, setAuthPasswordInput] = useState('');
  const [authConfirmPassword, setAuthConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localAuthWarning, setLocalAuthWarning] = useState<string | null>(null);

  useEffect(() => {
    if (ownerExists === false) {
      setAuthMode('create');
    } else if (ownerExists === true) {
      setAuthMode('signin');
    }
  }, [ownerExists]);

  // Reviews Add-New Form State
  const [newRevAuthor, setNewRevAuthor] = useState('');
  const [newRevTitle, setNewRevTitle] = useState('');
  const [newRevQuote, setNewRevQuote] = useState('');
  const [newRevRating, setNewRevRating] = useState<number>(5);
  const [newRevShowOnHome, setNewRevShowOnHome] = useState<boolean>(true);

  const [activeTab, setActiveTab] = useState<
    'orders' | 'calendar' | 'custom_calendar' | 'ledger' | 'menu' | 'reviews' | 'loyalty' | 'analytics' | 'settings'
  >('orders');
  const [confirmClearAllOrders, setConfirmClearAllOrders] = useState(false);
  const [clearingAllOrders, setClearingAllOrders] = useState(false);
  const [confirmClearAllReviews, setConfirmClearAllReviews] = useState(false);
  const [clearingAllReviews, setClearingAllReviews] = useState(false);
  const [sweetConfirmDraft, setSweetConfirmDraft] = useState('');
  const [loyaltySearchQuery, setLoyaltySearchQuery] = useState('');
  const [editingLoyaltyPhone, setEditingLoyaltyPhone] = useState<string | null>(null);
  const [loyaltyCustomPoints, setLoyaltyCustomPoints] = useState<number>(250);
  const [loyaltyGoalInput, setLoyaltyGoalInput] = useState<number>(1000);
  const [loyaltyRewardInput, setLoyaltyRewardInput] = useState<string>('Complimentary Box of 6 Cupcakes or ₦5,000 Off');
  const [loyaltyTierInput, setLoyaltyTierInput] = useState<string>('Silk Whisk VIP');
  const [loyaltyNoteInput, setLoyaltyNoteInput] = useState<string>('');

  // Studio Settings Draft State
  const [settingsForm, setSettingsForm] = useState<BakerySettings>(bakerySettings);
  useEffect(() => {
    setSettingsForm(bakerySettings);
  }, [bakerySettings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateBakerySettings(settingsForm);
  };

  // Editable Booking Capacity Limits Draft State
  const [limitsDraft, setLimitsDraft] = useState<BookingCapacityLimits>(bookingLimits);
  useEffect(() => {
    setLimitsDraft(bookingLimits);
  }, [bookingLimits]);

  const handleSaveLimits = (e: React.FormEvent) => {
    e.preventDefault();
    updateBookingLimits(limitsDraft);
  };

  // Customizable Email Templates Draft State
  const [templatesDraft, setTemplatesDraft] = useState<Record<EmailTemplateKey, EmailTemplateConfig>>(emailTemplates);
  const [activeEmailTemplateStatus, setActiveEmailTemplateStatus] = useState<EmailTemplateKey>('pending');
  const [focusedEmailField, setFocusedEmailField] = useState<'subject' | 'body'>('body');
  const emailSubjectInputRef = useRef<HTMLInputElement | null>(null);
  const emailBodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setTemplatesDraft(emailTemplates);
  }, [emailTemplates]);

  const handleInsertEmailToken = (token: string) => {
    const activeTpl = templatesDraft[activeEmailTemplateStatus];
    if (!activeTpl) return;
    if (focusedEmailField === 'subject') {
      const el = emailSubjectInputRef.current;
      const start = el?.selectionStart ?? activeTpl.subject.length;
      const end = el?.selectionEnd ?? activeTpl.subject.length;
      const nextSubject =
        activeTpl.subject.slice(0, start) + token + activeTpl.subject.slice(end);
      setTemplatesDraft((prev) => ({
        ...prev,
        [activeEmailTemplateStatus]: { ...activeTpl, subject: nextSubject }
      }));
    } else {
      const el = emailBodyTextareaRef.current;
      const start = el?.selectionStart ?? activeTpl.body.length;
      const end = el?.selectionEnd ?? activeTpl.body.length;
      const nextBody =
        activeTpl.body.slice(0, start) + token + activeTpl.body.slice(end);
      setTemplatesDraft((prev) => ({
        ...prev,
        [activeEmailTemplateStatus]: { ...activeTpl, body: nextBody }
      }));
    }
  };

  const handleSaveEmailTemplates = (e: React.FormEvent) => {
    e.preventDefault();
    updateEmailTemplates(templatesDraft);
  };

  // Dedicated SMTP Password & Health Check State (other SMTP fields stay hidden on server)
  const [smtpPasswordInput, setSmtpPasswordInput] = useState('');
  const [showSmtpPassword, setShowSmtpPassword] = useState(false);
  const [isApplyingSmtp, setIsApplyingSmtp] = useState(false);
  const [smtpHealth, setSmtpHealth] = useState<{
    status: 'checking' | 'ready' | 'missing' | 'error';
    valid: boolean;
    configured: boolean;
    message: string;
  }>({
    status: 'checking',
    valid: false,
    configured: false,
    message: 'Checking automatic order email status...'
  });

  // Owner login password linker (for Google-signed-in owners)
  const [ownerLoginPassInput, setOwnerLoginPassInput] = useState('');
  const [showOwnerLoginPass, setShowOwnerLoginPass] = useState(false);
  const [savingOwnerLoginPass, setSavingOwnerLoginPass] = useState(false);
  const [ownerLoginPassFeedback, setOwnerLoginPassFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const attemptedSmtpAutoSyncRef = useRef<string | null>(null);

  const checkSmtpHealth = async () => {
    if (!isChefAuthenticated) return;
    setSmtpHealth((prev) => ({
      ...prev,
      status: 'checking',
      message: 'Verifying email connection...'
    }));
    try {
      const token = await getOwnerIdToken();
      if (!token) {
        setSmtpHealth({
          status: 'error',
          valid: false,
          configured: false,
          message: 'Owner session required to verify email status.'
        });
        return;
      }
      const res = await fetch('/api/smtp-status', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = (await res.json()) as {
        configured?: boolean;
        valid?: boolean;
        status?: 'ready' | 'missing' | 'error';
        message?: string;
      };

      // If the server restarted/republished and SMTP_PASS is missing from memory,
      // silently restore from the owner-only encrypted Firestore workspace vault.
      const currentOwner = auth.currentUser;
      if (
        data.status === 'missing' &&
        currentOwner &&
        attemptedSmtpAutoSyncRef.current !== currentOwner.uid
      ) {
        attemptedSmtpAutoSyncRef.current = currentOwner.uid;
        try {
          const vaultSnap = await getDoc(
            doc(db, 'admins', currentOwner.uid, 'workspace', 'smtpSettings')
          );
          const storedPass = vaultSnap.exists()
            ? (vaultSnap.data()?.dataMap?.smtpPass as string | undefined)
            : undefined;
          if (storedPass && storedPass.trim()) {
            const syncRes = await fetch('/api/smtp-config', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
              },
              body: JSON.stringify({ smtpPass: storedPass })
            });
            const syncData = (await syncRes.json()) as {
              saved?: boolean;
              valid?: boolean;
              configured?: boolean;
              status?: 'ready' | 'missing' | 'error';
              message?: string;
            };
            if (syncRes.ok && syncData.saved && syncData.valid) {
              setSmtpHealth({
                status: 'ready',
                valid: true,
                configured: true,
                message:
                  'SMTP password auto-synced from your Owner Studio vault. Order emails are active!'
              });
              return;
            }
          }
        } catch {
          // Fall back gracefully to standard status response
        }
      }

      setSmtpHealth({
        status: data.status || (data.valid ? 'ready' : 'error'),
        valid: Boolean(data.valid),
        configured: Boolean(data.configured),
        message:
          data.message ||
          (data.valid ? 'Email alerts connected and ready.' : 'SMTP password not configured yet.')
      });
    } catch {
      setSmtpHealth({
        status: 'error',
        valid: false,
        configured: false,
        message: 'Could not reach email health service.'
      });
    }
  };

  useEffect(() => {
    if (authReady && isChefAuthenticated && sessionVerified) {
      void checkSmtpHealth();
    }
  }, [authReady, isChefAuthenticated, sessionVerified]);

  useEffect(() => {
    let active = true;
    const clearSensitiveAdminFields = () => {
      setSmtpPasswordInput('');
      setShowSmtpPassword(false);
      setOwnerLoginPassInput('');
      setShowOwnerLoginPass(false);
      setAuthPasswordInput('');
      setAuthConfirmPassword('');
      setLocalPrivateNotes('');
      setBakerReplyText('');
      setSelectedOrderId('');
      setSelectedOrderIdsForBulk([]);
      setDocModalOrder(null);
      setReceiptModalOrder(null);
      setInspoModalState(null);
    };

    const runVerification = async () => {
      if (!authReady) return;
      if (isRegularClientLoggedIn) {
        setSessionVerified(false);
        clearSensitiveAdminFields();
        setAuthEmailInput('');
        setCurrentTab('home');
        return;
      }
      if (!isChefAuthenticated) {
        setSessionVerified(false);
        clearSensitiveAdminFields();
        return;
      }
      setVerifyingSession(true);
      try {
        const verified = await verifyAdminSession();
        if (active) {
          setSessionVerified(verified);
          if (!verified) {
            clearSensitiveAdminFields();
          }
        }
      } finally {
        if (active) setVerifyingSession(false);
      }
    };
    void runVerification();
    return () => {
      active = false;
    };
  }, [authReady, isChefAuthenticated, isRegularClientLoggedIn]);

  // Auto-lock / sign out Owner Dashboard after 30 minutes of inactivity
  useEffect(() => {
    const isActiveAdminSession =
      authReady &&
      isChefAuthenticated &&
      authSessionRole === 'owner' &&
      sessionVerified &&
      !isRegularClientLoggedIn;

    if (!isActiveAdminSession) return;

    lastActivityAtRef.current = Date.now();
    setInactivityMinutesLeft(30);
    let lastTouchUpdate = 0;

    const recordActivity = () => {
      const now = Date.now();
      if (now - lastTouchUpdate < 5000) return;
      lastTouchUpdate = now;
      lastActivityAtRef.current = now;
      setInactivityMinutesLeft(30);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const elapsed = Date.now() - lastActivityAtRef.current;
        if (elapsed < ADMIN_INACTIVITY_TIMEOUT_MS) {
          setInactivityMinutesLeft(Math.max(1, Math.ceil((ADMIN_INACTIVITY_TIMEOUT_MS - elapsed) / 60000)));
        }
      }
    };

    const activityEvents: (keyof WindowEventMap)[] = [
      'mousemove',
      'mousedown',
      'keydown',
      'scroll',
      'touchstart',
      'click'
    ];
    activityEvents.forEach((ev) => window.addEventListener(ev, recordActivity, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const idleInterval = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityAtRef.current;
      if (elapsed >= ADMIN_INACTIVITY_TIMEOUT_MS) {
        window.clearInterval(idleInterval);
        setSmtpPasswordInput('');
        setShowSmtpPassword(false);
        setOwnerLoginPassInput('');
        setShowOwnerLoginPass(false);
        setAuthPasswordInput('');
        setAuthConfirmPassword('');
        setLocalPrivateNotes('');
        setBakerReplyText('');
        setSelectedOrderId('');
        setSelectedOrderIdsForBulk([]);
        setDocModalOrder(null);
        setReceiptModalOrder(null);
        setInspoModalState(null);
        setSessionVerified(false);
        void signOutOwner().then(() => {
          notify('Owner Dashboard automatically locked after 30 minutes of inactivity.', 'info');
        });
        return;
      }
      const minsLeft = Math.max(1, Math.ceil((ADMIN_INACTIVITY_TIMEOUT_MS - elapsed) / 60000));
      setInactivityMinutesLeft((prev) => (prev !== minsLeft ? minsLeft : prev));
    }, 15000);

    return () => {
      window.clearInterval(idleInterval);
      activityEvents.forEach((ev) => window.removeEventListener(ev, recordActivity));
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [authReady, isChefAuthenticated, authSessionRole, sessionVerified, isRegularClientLoggedIn]);

  // Detect order status transitions to trigger subtle status-tag feedback animations
  useEffect(() => {
    const prevMap = prevOrderStatusesRef.current;
    const changedIds: string[] = [];

    if (Object.keys(prevMap).length > 0) {
      orders.forEach((ord) => {
        if (prevMap[ord.id] && prevMap[ord.id] !== ord.status) {
          changedIds.push(ord.id);
        }
      });
    }

    const nextMap: Record<string, OrderStatus> = {};
    orders.forEach((ord) => {
      nextMap[ord.id] = ord.status;
    });
    prevOrderStatusesRef.current = nextMap;

    if (changedIds.length > 0) {
      setRecentlyUpdatedStatusIds((prev) => {
        const copy = { ...prev };
        changedIds.forEach((id) => {
          copy[id] = true;
        });
        return copy;
      });
      const timer = window.setTimeout(() => {
        setRecentlyUpdatedStatusIds((prev) => {
          const copy = { ...prev };
          changedIds.forEach((id) => {
            delete copy[id];
          });
          return copy;
        });
      }, 1400);
      return () => window.clearTimeout(timer);
    }
  }, [orders]);

  const handleApplySmtpPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!smtpPasswordInput.trim()) {
      notify('Enter your 16-character Google App Password first.', 'warning');
      return;
    }
    setIsApplyingSmtp(true);
    try {
      const token = await getOwnerIdToken();
      if (!token) {
        notify('Owner authentication expired. Please unlock dashboard again.', 'warning');
        return;
      }
      const res = await fetch('/api/smtp-config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ smtpPass: smtpPasswordInput })
      });
      const data = (await res.json()) as {
        saved?: boolean;
        valid?: boolean;
        configured?: boolean;
        status?: 'ready' | 'missing' | 'error';
        message?: string;
      };
      setSmtpHealth({
        status: data.status || (data.valid ? 'ready' : 'error'),
        valid: Boolean(data.valid),
        configured: Boolean(data.configured),
        message: data.message || (data.saved ? 'SMTP email alerts active!' : 'Invalid SMTP password.')
      });
      if (data.saved && data.valid) {
        const normalizedPass = smtpPasswordInput.replace(/\s+/g, '');
        if (auth.currentUser && normalizedPass) {
          try {
            await setDoc(
              doc(db, 'admins', auth.currentUser.uid, 'workspace', 'smtpSettings'),
              {
                ownerUid: auth.currentUser.uid,
                key: 'smtpSettings',
                dataMap: { smtpPass: normalizedPass },
                updatedAt: serverTimestamp()
              }
            );
          } catch {
            // Non-fatal: active session SMTP still works even if vault backup write fails
          }
        }
        setSmtpPasswordInput('');
        setShowSmtpPassword(false);
        notify('Order email password verified and saved to your Owner Studio vault!', 'success');
      } else {
        notify(data.message || 'SMTP verification failed.', 'warning');
      }
    } catch {
      setSmtpHealth({
        status: 'error',
        valid: false,
        configured: false,
        message: 'Network error while updating SMTP password.'
      });
      notify('Unable to save SMTP password right now.', 'warning');
    } finally {
      setIsApplyingSmtp(false);
    }
  };

  const handleLinkOwnerLoginPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingOwnerLoginPass(true);
    setOwnerLoginPassFeedback(null);
    try {
      const result = await linkOwnerPassword(ownerLoginPassInput);
      setOwnerLoginPassFeedback({ ok: result.success, text: result.message });
      if (result.success) {
        setOwnerLoginPassInput('');
        setShowOwnerLoginPass(false);
      }
    } finally {
      setSavingOwnerLoginPass(false);
    }
  };

  // Selected Order for Inspector (defaults to most recent order)
  const [selectedOrderId, setSelectedOrderId] = useState<string>(() => {
    const sorted = [...orders].sort(
      (a, b) =>
        new Date(b.createdAt || b.scheduledDate || 0).getTime() -
        new Date(a.createdAt || a.scheduledDate || 0).getTime()
    );
    return sorted[0]?.id || '';
  });
  const userClearedOrderRef = useRef(false);
  const selectedOrder = orders.find((o) => o.id === selectedOrderId) || null;

  // Order Filter & Sort state (default most recent first)
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'baked' | 'custom' | 'joint'>('all');
  const [orderWorkflowTab, setOrderWorkflowTab] = useState<
    'all' | 'in_progress' | 'completed' | 'cancelled' | 'future_booked' | 'rush_24h'
  >('all');
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [orderSortBy, setOrderSortBy] = useState<'most_recent' | 'oldest' | 'scheduled_soonest'>('most_recent');
  const [dateRangePreset, setDateRangePreset] = useState<
    'all' | 'this_week' | 'this_month' | 'last_quarter' | 'custom'
  >('all');
  const [dateRangeStart, setDateRangeStart] = useState('');
  const [dateRangeEnd, setDateRangeEnd] = useState('');
  const [inspectorSplitStage, setInspectorSplitStage] = useState<'initial' | 'final'>('initial');

  // Order Details Form State (synced to selectedOrder)
  const [localStatus, setLocalStatus] = useState<OrderStatus>(selectedOrder?.status || 'pending');
  const [localDeliveryFee, setLocalDeliveryFee] = useState<number>(selectedOrder?.deliveryFee || 0);
  const [localDispatchRider, setLocalDispatchRider] = useState<string>(selectedOrder?.dispatchRiderPhone || '');
  const [localCourierFeeNote, setLocalCourierFeeNote] = useState<string>(
    selectedOrder?.courierFeeNote ||
      'Dispatch courier service charge depends on your location and is settled independently with the rider.'
  );
  const [pickupCodeInput, setPickupCodeInput] = useState<string>('');
  const [pickupVerifyFeedback, setPickupVerifyFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [localPrivateNotes, setLocalPrivateNotes] = useState<string>(selectedOrder?.privateNotes || '');
  const [localCustomerEmail, setLocalCustomerEmail] = useState<string>(selectedOrder?.customerEmail || '');

  // Specification Builder state
  const [baseCakeCost, setBaseCakeCost] = useState<number>(20000);
  const [specLines, setSpecLines] = useState<SpecificationLineItem[]>(() => selectedOrder?.specification?.lineItems || []);
  const [specClientNotes, setSpecClientNotes] = useState<string>(
    selectedOrder?.specification?.clientNotes || 'Freshly baked and chilled prior to dispatch. Handled with care.'
  );

  // Baker Chat Reply
  const [bakerReplyText, setBakerReplyText] = useState('');

  // Owner Requested Delivery/Collection Time Decision State
  const [proposedTimeInput, setProposedTimeInput] = useState<string>('');
  const [timeResponseChannel, setTimeResponseChannel] = useState<'thread' | 'whatsapp' | 'social'>('thread');
  const [activeTimeShareDraft, setActiveTimeShareDraft] = useState<{
    channel: 'thread' | 'whatsapp' | 'social';
    text: string;
  } | null>(null);

  // Modals
  const [docModalOrder, setDocModalOrder] = useState<Order | null>(null);
  const [docModalStage, setDocModalStage] = useState<'auto' | InvoiceStage>('auto');
  const [receiptModalOrder, setReceiptModalOrder] = useState<Order | null>(null);
  const [receiptModalStage, setReceiptModalStage] = useState<'auto' | InvoiceStage>('auto');
  const [inspoModalState, setInspoModalState] = useState<{
    orderNumber: string;
    photos: OrderInspoPhotoEntry[];
    initialIndex: number;
  } | null>(null);

  const openInspoViewer = (
    orderNumber: string,
    photos: OrderInspoPhotoEntry[],
    initialIndex = 0
  ) => {
    if (photos.length === 0) return;
    setInspoModalState({ orderNumber, photos, initialIndex });
  };

  const handleSaveSingleInspo = async (
    url: string,
    orderNumber: string,
    index: number
  ) => {
    const res = await saveImageFile(url, `${orderNumber}-inspo-${index + 1}`);
    if (res === 'downloaded') {
      notify(`Saved inspo picture #${index + 1} from ${orderNumber}.`, 'success');
    } else if (res === 'shared') {
      notify('Opened Save Image / Share sheet for your device.', 'info');
    } else {
      notify('Could not save this inspo picture.', 'warning');
    }
  };

  const handleSaveAllOrderInspo = async (
    photos: { url: string }[],
    orderNumber: string
  ) => {
    if (photos.length === 0) return;
    const saved = await saveMultipleImageFiles(photos, `${orderNumber}-inspo`);
    if (saved > 0) {
      notify(`Saved ${saved} inspo picture${saved > 1 ? 's' : ''} from ${orderNumber}.`, 'success');
    } else {
      notify('Could not save inspo pictures.', 'warning');
    }
  };

  const [showMergeModal, setShowMergeModal] = useState(false);
  const [mergeTargetId, setMergeTargetId] = useState('');
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [newProdCategory, setNewProdCategory] = useState('Snacks');
  const [newProdPrice, setNewProdPrice] = useState(3500);
  const [newProdDesc, setNewProdDesc] = useState('');
  const [newProdFlavors, setNewProdFlavors] = useState('');

  // Inline Flavor Editor state (inside product accordion)
  const [newFlavorName, setNewFlavorName] = useState('');
  const [newFlavorPrice, setNewFlavorPrice] = useState<number>(1500);

  // New Filling state (Section 9)
  const [newFillingName, setNewFillingName] = useState('');
  const [newFillingPrice, setNewFillingPrice] = useState<number>(1500);
  const [newFillingDesc, setNewFillingDesc] = useState('');
  const [newFillingPairings, setNewFillingPairings] = useState('Vanilla, Chocolate');

  // Accordion & Inline Confirm Delete states (replaces window.confirm)
  const [expandedItemId, setExpandedItemId] = useState<string | null>('item_mini_pies');
  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState<string | null>(null);
  const [confirmDeleteReviewId, setConfirmDeleteReviewId] = useState<string | null>(null);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);

  // Plain cakes & cake loaf price matrix inspector controls
  const [adminPlainFlavor, setAdminPlainFlavor] = useState<string>('Vanilla');
  const [adminPlainShape, setAdminPlainShape] = useState<'Circle' | 'Square'>('Circle');
  const [adminLoafFlavor, setAdminLoafFlavor] = useState<string>('Vanilla');

  // Sync local form whenever selected order changes
  useEffect(() => {
    if (!selectedOrder) return;
    setLocalStatus(selectedOrder.status);
    setLocalDeliveryFee(selectedOrder.deliveryFee || 0);
    setLocalDispatchRider(selectedOrder.dispatchRiderPhone || '');
    setLocalCourierFeeNote(
      selectedOrder.courierFeeNote ||
        'Dispatch courier service charge depends on your location and is settled independently with the rider.'
    );
    setPickupCodeInput('');
    setPickupVerifyFeedback(null);
    setLocalPrivateNotes(selectedOrder.privateNotes || '');
    setLocalCustomerEmail(selectedOrder.customerEmail || '');
    setProposedTimeInput(selectedOrder.proposedTimeLabel || '');
    setTimeResponseChannel(selectedOrder.dispatchChannelPreference || 'thread');
    setActiveTimeShareDraft(null);
    const selectedBk = getOrderPaymentBreakdown(selectedOrder);
    setInspectorSplitStage(selectedBk.isAwaitingFinalInvoice ? 'final' : 'initial');

    const existingSpec = selectedOrder.specification;
    const hasCustomSavedSpec = Boolean(
      existingSpec?.lineItems?.length &&
        (selectedOrder.specificationGenerated ||
          existingSpec.totalAmount > 0 ||
          existingSpec.lineItems.length > 1)
    );

    if (hasCustomSavedSpec && existingSpec) {
      setSpecLines(existingSpec.lineItems);
      setBaseCakeCost(existingSpec.lineItems[0]?.amount || 0);
      setSpecClientNotes(existingSpec.clientNotes || 'Freshly baked and chilled prior to dispatch.');
    } else {
      const built = buildDefaultCustomSpecLines(
        selectedOrder,
        cakeFillings,
        decorations,
        acrylicBoxPrices
      );
      setSpecLines(built.lines);
      setBaseCakeCost(built.baseCost);
      setSpecClientNotes(
        existingSpec?.clientNotes || 'Freshly baked and chilled prior to dispatch. Handled with care.'
      );
    }

    const schedLabel = (() => {
      try {
        const d = new Date(selectedOrder.scheduledDate);
        if (!isNaN(d.getTime())) {
          return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
        }
      } catch {}
      return selectedOrder.scheduledDate;
    })();
    const channelLabel =
      selectedOrder.dispatchChannelPreference === 'whatsapp'
        ? 'WhatsApp'
        : selectedOrder.dispatchChannelPreference === 'social'
        ? `${selectedOrder.customerSocialPlatform || 'Social Media'}${selectedOrder.customerSocial ? ` (${selectedOrder.customerSocial})` : ''}`
        : "Bakers' Thread";
    if (selectedOrder.fulfillmentMethod === 'pickup') {
      setSweetConfirmDraft(
        `Hello buttercup! Your pre-order (${selectedOrder.orderNumber}) has been confirmed and warmly scheduled for ${schedLabel}. On your pickup day, I’ll lovingly send you our dispatch contact number, exact studio location details, and your pickup verification code via ${channelLabel}. Thank you so much for choosing us! 💛`
      );
    } else {
      setSweetConfirmDraft(
        `Hello buttercup! Your pre-order (${selectedOrder.orderNumber}) has been confirmed and lovingly scheduled for ${schedLabel}. On the day of delivery, I’ll send your dispatch rider’s number straight to you via ${channelLabel}. Thank you so much for choosing us! 💛`
      );
    }
  }, [selectedOrder?.id, selectedOrder?.status]);

  const handleSelectOrder = (ord: Order) => {
    userClearedOrderRef.current = false;
    setSelectedOrderId(ord.id);
  };

  const handleToggleBulkOrder = (orderId: string) => {
    setSelectedOrderIdsForBulk((prev) =>
      prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]
    );
  };

  // Save Order Status & Logistics (also persists edited specLines & specTotal for Custom/Joint orders)
  const handleSaveOrderLogistics = () => {
    if (!selectedOrder) return;
    const isCustomOrJointOrd =
      selectedOrder.orderCategory === 'custom_cake' ||
      selectedOrder.orderCategory === 'joint' ||
      selectedOrder.items.some((i) => i.type === 'custom_cake');
    updateOrderStatus(selectedOrder.id, localStatus, {
      deliveryFee: localDeliveryFee,
      dispatchRiderPhone: localDispatchRider,
      courierFeeNote: localCourierFeeNote,
      privateNotes: localPrivateNotes,
      customerEmail: localCustomerEmail,
      ...(isCustomOrJointOrd
        ? {
            specificationLines: specLines,
            specificationTotal: specTotal,
            specificationNotes: specClientNotes
          }
        : {})
    });
  };

  const handleSendRiderToThread = () => {
    if (!selectedOrder || !localDispatchRider.trim()) {
      notify('Enter a dispatch rider phone number first.', 'warning');
      return;
    }
    sendDispatchRiderToClient(selectedOrder.id, localDispatchRider, localCourierFeeNote);
  };

  const handleVerifyPickupCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    const res = verifyAndCompletePickup(selectedOrder.id, pickupCodeInput);
    setPickupVerifyFeedback({ ok: res.success, text: res.message });
    if (res.success) {
      setPickupCodeInput('');
      setLocalStatus('completed');
    }
  };

  // Base cake cost updater on first line
  const handleBaseCostChange = (val: number) => {
    const clean = Math.max(0, val || 0);
    setBaseCakeCost(clean);
    setSpecLines((prev) => {
      if (prev.length === 0) {
        return [{ id: 'line_base', description: `${selectedOrder?.items[0]?.name || 'Custom Cake'} Base Craft`, amount: clean }];
      }
      return prev.map((line, i) => (i === 0 ? { ...line, amount: clean } : line));
    });
  };

  // Toggle extra charge checkboxes inside specLines
  const toggleExtraCharge = (charge: { id: string; label: string; amount: number }) => {
    setSpecLines((prev) => {
      const exists = prev.some((l) => l.id === charge.id);
      if (exists) {
        return prev.filter((l) => l.id !== charge.id);
      }
      return [...prev, { id: charge.id, description: charge.label, amount: charge.amount }];
    });
  };

  const handleAddSpecLine = () => {
    setSpecLines([
      ...specLines,
      {
        id: 'line_' + Date.now(),
        description: 'Artisanal Decoration / Custom Add-on',
        amount: 2500
      }
    ]);
  };

  const handleRemoveSpecLine = (id: string) => {
    setSpecLines(specLines.filter((l) => l.id !== id));
  };

  const handleUpdateSpecLine = (id: string, desc: string, amount: number) => {
    setSpecLines(specLines.map((l) => (l.id === id ? { ...l, description: desc, amount } : l)));
  };

  const specTotal = specLines.reduce((sum, l) => sum + (l.amount || 0), 0);

  const handleUpdateAndResendSpec = () => {
    if (!selectedOrder) return;
    updateSpecification(
      selectedOrder.id,
      {
        lineItems: specLines,
        totalAmount: specTotal,
        clientNotes: specClientNotes
      },
      {
        customerEmail: localCustomerEmail,
        deliveryFee: localDeliveryFee
      }
    );
    notify(`Specification updated to ₦${specTotal.toLocaleString()} and sent to ${selectedOrder.customerName}!`, 'success');
  };

  const handleAutoPopulateSpecFromCatalog = () => {
    if (!selectedOrder) return;
    const built = buildDefaultCustomSpecLines(
      selectedOrder,
      cakeFillings,
      decorations,
      acrylicBoxPrices,
      baseCakeCost
    );
    setSpecLines(built.lines);
    notify('Itemized Flavors, Fillings & Specialty Decorations prices loaded from catalog.', 'success');
  };

  const handlePrintCurrentSpecSheet = () => {
    if (!selectedOrder) return;
    const previewSpec = {
      id: selectedOrder.specification?.id || 'spec_preview_' + Date.now(),
      orderId: selectedOrder.id,
      createdAt: selectedOrder.specification?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lineItems: specLines,
      totalAmount: specTotal,
      clientNotes: specClientNotes,
      agreedByClient: Boolean(selectedOrder.specification?.agreedByClient),
      agreedAt: selectedOrder.specification?.agreedAt,
      selectedPaymentPlan: selectedOrder.specification?.selectedPaymentPlan
    };
    setReceiptModalOrder({
      ...selectedOrder,
      subtotal: specTotal,
      deliveryFee: localDeliveryFee,
      total: specTotal + (selectedOrder.rushFee || 0) + localDeliveryFee,
      specification: previewSpec,
      specificationGenerated: true
    });
  };

  const buildLiveOrderSnapshotForPdf = (ord: Order): Order => {
    const isCustomOrJointOrd =
      ord.orderCategory === 'custom_cake' ||
      ord.orderCategory === 'joint' ||
      ord.items.some((i) => i.type === 'custom_cake');
    if (!isCustomOrJointOrd) return ord;

    const existingSpec = ord.specification;
    const liveSpec = {
      id: existingSpec?.id || `spec_${ord.id}`,
      orderId: ord.id,
      createdAt: existingSpec?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lineItems: specLines,
      totalAmount: specTotal,
      clientNotes: specClientNotes,
      agreedByClient: Boolean(existingSpec?.agreedByClient),
      agreedAt: existingSpec?.agreedAt,
      selectedPaymentPlan: existingSpec?.selectedPaymentPlan
    };
    return {
      ...ord,
      subtotal: specTotal,
      deliveryFee: localDeliveryFee,
      total: specTotal + (ord.rushFee || 0) + localDeliveryFee,
      specification: liveSpec,
      specificationGenerated: true
    };
  };

  const handleSendOrderPdfToClientPlatform = async (
    docKind: 'specification' | 'invoice',
    stageOverride: 'auto' | InvoiceStage = 'auto'
  ) => {
    if (!selectedOrder) return;
    const bk = getOrderPaymentBreakdown(selectedOrder);
    const snapshot = buildLiveOrderSnapshotForPdf(selectedOrder);

    if (docKind === 'specification') {
      handleUpdateAndResendSpec();
    } else if (!bk.isBakedGoodsOnly) {
      if (bk.isSplitPayment && stageOverride === 'final') {
        issueFinalInvoice(selectedOrder.id);
      } else {
        createInvoiceDoc(selectedOrder.id, bk.category === 'joint');
      }
    }

    const effectiveStage: 'auto' | InvoiceStage =
      docKind === 'invoice' && stageOverride === 'auto' && bk.isSplitPayment
        ? inspectorSplitStage
        : stageOverride;

    const channelTarget =
      selectedOrder.dispatchChannelPreference === 'whatsapp'
        ? 'WhatsApp'
        : selectedOrder.dispatchChannelPreference === 'social'
        ? selectedOrder.customerSocialPlatform || 'Social Media'
        : "Client's Channel";

    const res = await shareOrDownloadOrderPdf(
      snapshot,
      docKind,
      bakerySettings,
      effectiveStage,
      {
        menuItems,
        cakeFillings,
        decorations
      }
    );

    if (res.outcome === 'shared') {
      notify(
        `PDF (${res.filename}) ready — select ${channelTarget} in your share sheet to send to ${selectedOrder.customerName}!`,
        'success'
      );
    } else if (res.outcome === 'downloaded') {
      notify(
        `PDF saved (${res.filename}) — attach & send it straight to ${selectedOrder.customerName} on ${channelTarget}.`,
        'success'
      );
    }
  };

  const handleUpdateMenuPriceKey = (itemId: string, key: string, val: number) => {
    const item = menuItems.find((m) => m.id === itemId);
    if (!item) return;
    const clean = Math.max(0, val || 0);
    updateMenuItem({
      ...item,
      priceMatrix: {
        ...(item.priceMatrix || {}),
        [key]: clean
      }
    });
  };

  const handleUpdateFlavorDescription = (itemId: string, flavorKey: string, descText: string) => {
    const item = menuItems.find((m) => m.id === itemId);
    if (!item) return;
    updateMenuItem({
      ...item,
      flavorDescriptions: {
        ...(item.flavorDescriptions || {}),
        [flavorKey]: descText
      }
    });
  };

  const handleUpdateOptionDescription = (itemId: string, optionKey: string, descText: string) => {
    const item = menuItems.find((m) => m.id === itemId);
    if (!item) return;
    updateMenuItem({
      ...item,
      optionDescriptions: {
        ...(item.optionDescriptions || {}),
        [optionKey]: descText
      }
    });
  };

  const handleToggleOptionAvail = (itemId: string, keys: string[], nextVal: boolean) => {
    const item = menuItems.find((m) => m.id === itemId);
    if (!item) return;
    const patch: Record<string, boolean> = { ...(item.optionAvailability || {}) };
    keys.forEach((k) => {
      patch[k] = nextVal;
    });
    updateMenuItem({ ...item, optionAvailability: patch });
  };

  const handleUpdateMiniPiePrice = (key: string, val: number) => {
    handleUpdateMenuPriceKey('item_mini_pies', key, val);
  };

  const handleSendBakerReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bakerReplyText.trim() || !selectedOrder) return;
    sendOrderMessage(selectedOrder.id, bakerReplyText, 'baker', 'Chef Mima');
    setBakerReplyText('');
  };

  // 4 WhatsApp Quick Workflow Replies (Strictly blocks Spec #2 until Chef taps Generate & Send Specification)
  const sendWorkflowQuickReply = (stepNum: 1 | 2 | 3 | 4) => {
    if (!selectedOrder) return;
    const isCustomOrJointOrd =
      selectedOrder.orderCategory === 'custom_cake' ||
      selectedOrder.orderCategory === 'joint' ||
      selectedOrder.items.some((i) => i.type === 'custom_cake');
    if (stepNum === 2 && isCustomOrJointOrd && !selectedOrder.specificationGenerated) {
      notify('Tap "Generate & Send Specification" first before sending specification pricing to the client.', 'warning');
      return;
    }
    const templates: Record<number, string> = {
      1: `Hello ${selectedOrder.customerName}! Your order #${selectedOrder.orderNumber} is currently Pending Review with Chef Mima. We will send your itemized specification shortly!`,
      2: `Hello ${selectedOrder.customerName}! Your cake specification & pricing (₦${(selectedOrder.specification?.totalAmount || specTotal).toLocaleString()}) for #${selectedOrder.orderNumber} is now live in your Order Tracker. Tap "Agreed to Price" to proceed!`,
      3: `Hello ${selectedOrder.customerName}! Official payment instructions for #${selectedOrder.orderNumber}: Bank: ${bakerySettings.bankName} · Account: ${bakerySettings.accountNumber} · Name: ${bakerySettings.accountName}. Total: ₦${selectedOrder.total.toLocaleString()}. Upload receipt on Order Tracker once sent!`,
      4: `Order Secured! Thank you ${selectedOrder.customerName}! Your payment for #${selectedOrder.orderNumber} has been confirmed and your baking slot for ${selectedOrder.scheduledDate} is officially locked in.`
    };
    const msg = templates[stepNum];
    sendOrderMessage(selectedOrder.id, msg, 'baker', 'Chef Mima');
    setBakerReplyText(msg);
    notify(`Workflow stage ${stepNum} update posted to order thread & copied to reply bar.`, 'success');
  };

  const handleConfirmMerge = () => {
    if (!selectedOrder || !mergeTargetId) return;
    mergeOrders(selectedOrder.id, mergeTargetId);
    setShowMergeModal(false);
    setMergeTargetId('');
  };

  const resolveFlavorPriceKey = (item: typeof menuItems[number], fl: string): string => {
    const slug = fl.toLowerCase().replace(/[^a-z0-9]/g, '_');
    if (item.id === 'item_mini_banana_bread') {
      const bbAliases: Record<string, string> = {
        'classic': 'classic',
        'oreo': 'oreo',
        'coconut': 'coconut',
        'white choco.': 'white_choco',
        'white chocolate': 'white_choco',
        'triple choco.': 'triple_choco',
        'triple chocolate': 'triple_choco',
        'mixed nuts': 'mixed_nuts'
      };
      return bbAliases[fl.toLowerCase()] || (item.priceMatrix?.[slug] !== undefined ? slug : fl);
    }
    if (item.id === 'item_cake_slices') {
      const sliceAliases: Record<string, string> = {
        'chocolate slice': 'choco_slice',
        'red velvet slice': 'red_velvet_slice',
        'cookies n cream slice': 'cookies_cream_slice'
      };
      return sliceAliases[fl.toLowerCase()] || (item.priceMatrix?.[slug] !== undefined ? slug : fl);
    }
    if (item.id === 'item_cake_tubs') {
      const tubAliases: Record<string, string> = {
        'chocolate tub': 'choco_tub',
        'red velvet tub': 'red_velvet_tub',
        'cookies n cream tub': 'cookies_cream_tub'
      };
      return tubAliases[fl.toLowerCase()] || (item.priceMatrix?.[slug] !== undefined ? slug : fl);
    }
    if (item.id === 'item_cupcakes') {
      return `flavor_${fl}`;
    }
    if (item.id === 'item_plain_cakes') {
      return `Circle · 8 · ${fl}`;
    }
    if (item.id === 'item_cake_loaf') {
      return `6 · ${fl}`;
    }
    return fl;
  };

  const resolveFlavorPriceValue = (item: typeof menuItems[number], fl: string): number => {
    const key = resolveFlavorPriceKey(item, fl);
    const slug = fl.toLowerCase().replace(/[^a-z0-9]/g, '_');
    if (item.priceMatrix?.[key] !== undefined) return item.priceMatrix[key];
    if (item.priceMatrix?.[fl] !== undefined) return item.priceMatrix[fl];
    if (item.priceMatrix?.[slug] !== undefined) return item.priceMatrix[slug];
    if (item.id === 'item_mini_banana_bread') {
      return BANANA_BREAD_FLAVORS.find((b) => b.id === key || b.name.toLowerCase() === fl.toLowerCase())?.pricePerLoaf ?? 1500;
    }
    if (item.id === 'item_cake_slices') {
      return CAKE_SLICE_FLAVORS.find((s) => s.id === key || s.name.toLowerCase() === fl.toLowerCase())?.price ?? 2800;
    }
    if (item.id === 'item_cake_tubs') {
      return CAKE_TUB_FLAVORS.find((t) => t.id === key || t.name.toLowerCase() === fl.toLowerCase())?.price ?? 3500;
    }
    if (item.id === 'item_plain_cakes') {
      return getPlainCakePrice(8, fl, 'Circle');
    }
    if (item.id === 'item_cake_loaf') {
      return getCakeLoafPrice(6, fl);
    }
    if (item.id === 'item_cupcakes') {
      return 0;
    }
    return item.basePrice ?? 0;
  };

  const handleAddFlavorToProduct = (itemId: string) => {
    const cleanName = newFlavorName.trim();
    if (!cleanName) {
      notify('Enter a flavor name first.', 'warning');
      return;
    }
    const item = menuItems.find((m) => m.id === itemId);
    if (!item) return;
    const existing = item.flavorOptions || [];
    if (existing.some((f) => f.toLowerCase() === cleanName.toLowerCase())) {
      notify(`"${cleanName}" already exists on ${item.name}.`, 'warning');
      return;
    }
    const priceKey = resolveFlavorPriceKey(item, cleanName);
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const cleanPrice = Math.max(0, newFlavorPrice || 0);
    const extraMatrix: Record<string, number> =
      itemId === 'item_cake_loaf'
        ? {
            [`6 · ${cleanName}`]: cleanPrice,
            [`7 · ${cleanName}`]: cleanPrice + 2000,
            [`8 · ${cleanName}`]: cleanPrice + 4000
          }
        : { [priceKey]: cleanPrice };
    const extraAvail: Record<string, boolean> =
      itemId === 'item_cake_loaf'
        ? {
            [`6 · ${cleanName}`]: true,
            [`7 · ${cleanName}`]: true,
            [`8 · ${cleanName}`]: true
          }
        : {};
    updateMenuItem({
      ...item,
      flavorOptions: [...existing, cleanName],
      optionAvailability: {
        ...(item.optionAvailability || {}),
        [cleanName]: true,
        [slug]: true,
        [priceKey]: true,
        ...extraAvail
      },
      priceMatrix: {
        ...(item.priceMatrix || {}),
        ...extraMatrix
      }
    });
    setNewFlavorName('');
    notify(`Added "${cleanName}" (₦${cleanPrice.toLocaleString()}) to ${item.name}!`, 'success');
  };

  const handleDiscontinueFlavor = (itemId: string, flavorName: string) => {
    const item = menuItems.find((m) => m.id === itemId);
    if (!item) return;
    const nextFlavors = (item.flavorOptions || []).filter((f) => f !== flavorName);
    updateMenuItem({
      ...item,
      flavorOptions: nextFlavors
    });
    notify(`Discontinued "${flavorName}" from ${item.name}.`, 'info');
  };

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProdName.trim()) return;
    const parsedFlavors = newProdFlavors
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const optionAvailability: Record<string, boolean> = {};
    const priceMatrix: Record<string, number> = {};
    parsedFlavors.forEach((fl) => {
      optionAvailability[fl] = true;
      priceMatrix[fl] = newProdPrice;
    });
    addMenuItem({
      id: 'item_custom_' + Date.now(),
      name: newProdName.trim(),
      category: newProdCategory,
      description: newProdDesc.trim() || 'Freshly handcrafted bakehouse special.',
      available: true,
      availability: true,
      stockOnHand: null,
      lowStockAlert: 5,
      basePrice: newProdPrice,
      flavorOptions: parsedFlavors.length > 0 ? parsedFlavors : undefined,
      optionAvailability: parsedFlavors.length > 0 ? optionAvailability : undefined,
      priceMatrix: parsedFlavors.length > 0 ? priceMatrix : undefined
    });
    notify(`Added "${newProdName.trim()}" to studio menu!`, 'success');
    setNewProdName('');
    setNewProdDesc('');
    setNewProdFlavors('');
    setShowAddProductModal(false);
  };

  const handleCreateFilling = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFillingName.trim()) {
      notify('Enter a filling name first.', 'warning');
      return;
    }
    const pairings = newFillingPairings
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    addCakeFilling({
      name: newFillingName.trim(),
      price: Math.max(0, newFillingPrice || 0),
      description: newFillingDesc.trim() || 'Chef Mima signature artisan cake filling.',
      bestPairingFlavors: pairings.length > 0 ? pairings : ['Vanilla', 'Chocolate']
    });
    setNewFillingName('');
    setNewFillingDesc('');
    setNewFillingPrice(1500);
  };

  // Quick stats
  const getEffectiveOrderTotal = (o: Order): number => {
    const specPlusFees =
      (o.specification?.totalAmount || o.subtotal || 0) + (o.rushFee || 0) + (o.deliveryFee || 0);
    return Math.max(o.total || 0, specPlusFees);
  };
  const rushOrders = orders.filter(
    (o) => o.isPriorityRush && o.status !== 'completed' && o.status !== 'cancelled'
  );
  const pendingSpecs = orders.filter((o) => o.status === 'pending' || o.status === 'negotiation');
  const totalRevenue = orders.reduce((sum, o) => sum + getEffectiveOrderTotal(o), 0);

  const formatDateInputLocal = (date: Date): string => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const applyDateRangePreset = (
    preset: 'all' | 'this_week' | 'this_month' | 'last_quarter'
  ) => {
    setDateRangePreset(preset);
    const now = new Date();
    if (preset === 'all') {
      setDateRangeStart('');
      setDateRangeEnd('');
      return;
    }
    if (preset === 'this_week') {
      const mondayOffset = (now.getDay() + 6) % 7;
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset);
      const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
      setDateRangeStart(formatDateInputLocal(start));
      setDateRangeEnd(formatDateInputLocal(end));
      return;
    }
    if (preset === 'this_month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      setDateRangeStart(formatDateInputLocal(start));
      setDateRangeEnd(formatDateInputLocal(end));
      return;
    }
    // last_quarter (rolling 90 days up to today)
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 89);
    setDateRangeStart(formatDateInputLocal(start));
    setDateRangeEnd(formatDateInputLocal(now));
  };

  const dateFilteredOrders = orders.filter((ord) => {
    if (!dateRangeStart && !dateRangeEnd) return true;
    const rawDate = ord.createdAt || ord.scheduledDate;
    if (!rawDate) return false;
    const parsed = new Date(rawDate);
    if (isNaN(parsed.getTime())) return false;
    const timestamp = parsed.getTime();

    if (dateRangeStart) {
      const [sy, sm, sd] = dateRangeStart.split('-').map(Number);
      if (sy && sm && sd) {
        const startMs = new Date(sy, sm - 1, sd, 0, 0, 0, 0).getTime();
        if (timestamp < startMs) return false;
      }
    }
    if (dateRangeEnd) {
      const [ey, em, ed] = dateRangeEnd.split('-').map(Number);
      if (ey && em && ed) {
        const endMs = new Date(ey, em - 1, ed, 23, 59, 59, 999).getTime();
        if (timestamp > endMs) return false;
      }
    }
    return true;
  });

  const orderStatusDistribution: OrderStatusDistributionPoint[] = [
    {
      name: 'Pending',
      count: dateFilteredOrders.filter((o) => o.status === 'pending').length,
      totalValue: dateFilteredOrders
        .filter((o) => o.status === 'pending')
        .reduce((sum, o) => sum + getEffectiveOrderTotal(o), 0),
      color: '#EAB308'
    },
    {
      name: 'In Progress',
      count: dateFilteredOrders.filter(
        (o) => o.status !== 'pending' && o.status !== 'completed' && o.status !== 'cancelled'
      ).length,
      totalValue: dateFilteredOrders
        .filter(
          (o) => o.status !== 'pending' && o.status !== 'completed' && o.status !== 'cancelled'
        )
        .reduce((sum, o) => sum + getEffectiveOrderTotal(o), 0),
      color: '#2563EB'
    },
    {
      name: 'Completed',
      count: dateFilteredOrders.filter((o) => o.status === 'completed').length,
      totalValue: dateFilteredOrders
        .filter((o) => o.status === 'completed')
        .reduce((sum, o) => sum + getEffectiveOrderTotal(o), 0),
      color: '#059669'
    },
    {
      name: 'Cancelled',
      count: dateFilteredOrders.filter((o) => o.status === 'cancelled').length,
      totalValue: dateFilteredOrders
        .filter((o) => o.status === 'cancelled')
        .reduce((sum, o) => sum + getEffectiveOrderTotal(o), 0),
      color: '#DC2626'
    }
  ];

  // Custom Cake & Joint orders awaiting 2nd/final 40% invoice & settlement
  const awaitingFinalOrders = orders.filter(
    (ord) => getOrderPaymentBreakdown(ord).isAwaitingFinalInvoice
  );

  // Filtered and sorted orders list (defaults to most recent order date first)
  const filteredOrders = dateFilteredOrders
    .filter((ord) => {
    const ordCategory = resolveOrderCategory(ord);
    if (categoryFilter === 'baked' && ordCategory !== 'baked_goods') return false;
    if (categoryFilter === 'custom' && ordCategory !== 'custom_cake') return false;
    if (categoryFilter === 'joint' && ordCategory !== 'joint') return false;

    if (orderWorkflowTab === 'in_progress') {
      if (ord.status === 'completed' || ord.status === 'pending' || ord.status === 'cancelled') return false;
    } else if (orderWorkflowTab === 'completed') {
      if (ord.status !== 'completed') return false;
    } else if (orderWorkflowTab === 'cancelled') {
      if (ord.status !== 'cancelled') return false;
    } else if (orderWorkflowTab === 'future_booked') {
      const isFuture = new Date(ord.scheduledDate).getTime() - Date.now() > 48 * 3600 * 1000;
      if (!isFuture || ord.status === 'completed' || ord.status === 'cancelled') return false;
    } else if (orderWorkflowTab === 'rush_24h') {
      if (!ord.isPriorityRush && !ord.isExpress24h) return false;
    }

    if (orderSearchQuery.trim()) {
      const q = orderSearchQuery.trim().toLowerCase();
      const matchNum = ord.orderNumber.toLowerCase().includes(q);
      const matchId = ord.id.toLowerCase().includes(q);
      const matchName = ord.customerName.toLowerCase().includes(q);
      const matchPhone = ord.customerPhone.toLowerCase().includes(q);
      const matchEvent = (ord.eventType || '').toLowerCase().includes(q);
      const categoryText = (ord.orderCategory || '').replace(/_/g, ' ').toLowerCase();
      const matchCategory = categoryText.includes(q);
      const matchCakeTypeOrItem = ord.items.some((item) => {
        const typeLabel = item.type === 'custom_cake' ? 'custom cake' : 'baked goods';
        const cfg = item.customCakeConfig;
        const cfgCakeType = (cfg?.cakeType || '').replace(/_/g, ' ').toLowerCase();
        const cfgFlavors = (cfg?.flavors || []).join(' ').toLowerCase();
        const cfgFillings = (cfg?.fillings || []).join(' ').toLowerCase();
        const cfgFrosting = (cfg?.frostingType || '').toLowerCase();
        const cfgShape = (cfg?.shape || '').toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          (item.category || '').toLowerCase().includes(q) ||
          (item.details || '').toLowerCase().includes(q) ||
          typeLabel.includes(q) ||
          cfgCakeType.includes(q) ||
          cfgFlavors.includes(q) ||
          cfgFillings.includes(q) ||
          cfgFrosting.includes(q) ||
          cfgShape.includes(q)
        );
      });
      if (
        !matchNum &&
        !matchId &&
        !matchName &&
        !matchPhone &&
        !matchEvent &&
        !matchCategory &&
        !matchCakeTypeOrItem
      ) {
        return false;
      }
    }

    return true;
  })
  .sort((a, b) => {
    if (orderSortBy === 'oldest') {
      return (
        new Date(a.createdAt || a.scheduledDate || 0).getTime() -
        new Date(b.createdAt || b.scheduledDate || 0).getTime()
      );
    }
    if (orderSortBy === 'scheduled_soonest') {
      return (
        new Date(a.scheduledDate || a.createdAt || 0).getTime() -
        new Date(b.scheduledDate || b.createdAt || 0).getTime()
      );
    }
    return (
      new Date(b.createdAt || b.scheduledDate || 0).getTime() -
      new Date(a.createdAt || a.scheduledDate || 0).getTime()
    );
  });

  useEffect(() => {
    if (!userClearedOrderRef.current && !selectedOrderId && filteredOrders.length > 0) {
      setSelectedOrderId(filteredOrders[0].id);
    }
  }, [filteredOrders.length, selectedOrderId]);

  const renderDateRangePickerBar = () => (
    <div className="rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA] p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#4D0E13] mr-1">
          <CalendarRange className="w-4 h-4" />
          TIME PERIOD:
        </span>
        {[
          { key: 'all' as const, label: 'All Time' },
          { key: 'this_week' as const, label: 'This Week' },
          { key: 'this_month' as const, label: 'This Month' },
          { key: 'last_quarter' as const, label: 'Last Quarter (90d)' }
        ].map((preset) => (
          <button
            key={preset.key}
            type="button"
            onClick={() => applyDateRangePreset(preset.key)}
            className={`px-3 py-1.5 rounded-xl border transition ${
              dateRangePreset === preset.key
                ? 'bg-[#4D0E13] text-white font-bold border-[#4D0E13] shadow-2xs'
                : 'bg-white border-[#D8C4AC] text-[#52393B] hover:bg-[#F6EFEA]'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#735659]">
          <span>From:</span>
          <input
            type="date"
            value={dateRangeStart}
            max={dateRangeEnd || undefined}
            onChange={(e) => {
              const val = e.target.value;
              setDateRangeStart(val);
              setDateRangePreset(val || dateRangeEnd ? 'custom' : 'all');
            }}
            aria-label="Filter start date"
            className="rounded-lg border border-[#D8C4AC] bg-white px-2.5 py-1.5 text-xs font-mono text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
          />
        </label>
        <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#735659]">
          <span>To:</span>
          <input
            type="date"
            value={dateRangeEnd}
            min={dateRangeStart || undefined}
            onChange={(e) => {
              const val = e.target.value;
              setDateRangeEnd(val);
              setDateRangePreset(dateRangeStart || val ? 'custom' : 'all');
            }}
            aria-label="Filter end date"
            className="rounded-lg border border-[#D8C4AC] bg-white px-2.5 py-1.5 text-xs font-mono text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
          />
        </label>
        {(dateRangeStart || dateRangeEnd) && (
          <button
            type="button"
            onClick={() => applyDateRangePreset('all')}
            className="inline-flex items-center gap-1 rounded-lg border border-[#C8A49F] bg-white hover:bg-[#F6EFEA] px-2.5 py-1.5 text-[11px] font-bold text-[#4D0E13] transition"
          >
            <X className="w-3 h-3" />
            Reset
          </button>
        )}
        <span className="font-mono text-[11px] text-[#735659] bg-white border border-[#D8C4AC] px-2.5 py-1.5 rounded-lg">
          {dateFilteredOrders.length} of {orders.length} in range
        </span>
      </div>
    </div>
  );

  const validSelectedBulkIds = selectedOrderIdsForBulk.filter((id) =>
    orders.some((o) => o.id === id)
  );
  const allFilteredSelected =
    filteredOrders.length > 0 &&
    filteredOrders.every((ord) => validSelectedBulkIds.includes(ord.id));

  const handleToggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredOrders.map((o) => o.id));
      setSelectedOrderIdsForBulk((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      const merged = new Set([...validSelectedBulkIds, ...filteredOrders.map((o) => o.id)]);
      setSelectedOrderIdsForBulk(Array.from(merged));
    }
  };

  const handleBulkStatusToggle = async (targetStatus: OrderStatus) => {
    if (validSelectedBulkIds.length === 0 || isBulkUpdating) return;
    setIsBulkUpdating(true);
    try {
      await bulkUpdateOrderStatus(validSelectedBulkIds, targetStatus);
    } finally {
      setIsBulkUpdating(false);
    }
  };

  const handleExportOrdersCsv = (ordersToExport: Order[], prefix = 'mima-orders') => {
    if (ordersToExport.length === 0) {
      notify('No orders available to export right now.', 'warning');
      return;
    }
    const ok = exportOrdersToCsv(ordersToExport, prefix);
    if (ok) {
      notify(`Exported ${ordersToExport.length} order(s) to CSV.`, 'success');
    }
  };

  const candidateMergeOrders = orders.filter((o) => selectedOrder && o.id !== selectedOrder.id);

  const isSelectedCustomOrJoint = selectedOrder
    ? selectedOrder.orderCategory === 'custom_cake' ||
      selectedOrder.orderCategory === 'joint' ||
      selectedOrder.items.some((i) => i.type === 'custom_cake')
    : false;
  const isSelectedSpecSent = selectedOrder
    ? !isSelectedCustomOrJoint || Boolean(selectedOrder.specificationGenerated && selectedOrder.specification)
    : false;

  const handleOwnerAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalAuthWarning(null);
    clearOwnerAuthError();
    if (!authEmailInput.trim() || !authPasswordInput) {
      setLocalAuthWarning('Please enter both your email address and password.');
      return;
    }
    if (authMode === 'create') {
      if (authPasswordInput.length < 6) {
        setLocalAuthWarning('Password must be at least 6 characters long.');
        return;
      }
      if (authPasswordInput !== authConfirmPassword) {
        setLocalAuthWarning('Passwords do not match. Please re-enter carefully.');
        return;
      }
      const ok = await createOwnerAccount(authEmailInput, authPasswordInput);
      if (ok) {
        setAuthPasswordInput('');
        setAuthConfirmPassword('');
      }
    } else {
      const ok = await signInOwnerWithEmail(authEmailInput, authPasswordInput);
      if (ok) {
        setAuthPasswordInput('');
      }
    }
  };

  const handleAddOwnerReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRevAuthor.trim() || !newRevQuote.trim()) {
      notify('Please enter the client name and review message.', 'warning');
      return;
    }
    addReview(
      {
        clientName: newRevAuthor.trim(),
        author: newRevAuthor.trim(),
        title: newRevTitle.trim() || 'Artisan Bakery Treat',
        flavorOrCake: newRevTitle.trim() || 'Artisan Bakery Treat',
        quote: newRevQuote.trim(),
        comment: newRevQuote.trim(),
        rating: newRevRating,
        stars: newRevRating,
        location: bakerySettings.location || 'Port Harcourt'
      },
      { approvedForHome: newRevShowOnHome }
    );
    setNewRevAuthor('');
    setNewRevTitle('');
    setNewRevQuote('');
    setNewRevRating(5);
    setNewRevShowOnHome(true);
  };

  // Component-level strict isolation: never expose or render any admin portal UI to logged-in regular clients
  if (isRegularClientLoggedIn) {
    return null;
  }

  if (!authReady || verifyingSession) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-3xl border border-[#D8C4AC] bg-white p-8 text-center space-y-4 shadow-sm">
          <BrandLogo size="lg" variant="seal" className="mx-auto" />
          <div className="space-y-1">
            <h2 className="font-serif text-xl font-bold text-[#2D161A]">
              Verifying Owner Session…
            </h2>
            <p className="text-xs text-[#735659]">
              Confirming live Firebase Owner token and role privileges.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!isChefAuthenticated || authSessionRole !== 'owner' || !sessionVerified) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="rounded-3xl border border-[#C8A49F] bg-white p-6 sm:p-8 shadow-xl space-y-6">
          <div className="text-center space-y-3 border-b border-[#D8C4AC] pb-5">
            <BrandLogo size="xl" variant="seal" className="mx-auto border-2 border-[#C8A49F]" />
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F6EFEA] border border-[#C8A49F] px-3 py-1 text-[11px] font-mono font-bold text-[#4D0E13]">
              <Lock className="w-3.5 h-3.5" />
              OWNER PORTAL LOCKED
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#2D161A]">
              {authMode === 'create'
                ? 'Create Your Owner Email & Password'
                : 'Sign In to Owner Dashboard'}
            </h1>
            <p className="text-xs text-[#735659] leading-relaxed max-w-sm mx-auto">
              {authMode === 'create'
                ? 'No owner login has been set yet. Create your private email and password below to claim and unlock your bakery dashboard.'
                : 'Enter the owner email and password you created to unlock studio orders, pricing, calendar blocks, and settings.'}
            </p>
          </div>

          {(localAuthWarning || ownerAuthError) && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-900 space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{localAuthWarning || ownerAuthError}</span>
              </div>
              {emailProviderDisabled && (
                <div className="pt-2.5 border-t border-red-200 text-[11px] space-y-2.5 text-red-950">
                  <div>
                    <strong className="block">How to enable Email/Password once in Firebase:</strong>
                    <p>
                      Open Firebase Console → Authentication → Sign-in method → Enable <strong>Email/Password</strong>. Or unlock right now without waiting using your Google Owner Account:
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={ownerAuthLoading}
                      onClick={() => void signInOwnerWithGoogle()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-3.5 py-2 text-[11px] font-bold transition shadow-2xs"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-[#C8A49F]" />
                      Unlock Now with Google
                    </button>
                    <a
                      href="https://console.firebase.google.com/project/hardy-garage-1lvvl/authentication/providers"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-[#4D0E13] underline px-2 py-1"
                    >
                      Open Firebase Sign-in Providers <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleOwnerAuthSubmit} className="space-y-4 text-xs">
            <div>
              <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                Owner Email Address
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={authEmailInput}
                onChange={(e) => setAuthEmailInput(e.target.value)}
                placeholder="Enter your email address"
                className="w-full rounded-xl border border-[#D8C4AC] bg-[#EEE4DA]/50 px-3.5 py-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
              />
            </div>

            <div>
              <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                Password {authMode === 'create' ? '(Min 6 characters)' : ''}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete={authMode === 'create' ? 'new-password' : 'current-password'}
                  value={authPasswordInput}
                  onChange={(e) => setAuthPasswordInput(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-[#D8C4AC] bg-[#EEE4DA]/50 pl-3.5 pr-10 py-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-[#735659] hover:text-[#4D0E13]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {authMode === 'create' && (
              <div>
                <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                  Confirm Password
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={authConfirmPassword}
                  onChange={(e) => setAuthConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full rounded-xl border border-[#D8C4AC] bg-[#EEE4DA]/50 px-3.5 py-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={ownerAuthLoading}
              className="w-full rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] disabled:opacity-60 text-white py-3 text-xs font-bold transition shadow-sm flex items-center justify-center gap-2"
            >
              <Unlock className="w-4 h-4 text-[#C8A49F]" />
              {ownerAuthLoading
                ? 'Authenticating…'
                : authMode === 'create'
                ? 'Create Owner Account & Unlock'
                : 'Unlock Owner Dashboard'}
            </button>
          </form>

          <div className="relative flex items-center justify-center">
            <div className="border-t border-[#D8C4AC] w-full" />
            <span className="bg-white px-3 text-[10px] font-mono uppercase text-[#9D8580] shrink-0">
              or
            </span>
            <div className="border-t border-[#D8C4AC] w-full" />
          </div>

          <button
            type="button"
            disabled={ownerAuthLoading}
            onClick={() => void signInOwnerWithGoogle()}
            className="w-full rounded-xl border border-[#D8C4AC] bg-[#EEE4DA] hover:bg-[#F6EFEA] disabled:opacity-60 text-[#2D161A] py-2.5 text-xs font-bold transition flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4 text-[#4D0E13]" />
            Continue with Google Owner Account
          </button>

          {ownerExists !== true && (
            <div className="text-center text-[11px] text-[#735659]">
              {authMode === 'create' ? (
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signin');
                    setLocalAuthWarning(null);
                    clearOwnerAuthError();
                  }}
                  className="underline hover:text-[#4D0E13] font-medium"
                >
                  Already created your owner account? Sign In instead
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('create');
                    setLocalAuthWarning(null);
                    clearOwnerAuthError();
                  }}
                  className="underline hover:text-[#4D0E13] font-medium"
                >
                  First time setting up? Create Owner Account
                </button>
              )}
            </div>
          )}

          <div className="text-center pt-2 border-t border-[#D8C4AC]">
            <button
              type="button"
              onClick={() => setCurrentTab('home')}
              className="text-[11px] font-medium text-[#735659] hover:text-[#4D0E13] inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3 h-3" />
              Return to Bakery Storefront
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Bakery Open / Closed Status Bar & Owner Session Lock */}
      <div className="rounded-2xl border border-[#D8C4AC] bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className={`w-2.5 h-2.5 rounded-full ${isBakeryOpen ? 'bg-emerald-600' : 'bg-red-600'}`} />
          <span className="text-xs sm:text-sm font-serif font-medium text-[#2D161A]">
            {bakerySettings.bakeryName} is <strong className="font-bold text-[#4D0E13]">{isBakeryOpen ? 'OPEN' : 'CLOSED'}</strong> for new orders
          </span>
          {ownerEmail && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F6EFEA] border border-[#C8A49F] px-2.5 py-0.5 text-[11px] font-mono text-[#4D0E13]">
              <ShieldCheck className="w-3 h-3" />
              {ownerEmail}
            </span>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
              smtpHealth.status === 'ready'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                : smtpHealth.status === 'checking'
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-red-50 border-red-200 text-red-800 hover:bg-red-100'
            }`}
            title={smtpHealth.message}
          >
            {smtpHealth.status === 'ready' ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            ) : smtpHealth.status === 'checking' ? (
              <RefreshCw className="w-3 h-3 text-amber-600 animate-spin" />
            ) : (
              <XCircle className="w-3.5 h-3.5 text-red-600" />
            )}
            <span>
              {smtpHealth.status === 'ready'
                ? 'Order Emails Ready'
                : smtpHealth.status === 'checking'
                ? 'Checking Email Health…'
                : 'Order Email Setup Needed'}
            </span>
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1 rounded-full bg-[#EEE4DA] border border-[#D8C4AC] px-2.5 py-0.5 text-[11px] font-mono text-[#52393B]"
            title="Dashboard automatically locks after 30 minutes of inactivity"
          >
            <Clock className="w-3 h-3 text-[#4D0E13]" />
            Idle Lock: {inactivityMinutesLeft}m
          </span>
          <button
            onClick={toggleBakeryOpen}
            className="rounded-xl border border-[#D8C4AC] bg-[#F6EFEA] px-4 py-1.5 text-xs font-semibold text-[#4D0E13] hover:bg-[#C8A49F]/30 transition"
          >
            {isBakeryOpen ? 'Pause Storefront Orders' : 'Reopen Storefront Orders'}
          </button>
          <button
            type="button"
            onClick={() => void signOutOwner()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8C4AC] bg-[#EEE4DA] hover:bg-[#F6EFEA] px-3.5 py-1.5 text-xs font-bold text-[#34080C] transition"
            title="Lock dashboard and sign out"
          >
            <LogOut className="w-3.5 h-3.5 text-[#4D0E13]" />
            Lock Dashboard
          </button>
        </div>
      </div>

      {/* Top Owner Announcement Bar */}
      <div className="rounded-2xl bg-[#F6EFEA] border border-[#C8A49F] p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2 text-[#34080C] font-medium">
          <span>
            <strong>{pendingSpecs.length}</strong> order(s) awaiting specification ·{' '}
            <strong>{orders.filter((o) => o.status === 'payment_proof_received').length}</strong> payment receipt(s) to verify ·{' '}
            <strong>{awaitingFinalOrders.length}</strong> awaiting final 40% invoice
          </span>
        </div>

        <div className="flex items-center gap-2">
          {rushOrders.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded bg-red-100 text-red-800 border border-red-300 px-3 py-1 text-[11px] font-bold">
              <Flame className="w-3.5 h-3.5" />
              {rushOrders.length} Priority 24h Rush
            </span>
          )}
          <span className="text-[#4D0E13] font-mono font-bold bg-white px-3 py-1 rounded-lg border border-[#C8A49F] tabular-nums">
            Gross Tracked Value: ₦{totalRevenue.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Owner Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#D8C4AC] pb-3">
        {[
          { id: 'orders', label: `Orders & Schedule (${orders.length})`, icon: Clock },
          { id: 'calendar', label: 'Baked Goods Calendar (Thu–Sat)', icon: Calendar },
          { id: 'custom_calendar', label: 'Custom Cake Calendar (48h / 24h)', icon: Cake },
          { id: 'ledger', label: `Specs & Invoices (${orders.filter((o) => o.specification || o.invoiceGenerated).length})`, icon: FileText },
          { id: 'menu', label: `Menu, Prices & Stock (${menuItems.length})`, icon: Package },
          { id: 'reviews', label: `Reviews Moderation (${reviews.length})`, icon: Star },
          { id: 'loyalty', label: 'Loyalty Circle', icon: Award },
          { id: 'analytics', label: 'Financial Intelligence', icon: TrendingUp },
          { id: 'settings', label: 'Studio Settings', icon: Settings }
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition ${
                active
                  ? 'bg-[#4D0E13] text-white shadow-sm'
                  : 'bg-white border border-[#D8C4AC] text-[#52393B] hover:bg-[#F6EFEA]'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-[#C8A49F]' : 'text-[#4D0E13]'}`} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 2A: BAKED GOODS BOOKING CALENDAR */}
      {activeTab === 'calendar' && (
        <OwnerBookingCalendar
          onInspectOrder={(orderId) => {
            setSelectedOrderId(orderId);
            setActiveTab('orders');
          }}
        />
      )}

      {/* TAB 2B: CUSTOM CAKE STUDIO BOOKING CALENDAR */}
      {activeTab === 'custom_calendar' && (
        <OwnerCustomCakeCalendar
          onInspectOrder={(orderId) => {
            setSelectedOrderId(orderId);
            setActiveTab('orders');
          }}
        />
      )}

      {/* TAB 1: ORDERS & SCHEDULE */}
      {activeTab === 'orders' && (
        <div className="space-y-6">
          <div className="space-y-3">
            {renderDateRangePickerBar()}

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-[#4D0E13]">CATEGORY:</span>
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`px-3 py-1.5 rounded-xl border transition ${
                  categoryFilter === 'all' ? 'bg-[#4D0E13] text-white font-bold border-[#4D0E13]' : 'bg-white border-[#D8C4AC] text-[#52393B]'
                }`}
              >
                All Orders ({dateFilteredOrders.length})
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter('baked')}
                className={`px-3 py-1.5 rounded-xl border transition ${
                  categoryFilter === 'baked' ? 'bg-[#4D0E13] text-white font-bold border-[#4D0E13]' : 'bg-white border-[#D8C4AC] text-[#52393B]'
                }`}
              >
                Baked Goods ({dateFilteredOrders.filter((o) => resolveOrderCategory(o) === 'baked_goods').length})
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter('custom')}
                className={`px-3 py-1.5 rounded-xl border transition ${
                  categoryFilter === 'custom' ? 'bg-[#34080C] text-white font-bold border-[#34080C]' : 'bg-white border-[#D8C4AC] text-[#52393B]'
                }`}
              >
                Custom Cakes ({dateFilteredOrders.filter((o) => resolveOrderCategory(o) === 'custom_cake').length})
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter('joint')}
                className={`px-3 py-1.5 rounded-xl border transition ${
                  categoryFilter === 'joint' ? 'bg-[#34080C] text-white font-bold border-[#34080C]' : 'bg-white border-[#D8C4AC] text-[#52393B]'
                }`}
              >
                Joint Orders ({dateFilteredOrders.filter((o) => resolveOrderCategory(o) === 'joint').length})
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[#4D0E13]">WORKFLOW:</span>
                {[
                  { key: 'all', label: `All (${dateFilteredOrders.length})` },
                  {
                    key: 'in_progress',
                    label: `In Progress (${dateFilteredOrders.filter((o) => o.status !== 'completed' && o.status !== 'pending' && o.status !== 'cancelled').length})`
                  },
                  {
                    key: 'completed',
                    label: `Completed (${dateFilteredOrders.filter((o) => o.status === 'completed').length})`
                  },
                  {
                    key: 'cancelled',
                    label: `Cancelled (${dateFilteredOrders.filter((o) => o.status === 'cancelled').length})`
                  },
                  {
                    key: 'future_booked',
                    label: `Future Booked (${dateFilteredOrders.filter((o) => new Date(o.scheduledDate).getTime() - Date.now() > 48 * 3600 * 1000 && o.status !== 'completed' && o.status !== 'cancelled').length})`
                  }
                ].map((wf) => (
                  <button
                    key={wf.key}
                    onClick={() => setOrderWorkflowTab(wf.key as any)}
                    className={`px-3 py-1 rounded-lg border transition ${
                      orderWorkflowTab === wf.key ? 'bg-[#4D0E13] text-white font-bold border-[#4D0E13]' : 'bg-white border-[#D8C4AC] text-[#52393B]'
                    }`}
                  >
                    {wf.label}
                  </button>
                ))}
                <button
                  onClick={() => setOrderWorkflowTab('rush_24h')}
                  className={`px-3 py-1 rounded-lg border transition ${
                    orderWorkflowTab === 'rush_24h' ? 'bg-red-700 text-white font-bold border-red-700' : 'bg-red-50 border-red-300 text-red-700'
                  }`}
                >
                  24h Rush ({dateFilteredOrders.filter((o) => o.isPriorityRush || o.isExpress24h).length})
                </button>
              </div>
            </div>

            {/* Multi-Select Bulk Status Actions & Filtered CSV Download Bar */}
            <div className="rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA] p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleSelectAllFiltered}
                  disabled={filteredOrders.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8C4AC] bg-white hover:bg-[#F6EFEA] disabled:opacity-50 px-3 py-1.5 font-semibold text-[#34080C] transition"
                >
                  {allFilteredSelected ? (
                    <CheckSquare className="w-3.5 h-3.5 text-[#4D0E13]" />
                  ) : (
                    <Square className="w-3.5 h-3.5 text-[#735659]" />
                  )}
                  {allFilteredSelected ? 'Deselect Visible' : 'Select All Visible'}
                </button>

                <span className="font-mono text-[11px] font-bold text-[#4D0E13] bg-[#F6EFEA] border border-[#C8A49F] px-2.5 py-1 rounded-lg">
                  {validSelectedBulkIds.length} selected
                </span>

                {validSelectedBulkIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedOrderIdsForBulk([])}
                    className="text-[11px] font-semibold text-[#735659] hover:text-[#4D0E13] underline px-1"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-mono uppercase text-[#735659] font-semibold hidden sm:inline">
                  Bulk Set Status:
                </span>
                <button
                  type="button"
                  disabled={validSelectedBulkIds.length === 0 || isBulkUpdating}
                  onClick={() => void handleBulkStatusToggle('pending')}
                  className="rounded-xl border border-amber-300 bg-amber-100 hover:bg-amber-200 disabled:opacity-45 disabled:cursor-not-allowed px-3 py-1.5 font-bold text-amber-900 transition"
                >
                  Pending
                </button>
                <button
                  type="button"
                  disabled={validSelectedBulkIds.length === 0 || isBulkUpdating}
                  onClick={() => void handleBulkStatusToggle('payment_confirmed')}
                  className="rounded-xl border border-blue-300 bg-blue-100 hover:bg-blue-200 disabled:opacity-45 disabled:cursor-not-allowed px-3 py-1.5 font-bold text-blue-900 transition"
                >
                  Confirmed
                </button>
                <button
                  type="button"
                  disabled={validSelectedBulkIds.length === 0 || isBulkUpdating}
                  onClick={() => void handleBulkStatusToggle('in_production')}
                  className="rounded-xl border border-blue-300 bg-blue-100 hover:bg-blue-200 disabled:opacity-45 disabled:cursor-not-allowed px-3 py-1.5 font-bold text-blue-900 transition"
                >
                  In Progress
                </button>
                <button
                  type="button"
                  disabled={validSelectedBulkIds.length === 0 || isBulkUpdating}
                  onClick={() => void handleBulkStatusToggle('completed')}
                  className="rounded-xl border border-emerald-300 bg-emerald-100 hover:bg-emerald-200 disabled:opacity-45 disabled:cursor-not-allowed px-3 py-1.5 font-bold text-emerald-900 transition"
                >
                  Completed
                </button>
                <button
                  type="button"
                  disabled={validSelectedBulkIds.length === 0 || isBulkUpdating}
                  onClick={() => void handleBulkStatusToggle('cancelled')}
                  className="rounded-xl border border-red-300 bg-red-100 hover:bg-red-200 disabled:opacity-45 disabled:cursor-not-allowed px-3 py-1.5 font-bold text-red-800 transition"
                >
                  Cancelled
                </button>

                <div className="h-5 w-px bg-[#D8C4AC] hidden sm:block mx-0.5" />

                <button
                  type="button"
                  onClick={() => handleExportOrdersCsv(filteredOrders, 'mima-filtered-orders')}
                  disabled={filteredOrders.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#4D0E13] bg-white hover:bg-[#F6EFEA] disabled:opacity-50 px-3.5 py-1.5 font-bold text-[#4D0E13] transition"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Download Filtered CSV ({filteredOrders.length})
                </button>

                {validSelectedBulkIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const selectedRows = orders.filter((o) => validSelectedBulkIds.includes(o.id));
                      handleExportOrdersCsv(selectedRows, 'mima-selected-orders');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8C4AC] bg-[#F6EFEA] hover:bg-[#F7E5EA] px-3 py-1.5 font-bold text-[#34080C] transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Selected CSV ({validSelectedBulkIds.length})
                  </button>
                )}

                {orders.length > 0 && (
                  !confirmClearAllOrders ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClearAllOrders(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 px-3 py-1.5 font-bold text-red-700 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Clear All Orders
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 rounded-xl border border-red-400 bg-red-50 px-2.5 py-1">
                      <span className="text-[11px] font-bold text-red-800">Delete all {orders.length} orders &amp; customer records?</span>
                      <button
                        type="button"
                        disabled={clearingAllOrders}
                        onClick={async () => {
                          setClearingAllOrders(true);
                          try {
                            await clearAllOrders();
                            setSelectedOrderId('');
                            setSelectedOrderIdsForBulk([]);
                            setConfirmClearAllOrders(false);
                          } finally {
                            setClearingAllOrders(false);
                          }
                        }}
                        className="rounded-lg bg-red-700 hover:bg-red-800 text-white px-2.5 py-1 text-[10px] font-bold transition disabled:opacity-50"
                      >
                        {clearingAllOrders ? 'Clearing...' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearAllOrders(false)}
                        className="rounded-lg border border-[#D8C4AC] bg-white px-2 py-1 text-[10px] font-semibold text-[#52393B]"
                      >
                        Cancel
                      </button>
                    </div>
                  )
                )}
              </div>
            </div>

            {/* Real-Time Customer Name, Order ID & Cake Type Search Bar + Sort */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#4D0E13] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={orderSearchQuery}
                  onChange={(e) => setOrderSearchQuery(e.target.value)}
                  placeholder="Search orders in real-time by customer name, order ID (e.g. ORD-...), or cake type (e.g. Red Velvet, Bento, Custom)..."
                  aria-label="Filter orders by customer name, order ID, or cake type"
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white pl-10 pr-10 py-2.5 text-xs text-[#2D161A] placeholder:text-[#735659]/70 focus:border-[#4D0E13] focus:outline-none shadow-2xs transition"
                />
                {orderSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setOrderSearchQuery('')}
                    aria-label="Clear order search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#735659] hover:text-[#4D0E13] p-0.5 rounded transition"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <select
                value={orderSortBy}
                onChange={(e) =>
                  setOrderSortBy(e.target.value as 'most_recent' | 'oldest' | 'scheduled_soonest')
                }
                aria-label="Sort orders by date"
                className="rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs font-semibold text-[#34080C] focus:border-[#4D0E13] focus:outline-none shrink-0"
              >
                <option value="most_recent">Sort: Most Recent</option>
                <option value="oldest">Sort: Oldest First</option>
                <option value="scheduled_soonest">Sort: Soonest Event Date</option>
              </select>
              <span className="text-[11px] font-mono text-[#735659] bg-white border border-[#D8C4AC] px-3 py-2 rounded-xl shrink-0">
                Showing <strong className="text-[#4D0E13]">{filteredOrders.length}</strong> of {dateFilteredOrders.length} orders
              </span>
            </div>
          </div>

          {/* SEPARATE SECTION: CUSTOM CAKE ORDERS AWAITING FINAL INVOICE */}
          <div className="rounded-2xl border border-[#C8A49F] bg-[#FBF7F2] p-4 sm:p-5 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C4AC] pb-3">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider font-bold text-[#4D0E13] block">
                  Split Payment Balance Tracker (60% Paid · 40% Due Before Delivery)
                </span>
                <h3 className="font-serif text-lg sm:text-xl font-bold text-[#2D161A]">
                  Custom Cake Orders Awaiting Final Invoice
                </h3>
                <p className="text-[11px] text-[#735659]">
                  Clients below selected split payment, completed their initial payment, and still have an outstanding 40% custom cake balance due before delivery.
                </p>
              </div>
              <span className="font-mono text-xs font-bold px-3 py-1 rounded-md border border-[#C8A49F] bg-white text-[#4D0E13] tabular-nums">
                {awaitingFinalOrders.length} Awaiting Final Settlement
              </span>
            </div>

            {awaitingFinalOrders.length === 0 ? (
              <p className="text-xs text-[#735659] py-2">
                No split-payment orders currently have an outstanding balance awaiting their final invoice.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {awaitingFinalOrders.map((ord) => {
                  const bk = getOrderPaymentBreakdown(ord);
                  const hasFinalProof = Boolean(
                    bk.initialPaid && ord.status === 'payment_proof_received' && ord.paymentProofUrl
                  );
                  return (
                    <div
                      key={`awaiting-${ord.id}`}
                      className="rounded-xl border border-[#D8C4AC] bg-white p-3.5 space-y-2.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <strong className="font-serif text-sm text-[#2D161A]">{ord.customerName}</strong>
                            <span className="font-mono text-[10px] font-bold text-[#4D0E13] bg-[#F6EFEA] border border-[#C8A49F] px-1.5 py-0.5 rounded">
                              {ord.orderNumber}
                            </span>
                            {bk.category === 'joint' && (
                              <span className="text-[10px] font-bold bg-[#34080C] text-white px-1.5 py-0.5 rounded">
                                Joint (40% Cake Only)
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#735659] mt-0.5">
                            {ord.customerPhone} · Scheduled: <strong className="text-[#2D161A]">{ord.scheduledDate}</strong>
                          </p>
                        </div>
                        <span
                          className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border shrink-0 ${
                            hasFinalProof
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                              : bk.finalInvoiceIssued
                              ? 'bg-amber-50 border-amber-300 text-amber-900'
                              : 'bg-[#EEE4DA] border-[#D8C4AC] text-[#4D0E13]'
                          }`}
                        >
                          {hasFinalProof
                            ? '40% Proof Uploaded'
                            : bk.finalInvoiceIssued
                            ? '2nd Invoice Sent'
                            : 'Needs 2nd Invoice'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#F6EFEA]/70 border border-[#D8C4AC] p-2 font-mono text-[11px]">
                        <div>
                          <span className="text-[9px] uppercase text-[#735659] block">Total</span>
                          <strong className="text-[#2D161A] tabular-nums">₦{bk.totalOrderAmount.toLocaleString()}</strong>
                        </div>
                        <div>
                          <span className="text-[9px] uppercase text-[#735659] block">Initial Paid</span>
                          <strong className="text-emerald-700 tabular-nums">₦{bk.initialPaymentAmount.toLocaleString()}</strong>
                        </div>
                        <div>
                          <span className="text-[9px] uppercase text-[#735659] block">Balance Due ({bk.finalPercent}%)</span>
                          <strong className="text-[#4D0E13] tabular-nums">₦{bk.outstandingBalance.toLocaleString()}</strong>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {!bk.finalInvoiceIssued && (
                          <button
                            type="button"
                            onClick={() => issueFinalInvoice(ord.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#4D0E13] hover:bg-[#34080C] text-white text-[11px] font-semibold transition"
                          >
                            Issue 2nd (40%) Invoice
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setDocModalStage('final');
                            setDocModalOrder(ord);
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-[#D8C4AC] bg-[#EEE4DA] hover:bg-[#F6EFEA] text-[#34080C] text-[11px] font-semibold"
                        >
                          View 40% Invoice
                        </button>
                        <button
                          type="button"
                          onClick={() => generateOrderPdf(ord, 'invoice', bakerySettings, 'final')}
                          className="px-2.5 py-1.5 rounded-lg border border-[#D8C4AC] bg-white hover:bg-[#F6EFEA] text-[#4D0E13] text-[11px] font-semibold"
                        >
                          40% PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => confirmFinalBalancePayment(ord.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold transition"
                        >
                          Mark 40% Balance Paid
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleSelectOrder(ord);
                            setInspectorSplitStage('final');
                          }}
                          className="px-2 py-1.5 rounded-lg text-[11px] font-semibold text-[#4D0E13] hover:underline ml-auto"
                        >
                          Inspect →
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Orders Left List */}
            <div className="lg:col-span-5 space-y-3 max-h-[850px] overflow-y-auto pr-1">
              {filteredOrders.length === 0 ? (
                <div className="rounded-2xl border border-[#D8C4AC] bg-white p-8 text-center text-xs text-[#735659]">
                  No orders match your current filter criteria.
                </div>
              ) : (
                filteredOrders.map((ord) => {
                  const isSelected = selectedOrder?.id === ord.id;
                  const isBulkChecked = validSelectedBulkIds.includes(ord.id);
                  const ordCat = resolveOrderCategory(ord);
                  const ordBk = getOrderPaymentBreakdown(ord);
                  const statusRecentlyUpdated = Boolean(recentlyUpdatedStatusIds[ord.id]);
                  const ordInspoPhotos = extractOrderInspoPhotos(ord.items);
                  return (
                    <div
                      key={ord.id}
                      onClick={() => handleSelectOrder(ord)}
                      className={`cursor-pointer rounded-2xl border p-4 transition space-y-2 ${
                        isSelected
                          ? 'border-[#4D0E13] bg-[#F6EFEA] shadow-sm'
                          : isBulkChecked
                          ? 'border-[#9A6B66] bg-[#EEE4DA]'
                          : 'border-[#D8C4AC] bg-white hover:bg-[#EEE4DA]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={isBulkChecked}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => handleToggleBulkOrder(ord.id)}
                            aria-label={`Select order ${ord.orderNumber}`}
                            className="h-4 w-4 rounded border-[#9A6B66] text-[#4D0E13] focus:ring-[#4D0E13] cursor-pointer shrink-0"
                          />
                          <strong className="font-serif text-base font-bold text-[#2D161A] truncate">
                            {ord.orderNumber}
                          </strong>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-xs font-bold text-[#4D0E13] tabular-nums">
                            ₦{ord.total.toLocaleString()}
                          </span>
                          {confirmDeleteOrderId === ord.id ? (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1"
                            >
                              <button
                                type="button"
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  await deleteOrder(ord.id);
                                  if (selectedOrderId === ord.id) {
                                    setSelectedOrderId('');
                                  }
                                  setConfirmDeleteOrderId(null);
                                }}
                                className="rounded bg-red-700 hover:bg-red-800 text-white px-2 py-0.5 text-[10px] font-bold"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setConfirmDeleteOrderId(null);
                                }}
                                className="rounded border border-[#D8C4AC] bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#52393B]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteOrderId(ord.id);
                              }}
                              title={`Delete order ${ord.orderNumber}`}
                              className="p-1 rounded-lg text-red-600 hover:bg-red-50 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs text-[#735659]">
                        <span>{ord.customerName}</span>
                        <span className="capitalize">{ord.fulfillmentMethod} · {ord.scheduledDate}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <motion.span
                          key={`${ord.id}-${ord.status}`}
                          initial={{ scale: 0.92, opacity: 0.65 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ duration: 0.28, ease: 'easeOut' }}
                          className={`inline-flex items-center text-[10px] font-bold uppercase tracking-wider border px-2 py-0.5 rounded transition-all duration-300 ${getOrderStatusBadgeClass(
                            ord.status
                          )} ${
                            statusRecentlyUpdated
                              ? 'ring-2 ring-[#4D0E13]/35 shadow-xs'
                              : ''
                          }`}
                        >
                          {ord.status.replace(/_/g, ' ')}
                        </motion.span>
                        {ordCat === 'joint' && (
                          <span className="text-[10px] bg-[#4D0E13] text-white px-2 py-0.5 rounded font-bold">
                            Joint Order
                          </span>
                        )}
                        {ordCat === 'custom_cake' && (
                          <span className="text-[10px] bg-[#F6EFEA] text-[#4D0E13] border border-[#C8A49F] px-2 py-0.5 rounded font-bold">
                            Custom Cake
                          </span>
                        )}
                        {ordCat === 'baked_goods' && (
                          <span className="text-[10px] bg-[#EEE4DA] text-[#52393B] border border-[#D8C4AC] px-2 py-0.5 rounded font-semibold">
                            Baked Goods{ord.items.length > 1 ? ` · ${ord.items.length} treats` : ''}
                          </span>
                        )}
                        {ordBk.isAwaitingFinalInvoice && (
                          <span className="text-[10px] bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded font-bold">
                            Awaiting {ordBk.finalPercent}% Final
                          </span>
                        )}
                        {ord.isPriorityRush && (
                          <span className="text-[10px] bg-red-100 text-red-800 border border-red-300 px-1.5 py-0.5 rounded font-bold">
                            24h Rush
                          </span>
                        )}
                        {ordInspoPhotos.length > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] bg-[#F6EFEA] text-[#4D0E13] border border-[#C8A49F] px-2 py-0.5 rounded font-bold">
                            <ImageIcon className="w-3 h-3" />
                            {ordInspoPhotos.length} Inspo
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Selected Order Right Inspector */}
            {!selectedOrder ? (
              <div className="lg:col-span-7 rounded-3xl bg-white border border-[#D8C4AC] p-10 text-center space-y-2 text-xs text-[#735659] shadow-xs">
                <strong className="font-serif text-lg text-[#2D161A] block">No Client Order Selected</strong>
                <p>Select any order from the list on the left to inspect specifications, payment proof, or chat with the client.</p>
              </div>
            ) : (
              <div className="lg:col-span-7 rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-8 shadow-xs space-y-6">
                <div className="space-y-2 border-b border-[#D8C4AC] pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          userClearedOrderRef.current = true;
                          setSelectedOrderId('');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D8C4AC] bg-[#EEE4DA] hover:bg-[#F6EFEA] px-2.5 py-1.5 text-xs font-bold text-[#34080C] transition"
                      >
                        <ArrowLeft className="w-3.5 h-3.5 text-[#4D0E13]" />
                        Go Back
                      </button>
                      <h2 className="text-2xl sm:text-3xl font-serif text-[#2D161A] font-bold">
                        {selectedOrder.orderNumber} · {selectedOrder.customerName}
                      </h2>
                    </div>
                    <motion.span
                      key={`inspector-${selectedOrder.id}-${selectedOrder.status}`}
                      initial={{ scale: 0.92, opacity: 0.65 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.3, ease: 'easeOut' }}
                      className={`px-3.5 py-1 rounded-full text-xs border font-bold capitalize transition-all duration-300 ${getOrderStatusBadgeClass(
                        selectedOrder.status
                      )} ${
                        recentlyUpdatedStatusIds[selectedOrder.id]
                          ? 'ring-2 ring-[#4D0E13]/35 shadow-xs'
                          : ''
                      }`}
                    >
                      {selectedOrder.status === 'negotiation'
                        ? 'Negotiation / Specs sent'
                        : selectedOrder.status.replace(/_/g, ' ')}
                    </motion.span>
                  </div>
                  <p className="text-xs text-[#735659]">
                    Needed {selectedOrder.scheduledDate} · {selectedOrder.fulfillmentMethod} ·{' '}
                    {selectedOrder.timeRequestStatus === 'accepted'
                      ? `Confirmed Time: ${
                          selectedOrder.confirmedTimeLabel ||
                          formatOrderRequestedTimeLabel(selectedOrder)
                        }`
                      : `Requested Time (${
                          selectedOrder.timeRequestStatus === 'proposed'
                            ? `Alt Proposed: ${selectedOrder.proposedTimeLabel || 'Pending'}`
                            : selectedOrder.timeRequestStatus === 'declined'
                            ? 'Declined'
                            : selectedOrder.timeRequestStatus === 'client_declined'
                            ? 'Client Declined Alt'
                            : 'Pending Owner Review'
                        }): ${
                          selectedOrder.originalRequestedTimeLabel ||
                          formatOrderRequestedTimeLabel({
                            deliveryWindow:
                              selectedOrder.originalDeliveryWindow || selectedOrder.deliveryWindow,
                            customTime:
                              selectedOrder.originalCustomTime !== undefined
                                ? selectedOrder.originalCustomTime
                                : selectedOrder.customTime
                          })
                        }`}
                  </p>

                  {/* Quick Workflow & Merge Header Buttons */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <span className="font-serif text-2xl font-bold text-[#4D0E13] tabular-nums">
                      ₦{(isSelectedCustomOrJoint
                        ? specTotal + (selectedOrder.rushFee || 0) + localDeliveryFee
                        : selectedOrder.total + (localDeliveryFee - (selectedOrder.deliveryFee || 0))
                      ).toLocaleString()}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setMergeTargetId(candidateMergeOrders[0]?.id || '');
                          setShowMergeModal(true);
                        }}
                        disabled={candidateMergeOrders.length === 0}
                        className="rounded-lg border border-[#4D0E13] bg-[#F6EFEA] hover:bg-[#C8A49F]/40 disabled:opacity-40 text-[#4D0E13] px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition"
                      >
                        <GitMerge className="w-3.5 h-3.5" />
                        Combine Orders into 1
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReceiptModalStage(getOrderPaymentBreakdown(selectedOrder).isSplitPayment ? inspectorSplitStage : 'full');
                          setReceiptModalOrder(selectedOrder);
                        }}
                        className="rounded-lg border border-[#4D0E13] bg-white hover:bg-[#F6EFEA] text-[#4D0E13] px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Printable Receipt
                      </button>
                      {isSelectedCustomOrJoint && (
                        <button
                          type="button"
                          disabled={!isSelectedSpecSent}
                          onClick={() => generateOrderPdf(selectedOrder, 'specification', bakerySettings)}
                          title={
                            isSelectedSpecSent
                              ? 'Download Official Specification PDF'
                              : 'Tap "Generate & Send Specification" first to issue specification'
                          }
                          className="rounded-lg border border-[#D8C4AC] bg-[#EEE4DA] hover:bg-white disabled:opacity-45 disabled:cursor-not-allowed text-[#2D161A] px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition"
                        >
                          <Download className="w-3.5 h-3.5 text-[#4D0E13]" />
                          Spec PDF
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const bk = getOrderPaymentBreakdown(selectedOrder);
                          generateOrderPdf(
                            selectedOrder,
                            'invoice',
                            bakerySettings,
                            bk.isSplitPayment ? inspectorSplitStage : 'full'
                          );
                        }}
                        className="rounded-lg bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-3.5 py-1.5 text-xs font-semibold flex items-center gap-1.5 transition shadow-2xs"
                      >
                        <Download className="w-3.5 h-3.5 text-[#C8A49F]" />
                        {getOrderPaymentBreakdown(selectedOrder).isSplitPayment
                          ? `PDF (${inspectorSplitStage === 'final' ? '40% Final' : '60% Initial'})`
                          : 'Download PDF Invoice'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Client Meta */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#2D161A] bg-[#EEE4DA]/70 p-4 rounded-2xl border border-[#D8C4AC]">
                  <p><strong>Phone:</strong> {selectedOrder.customerPhone}</p>
                  <p>
                    <strong>Social Handle:</strong>{' '}
                    {selectedOrder.customerSocial
                      ? `${selectedOrder.customerSocialPlatform ? `${selectedOrder.customerSocialPlatform}: ` : ''}${selectedOrder.customerSocial}`
                      : 'Direct Phone'}
                  </p>
                  <p className="sm:col-span-2">
                    <strong>Client Email (Status Alerts):</strong>{' '}
                    {selectedOrder.customerEmail ? (
                      <span className="font-mono text-[#4D0E13] font-semibold">
                        {selectedOrder.customerEmail}
                      </span>
                    ) : (
                      <span className="text-[#735659] italic">
                        Not provided — add below to enable automatic status emails
                      </span>
                    )}
                  </p>
                  <p className="sm:col-span-2">
                    <strong>{selectedOrder.fulfillmentMethod === 'delivery' ? 'Address:' : 'Pickup Verification Code:'}</strong>{' '}
                    {selectedOrder.fulfillmentMethod === 'delivery' ? (
                      selectedOrder.deliveryAddress || bakerySettings.location
                    ) : (
                      <span className="inline-flex flex-wrap items-center gap-2 font-mono font-bold text-[#4D0E13]">
                        <span className="inline-flex items-center gap-1">
                          <KeyRound className="w-3.5 h-3.5" />
                          {selectedOrder.pickupCode || `PICKUP-${selectedOrder.orderNumber.slice(-4)}`}
                        </span>
                        {selectedOrder.pickupCodeUsed ? (
                          <span className="font-sans text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300">
                            COLLECTED / VERIFIED
                          </span>
                        ) : (
                          <span className="font-sans text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                            Awaiting Studio Collection
                          </span>
                        )}
                      </span>
                    )}
                  </p>
                  <p>
                    <strong>Pre-Order Placed:</strong>{' '}
                    {(() => {
                      try {
                        const d = new Date(selectedOrder.createdAt);
                        if (!isNaN(d.getTime())) {
                          return d.toLocaleDateString('en-GB', {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                          });
                        }
                      } catch {}
                      return selectedOrder.createdAt;
                    })()}
                  </p>
                  <p>
                    <strong>Fulfillment Date:</strong>{' '}
                    {(() => {
                      try {
                        const d = new Date(selectedOrder.scheduledDate);
                        if (!isNaN(d.getTime())) {
                          return d.toLocaleDateString('en-GB', {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                          });
                        }
                      } catch {}
                      return selectedOrder.scheduledDate;
                    })()}
                  </p>
                  <p className="sm:col-span-2 text-[#4D0E13] font-medium">
                    Preferred {selectedOrder.fulfillmentMethod === 'pickup' ? 'Pickup Details' : 'Dispatch Update'} Channel:{' '}
                    <strong className="uppercase">
                      {selectedOrder.dispatchChannelPreference === 'whatsapp'
                        ? 'WhatsApp (PDF Format Required)'
                        : selectedOrder.dispatchChannelPreference === 'social'
                        ? `${selectedOrder.customerSocialPlatform || 'Social Media'}${selectedOrder.customerSocial ? ` (${selectedOrder.customerSocial})` : ''} (PDF Format Required)`
                        : 'Bakers’ Threads'}
                    </strong>
                  </p>
                </div>

                {/* OWNER DECISION: CUSTOMER-REQUESTED DELIVERY / COLLECTION TIME */}
                {(() => {
                  const origTimeLabel =
                    selectedOrder.originalRequestedTimeLabel ||
                    formatOrderRequestedTimeLabel({
                      deliveryWindow:
                        selectedOrder.originalDeliveryWindow || selectedOrder.deliveryWindow,
                      customTime:
                        selectedOrder.originalCustomTime !== undefined
                          ? selectedOrder.originalCustomTime
                          : selectedOrder.customTime
                    });
                  const timeStatus = selectedOrder.timeRequestStatus || 'pending';
                  const statusBadge =
                    timeStatus === 'accepted'
                      ? {
                          label: 'Time Confirmed',
                          cls: 'bg-emerald-100 text-emerald-900 border-emerald-300'
                        }
                      : timeStatus === 'proposed'
                      ? {
                          label: 'Alternative Proposed — Awaiting Client',
                          cls: 'bg-blue-100 text-blue-900 border-blue-300'
                        }
                      : timeStatus === 'declined'
                      ? {
                          label: 'Requested Time Declined',
                          cls: 'bg-red-100 text-red-900 border-red-300'
                        }
                      : timeStatus === 'client_declined'
                      ? {
                          label: 'Client Declined Alternative',
                          cls: 'bg-amber-100 text-amber-900 border-amber-300'
                        }
                      : {
                          label: 'Pending Owner Confirmation',
                          cls: 'bg-amber-100 text-amber-900 border-amber-300'
                        };

                  const rawWaDigits = (selectedOrder.customerPhone || '').replace(/[^\d]/g, '');
                  const normWaClient = rawWaDigits.startsWith('0')
                    ? `234${rawWaDigits.slice(1)}`
                    : rawWaDigits;
                  const socialDesc = selectedOrder.customerSocial
                    ? `${selectedOrder.customerSocialPlatform || 'Social'}: ${selectedOrder.customerSocial}`
                    : selectedOrder.customerSocialPlatform || 'Social Media App';

                  return (
                    <div className="rounded-2xl border border-[#C8A49F] bg-[#FBF7F2] p-4 sm:p-5 space-y-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C4AC] pb-2.5">
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-[#4D0E13] shrink-0" />
                          <strong className="font-serif text-sm text-[#2D161A]">
                            Requested {selectedOrder.fulfillmentMethod === 'pickup' ? 'Collection' : 'Delivery'} Time Decision
                          </strong>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider ${statusBadge.cls}`}
                        >
                          {statusBadge.label}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="rounded-xl bg-white border border-[#D8C4AC] p-3">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#735659] block">
                            Customer&apos;s Original Requested Time
                          </span>
                          <strong className="text-xs text-[#2D161A] block mt-0.5">{origTimeLabel}</strong>
                          <span className="text-[10px] text-[#735659] block mt-0.5">
                            Scheduled Date: {selectedOrder.scheduledDate}
                          </span>
                        </div>
                        <div className="rounded-xl bg-white border border-[#D8C4AC] p-3">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#735659] block">
                            Agreed / Active Time Status
                          </span>
                          {timeStatus === 'accepted' ? (
                            <strong className="text-xs text-emerald-800 block mt-0.5">
                              {selectedOrder.confirmedTimeLabel || origTimeLabel}
                            </strong>
                          ) : timeStatus === 'proposed' ? (
                            <strong className="text-xs text-blue-900 block mt-0.5">
                              Proposed: {selectedOrder.proposedTimeLabel} (awaiting customer)
                            </strong>
                          ) : timeStatus === 'declined' ? (
                            <strong className="text-xs text-red-800 block mt-0.5">
                              Unable to accommodate requested time
                            </strong>
                          ) : timeStatus === 'client_declined' ? (
                            <strong className="text-xs text-amber-900 block mt-0.5">
                              Customer declined ({selectedOrder.proposedTimeLabel}) — unconfirmed
                            </strong>
                          ) : (
                            <strong className="text-xs text-amber-900 block mt-0.5">
                              Not yet confirmed — choose Accept, Propose Alternative, or Decline
                            </strong>
                          )}
                        </div>
                      </div>

                      {/* Response Channel Selector */}
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#4D0E13] block">
                          Delivery Channel for Time Response
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {[
                            { id: 'thread' as const, label: 'Bakers’ Thread' },
                            { id: 'whatsapp' as const, label: `WhatsApp${selectedOrder.customerPhone ? ` (${selectedOrder.customerPhone})` : ''}` },
                            { id: 'social' as const, label: socialDesc }
                          ].map((ch) => (
                            <button
                              key={ch.id}
                              type="button"
                              onClick={() => setTimeResponseChannel(ch.id)}
                              className={`px-3 py-1.5 rounded-lg border text-[11px] font-semibold transition ${
                                timeResponseChannel === ch.id
                                  ? 'bg-[#4D0E13] text-white border-[#4D0E13]'
                                  : 'bg-white text-[#52393B] border-[#D8C4AC] hover:bg-[#EEE4DA]'
                              }`}
                            >
                              {ch.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Three Decision Controls */}
                      <div className="space-y-2.5 pt-1">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              acceptRequestedTime(selectedOrder.id, timeResponseChannel);
                              setActiveTimeShareDraft(
                                timeResponseChannel === 'thread'
                                  ? null
                                  : {
                                      channel: timeResponseChannel,
                                      text: `Hello! Your requested delivery/collection time of ${origTimeLabel} has been accepted and confirmed by Chef Mima.\n\nChef Mima\nMima’s Pantry & Bake Studio`
                                    }
                              );
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 text-xs font-bold transition shadow-2xs"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Accept Requested Time
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const declinedMsg = buildOwnerDeclinedTimeMessage();
                              declineRequestedTime(selectedOrder.id, timeResponseChannel);
                              setActiveTimeShareDraft(
                                timeResponseChannel === 'thread'
                                  ? null
                                  : { channel: timeResponseChannel, text: declinedMsg }
                              );
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 hover:bg-red-800 text-white px-3.5 py-2 text-xs font-bold transition shadow-2xs"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Decline Requested Time
                          </button>
                        </div>

                        {/* Propose Another Time (any time accepted, even outside usual operating hours) */}
                        <div className="flex flex-col sm:flex-row gap-2 pt-1">
                          <input
                            type="text"
                            value={proposedTimeInput}
                            onChange={(e) => setProposedTimeInput(e.target.value)}
                            placeholder="Propose any alternative time (e.g., 4:30 PM or Tomorrow 10:00 AM)"
                            className="flex-1 rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const clean = proposedTimeInput.trim();
                              if (!clean) {
                                notify('Enter a proposed alternative time first.', 'warning');
                                return;
                              }
                              const proposedMsg = buildOwnerProposedTimeMessage(clean);
                              proposeAlternativeTime(selectedOrder.id, clean, timeResponseChannel);
                              setActiveTimeShareDraft(
                                timeResponseChannel === 'thread'
                                  ? null
                                  : { channel: timeResponseChannel, text: proposedMsg }
                              );
                            }}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#4D0E13] hover:bg-[#34080C] text-white px-4 py-2 text-xs font-bold transition shrink-0"
                          >
                            <Send className="w-3.5 h-3.5 text-[#C8A49F]" />
                            Propose Another Time
                          </button>
                        </div>
                        <p className="text-[10px] text-[#735659] italic">
                          You can accept, adjust, or decline any requested time—even outside regular operating hours.
                        </p>
                      </div>

                      {/* WhatsApp / Social Dispatch Helper Box when owner sends via WhatsApp or Social */}
                      {activeTimeShareDraft && (
                        <div className="rounded-xl border border-[#C8A49F] bg-white p-3.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#4D0E13]">
                              Ready to Send via{' '}
                              {activeTimeShareDraft.channel === 'whatsapp'
                                ? 'WhatsApp'
                                : selectedOrder.customerSocialPlatform || 'Social Media'}
                            </span>
                            <button
                              type="button"
                              onClick={() => setActiveTimeShareDraft(null)}
                              className="text-[10px] font-semibold text-[#735659] hover:text-[#2D161A]"
                            >
                              Dismiss
                            </button>
                          </div>
                          <p className="text-[11px] text-[#2D161A] whitespace-pre-line bg-[#FAF7F2] p-2.5 rounded-lg border border-[#EDE2D8]">
                            {activeTimeShareDraft.text}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {activeTimeShareDraft.channel === 'whatsapp' && normWaClient && (
                              <a
                                href={`https://wa.me/${normWaClient}?text=${encodeURIComponent(activeTimeShareDraft.text)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] hover:bg-[#20BE59] text-white px-3 py-1.5 text-[11px] font-bold transition"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                Send on WhatsApp
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                if (typeof navigator !== 'undefined' && navigator.clipboard) {
                                  void navigator.clipboard.writeText(activeTimeShareDraft.text);
                                }
                                notify('Time response message copied!', 'success');
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8C4AC] bg-[#EEE4DA] hover:bg-[#F6EFEA] text-[#34080C] px-3 py-1.5 text-[11px] font-bold transition"
                            >
                              <Copy className="w-3.5 h-3.5 text-[#4D0E13]" />
                              Copy Exact Message
                            </button>
                          </div>
                        </div>
                      )}

                      {selectedOrder.timeDecisionHistory && selectedOrder.timeDecisionHistory.length > 0 && (
                        <div className="pt-2 border-t border-[#E6D9CD] space-y-1">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#735659] block">
                            Time Decision History
                          </span>
                          <div className="space-y-0.5 text-[10px] text-[#52393B]">
                            {selectedOrder.timeDecisionHistory.slice(-4).map((h) => (
                              <div key={h.id} className="flex items-center justify-between gap-2">
                                <span className="capitalize">
                                  {h.action.replace(/_/g, ' ')}: <strong>{h.timeLabel}</strong>
                                  {h.channel ? ` (${h.channel})` : ''}
                                </span>
                                <span className="text-[#735659] tabular-nums shrink-0">
                                  {new Date(h.timestamp).toLocaleTimeString('en-GB', {
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  })}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* DIRECT PDF DISPATCH PANEL FOR WHATSAPP & SOCIAL MEDIA CLIENTS */}
                {(selectedOrder.dispatchChannelPreference === 'whatsapp' ||
                  selectedOrder.dispatchChannelPreference === 'social') && (() => {
                  const bk = getOrderPaymentBreakdown(selectedOrder);
                  const platformName =
                    selectedOrder.dispatchChannelPreference === 'whatsapp'
                      ? 'WhatsApp'
                      : selectedOrder.customerSocialPlatform || 'Social Media';
                  const handleLabel =
                    selectedOrder.dispatchChannelPreference === 'whatsapp'
                      ? selectedOrder.customerPhone
                      : selectedOrder.customerSocial || selectedOrder.customerPhone;
                  const rawDigits = (selectedOrder.customerPhone || '').replace(/[^\d]/g, '');
                  const normWaPhone = rawDigits.startsWith('0')
                    ? `234${rawDigits.slice(1)}`
                    : rawDigits;

                  return (
                    <div className="rounded-2xl border-2 border-[#4D0E13] bg-white p-4 space-y-3 text-xs shadow-2xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE2D8] pb-2.5">
                        <div className="space-y-0.5">
                          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#4D0E13] flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5" />
                            PDF Required for {platformName} ({handleLabel})
                          </span>
                          <p className="text-[11px] text-[#52393B]">
                            Client requested {platformName}. Tap any PDF button below to share or save the document in official PDF format and send directly to their {platformName} chat.
                          </p>
                        </div>
                        {selectedOrder.dispatchChannelPreference === 'whatsapp' && normWaPhone && (
                          <a
                            href={`https://wa.me/${normWaPhone}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] hover:bg-[#20BE59] text-white px-3 py-1.5 text-[11px] font-bold transition shrink-0"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Open WhatsApp Chat
                          </a>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {isSelectedCustomOrJoint && (
                          <button
                            type="button"
                            onClick={() => void handleSendOrderPdfToClientPlatform('specification')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#4D0E13] hover:bg-[#34080C] text-white px-4 py-2 text-xs font-bold transition shadow-xs"
                          >
                            <Share2 className="w-3.5 h-3.5 text-[#C8A49F]" />
                            Send Specification PDF to {platformName}
                          </button>
                        )}

                        {bk.isSplitPayment ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleSendOrderPdfToClientPlatform('invoice', 'initial')}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#34080C] hover:bg-[#4D0E13] text-white px-4 py-2 text-xs font-bold transition shadow-xs"
                            >
                              <Share2 className="w-3.5 h-3.5 text-[#C8A49F]" />
                              Send 1st ({bk.initialPercent}%) Invoice PDF to {platformName}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleSendOrderPdfToClientPlatform('invoice', 'final')}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-[#4D0E13] bg-[#F6EFEA] hover:bg-[#EEE4DA] text-[#4D0E13] px-4 py-2 text-xs font-bold transition"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                              Send 2nd ({bk.finalPercent}%) Final Invoice PDF
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleSendOrderPdfToClientPlatform('invoice', 'full')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#34080C] hover:bg-[#4D0E13] text-white px-4 py-2 text-xs font-bold transition shadow-xs"
                          >
                            <Share2 className="w-3.5 h-3.5 text-[#C8A49F]" />
                            {bk.isBakedGoodsOnly
                              ? `Send Paid Invoice PDF to ${platformName}`
                              : `Send 100% Invoice PDF to ${platformName}`}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* OWNER LOYALTY REWARDS TRIGGER CARD (Per-Customer) */}
                {(() => {
                  const selectedPhone = selectedOrder.customerPhone || '';
                  const phoneDigits = selectedPhone.replace(/[^\d]/g, '').slice(-10);
                  const customerPastOrders = orders.filter(
                    (o) => o.customerPhone.replace(/[^\d]/g, '').slice(-10) === phoneDigits
                  );
                  const completedOrdersForClient = customerPastOrders.filter((o) => o.status === 'completed').length;
                  const selectedLoyalty = getLoyaltyByPhone(selectedPhone);
                  const isLoyaltyActive = Boolean(selectedLoyalty?.loyaltyEnabled);
                  const safeGoal = Math.max(50, selectedLoyalty?.goalPoints || 1000);
                  const pct = selectedLoyalty
                    ? Math.min(100, Math.round((selectedLoyalty.points / safeGoal) * 100))
                    : 0;

                  return (
                    <div className="rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/65 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Award className="w-4 h-4 text-[#4D0E13] shrink-0" />
                          <strong className="font-serif text-sm text-[#2D161A]">
                            Customer Loyalty Tracker
                          </strong>
                          {isLoyaltyActive ? (
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300">
                              Active · {selectedLoyalty?.points.toLocaleString()} / {safeGoal.toLocaleString()} pts ({pct}%)
                            </span>
                          ) : (
                            <span className="text-[10px] font-medium text-[#735659]">
                              Not yet unlocked on client profile
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#52393B]">
                          History: <strong>{customerPastOrders.length}</strong> order(s) ({completedOrdersForClient} completed). Trigger this once a client has been loyal so their progress bar appears in their profile.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {!isLoyaltyActive ? (
                          <button
                            type="button"
                            onClick={() =>
                              void activateCustomerLoyalty(selectedPhone, {
                                initialPoints: Math.max(200, completedOrdersForClient * 200)
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#4D0E13] hover:bg-[#34080C] text-[#EEE4DA] px-3.5 py-2 text-[11px] font-bold transition shadow-xs"
                          >
                            <Award className="w-3.5 h-3.5 text-[#C8A49F]" />
                            Trigger Loyalty Tracker
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => void adjustCustomerLoyaltyPoints(selectedPhone, 100, 'add')}
                              className="rounded-lg bg-[#4D0E13] hover:bg-[#34080C] text-white px-2.5 py-1.5 text-[11px] font-bold transition"
                            >
                              +100 pts
                            </button>
                            <button
                              type="button"
                              onClick={() => void adjustCustomerLoyaltyPoints(selectedPhone, 250, 'add')}
                              className="rounded-lg border border-[#4D0E13] bg-white hover:bg-[#EEE4DA] text-[#4D0E13] px-2.5 py-1.5 text-[11px] font-bold transition"
                            >
                              +250 pts
                            </button>
                            <button
                              type="button"
                              onClick={() => setActiveTab('loyalty')}
                              className="rounded-lg border border-[#D8C4AC] bg-white hover:bg-[#F5ECE6] text-[#2D161A] px-2.5 py-1.5 text-[11px] font-semibold transition"
                            >
                              Manage
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* Order-Wide Client Inspiration Pictures Gallery (View Full Size & Save to Device) */}
                {(() => {
                  const orderInspoEntries = extractOrderInspoPhotos(selectedOrder.items);
                  if (orderInspoEntries.length === 0) return null;
                  return (
                    <div className="p-4 sm:p-5 rounded-2xl bg-[#F6EFEA]/85 border border-[#C8A49F] space-y-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C4AC] pb-2.5">
                        <div className="flex items-center gap-2">
                          <ImageIcon className="w-4 h-4 text-[#4D0E13] shrink-0" />
                          <div>
                            <strong className="font-serif text-sm text-[#2D161A] block">
                              Client Inspiration Pictures ({orderInspoEntries.length})
                            </strong>
                            <span className="text-[11px] text-[#735659]">
                              Tap any photo to view full size or save directly to your device.
                            </span>
                          </div>
                        </div>
                        {orderInspoEntries.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleSaveAllOrderInspo(
                                orderInspoEntries,
                                selectedOrder.orderNumber
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-3 py-1.5 text-[11px] font-bold transition shadow-2xs"
                          >
                            <Download className="w-3.5 h-3.5 text-[#C8A49F]" />
                            Save All ({orderInspoEntries.length})
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                        {orderInspoEntries.map((entry, idx) => (
                          <div
                            key={`order-inspo-${idx}`}
                            className="rounded-xl border border-[#D8C4AC] bg-white p-2 space-y-2 shadow-2xs"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                openInspoViewer(
                                  selectedOrder.orderNumber,
                                  orderInspoEntries,
                                  idx
                                )
                              }
                              className="group relative block w-full aspect-square rounded-lg overflow-hidden border border-[#EEE4DA] bg-[#FAF7F2]"
                              title={`View inspo picture ${idx + 1} (${entry.itemName})`}
                            >
                              <img
                                src={entry.url}
                                alt={`${entry.itemName} inspiration ${idx + 1}`}
                                className="w-full h-full object-cover group-hover:scale-105 transition duration-200"
                              />
                            </button>
                            <span className="block text-[10px] font-semibold text-[#52393B] overflow-x-auto whitespace-nowrap no-scrollbar">
                              {entry.itemName}
                            </span>
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  openInspoViewer(
                                    selectedOrder.orderNumber,
                                    orderInspoEntries,
                                    idx
                                  )
                                }
                                className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#D8C4AC] bg-[#EEE4DA] hover:bg-[#F6EFEA] text-[#2D161A] py-1.5 text-[10px] font-bold transition"
                              >
                                <Eye className="w-3 h-3 text-[#4D0E13]" />
                                View
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleSaveSingleInspo(
                                    entry.url,
                                    selectedOrder.orderNumber,
                                    idx
                                  )
                                }
                                className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#4D0E13] hover:bg-[#3D0A0F] text-white py-1.5 text-[10px] font-bold transition"
                              >
                                <Download className="w-3 h-3 text-[#C8A49F]" />
                                Save
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Ordered Items Box (Separates Joint Custom Cake vs Baked Goods Components) */}
                {resolveOrderCategory(selectedOrder) === 'joint' ? (
                  <div className="space-y-3 text-xs">
                    <div className="p-4 rounded-2xl bg-[#F6EFEA]/80 border border-[#C8A49F] space-y-2">
                      <div className="flex items-center justify-between gap-2 border-b border-[#D8C4AC] pb-1.5">
                        <span className="font-mono text-[10px] uppercase tracking-wider font-bold text-[#4D0E13]">
                          Component 1 · Bespoke Custom Cake (Split Eligible: 100% or 60%/40%)
                        </span>
                        <span className="font-mono font-bold text-[#4D0E13]">
                          ₦{getOrderPaymentBreakdown(selectedOrder).customCakeSubtotal.toLocaleString()}
                        </span>
                      </div>
                      {selectedOrder.items
                        .filter((i) => i.type === 'custom_cake')
                        .map((item) => (
                          <SubmittedCakeOrderCard
                            key={item.id}
                            item={item}
                            order={selectedOrder}
                            bakeryLocation={bakerySettings.location}
                            cakeFillings={cakeFillings}
                            decorations={decorations}
                            acrylicBoxPrices={acrylicBoxPrices}
                            isSpecIssued={Boolean(
                              selectedOrder.specificationGenerated &&
                                selectedOrder.specification
                            )}
                            showOwnerPhotoActions
                            onViewPhoto={(photos, idx, itemName) =>
                              openInspoViewer(
                                selectedOrder.orderNumber,
                                photos.map((url) => ({
                                  url,
                                  itemName,
                                  itemType: item.type
                                })),
                                idx
                              )
                            }
                            onSavePhoto={(url, orderNum, idx) =>
                              void handleSaveSingleInspo(url, orderNum, idx)
                            }
                          />
                        ))}
                    </div>

                    <div className="p-4 rounded-2xl bg-[#EEE4DA]/70 border border-[#D8C4AC] space-y-2">
                      <div className="flex items-center justify-between gap-2 border-b border-[#D8C4AC] pb-1.5">
                        <span className="font-mono text-[10px] uppercase tracking-wider font-bold text-[#34080C]">
                          Component 2 · Baked Goods Total (100% Payment Upfront · Non-Splittable)
                        </span>
                        <span className="font-mono font-bold text-[#2D161A]">
                          ₦{getOrderPaymentBreakdown(selectedOrder).bakedGoodsSubtotal.toLocaleString()}
                        </span>
                      </div>
                      {selectedOrder.items
                        .filter((i) => i.type !== 'custom_cake')
                        .map((item) => {
                          const photos = extractItemInspoPhotos(item);
                          const itemEntries: OrderInspoPhotoEntry[] = photos.map((url) => ({
                            url,
                            itemName: item.name,
                            itemType: item.type
                          }));
                          return (
                            <div key={item.id} className="space-y-1.5 border-b border-[#D8C4AC]/70 pb-2 last:border-b-0 last:pb-0">
                              <strong className="font-bold text-sm text-[#2D161A] block">
                                {item.quantity} × {item.name}
                              </strong>
                              <p className="text-[#52393B] leading-relaxed whitespace-pre-line">{item.details}</p>
                              {photos.length > 0 && (
                                <div className="pt-1 space-y-1.5">
                                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#4D0E13] font-bold block">
                                    Client Inspo Pictures ({photos.length})
                                  </span>
                                  <div className="flex flex-wrap gap-2.5">
                                    {photos.map((url, idx) => (
                                      <div
                                        key={`${item.id}_photo_${idx}`}
                                        className="rounded-xl border border-[#C8A49F] bg-white p-1.5 space-y-1.5"
                                      >
                                        <button
                                          type="button"
                                          onClick={() =>
                                            openInspoViewer(
                                              selectedOrder.orderNumber,
                                              itemEntries,
                                              idx
                                            )
                                          }
                                          className="block w-20 h-20 rounded-lg overflow-hidden border border-[#EEE4DA] hover:opacity-90 transition"
                                        >
                                          <img
                                            src={url}
                                            alt={`Cupcake or item inspiration ${idx + 1}`}
                                            className="w-full h-full object-cover"
                                          />
                                        </button>
                                        <div className="flex items-center gap-1">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              openInspoViewer(
                                                selectedOrder.orderNumber,
                                                itemEntries,
                                                idx
                                              )
                                            }
                                            className="flex-1 rounded bg-[#EEE4DA] hover:bg-[#F6EFEA] text-[#2D161A] px-1.5 py-0.5 text-[10px] font-bold"
                                          >
                                            View
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void handleSaveSingleInspo(
                                                url,
                                                selectedOrder.orderNumber,
                                                idx
                                              )
                                            }
                                            className="flex-1 rounded bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-1.5 py-0.5 text-[10px] font-bold"
                                          >
                                            Save
                                          </button>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-[#EEE4DA]/60 border border-[#D8C4AC] text-xs space-y-3">
                    {selectedOrder.items.map((item) => {
                      if (item.type === 'custom_cake') {
                        return (
                          <SubmittedCakeOrderCard
                            key={item.id}
                            item={item}
                            order={selectedOrder}
                            bakeryLocation={bakerySettings.location}
                            cakeFillings={cakeFillings}
                            decorations={decorations}
                            acrylicBoxPrices={acrylicBoxPrices}
                            isSpecIssued={Boolean(
                              selectedOrder.specificationGenerated &&
                                selectedOrder.specification
                            )}
                            showOwnerPhotoActions
                            onViewPhoto={(photos, idx, itemName) =>
                              openInspoViewer(
                                selectedOrder.orderNumber,
                                photos.map((url) => ({
                                  url,
                                  itemName,
                                  itemType: item.type
                                })),
                                idx
                              )
                            }
                            onSavePhoto={(url, orderNum, idx) =>
                              void handleSaveSingleInspo(url, orderNum, idx)
                            }
                          />
                        );
                      }
                      const photos = extractItemInspoPhotos(item);
                      const itemEntries: OrderInspoPhotoEntry[] = photos.map((url) => ({
                        url,
                        itemName: item.name,
                        itemType: item.type
                      }));
                      return (
                        <div key={item.id} className="space-y-1.5 border-b border-[#D8C4AC] pb-2 last:border-b-0 last:pb-0">
                          <strong className="font-bold text-sm text-[#2D161A] block">
                            {item.quantity} × {item.name}
                          </strong>
                          <p className="text-[#52393B] leading-relaxed whitespace-pre-line">{item.details}</p>
                          {photos.length > 0 && (
                            <div className="pt-1 space-y-1.5">
                              <span className="font-mono text-[10px] uppercase tracking-wider text-[#4D0E13] font-bold block">
                                Client Inspo Pictures ({photos.length})
                              </span>
                              <div className="flex flex-wrap gap-2.5">
                                {photos.map((url, idx) => (
                                  <div
                                    key={`${item.id}_photo_${idx}`}
                                    className="rounded-xl border border-[#C8A49F] bg-white p-1.5 space-y-1.5"
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openInspoViewer(
                                          selectedOrder.orderNumber,
                                          itemEntries,
                                          idx
                                        )
                                      }
                                      className="block w-20 h-20 rounded-lg overflow-hidden border border-[#EEE4DA] hover:opacity-90 transition"
                                    >
                                      <img
                                        src={url}
                                        alt={`Order inspiration ${idx + 1}`}
                                        className="w-full h-full object-cover"
                                      />
                                    </button>
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openInspoViewer(
                                            selectedOrder.orderNumber,
                                            itemEntries,
                                            idx
                                          )
                                        }
                                        className="flex-1 rounded bg-[#EEE4DA] hover:bg-[#F6EFEA] text-[#2D161A] px-1.5 py-0.5 text-[10px] font-bold"
                                      >
                                        View
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleSaveSingleInspo(
                                            url,
                                            selectedOrder.orderNumber,
                                            idx
                                          )
                                        }
                                        className="flex-1 rounded bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-1.5 py-0.5 text-[10px] font-bold"
                                      >
                                        Save
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* DEDICATED REVIEW PANEL: Baked Goods Fixed-Price Payment Review vs Custom Cake Specification Builder */}
                {!isSelectedCustomOrJoint ? (() => {
                  const placedDateLabel = (() => {
                    try {
                      const d = new Date(selectedOrder.createdAt);
                      if (!isNaN(d.getTime())) {
                        return d.toLocaleString('en-GB', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        });
                      }
                    } catch {}
                    return selectedOrder.createdAt;
                  })();
                  const fulfillmentDateLabel = (() => {
                    try {
                      const d = new Date(selectedOrder.scheduledDate);
                      if (!isNaN(d.getTime())) {
                        return d.toLocaleDateString('en-GB', {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric'
                        });
                      }
                    } catch {}
                    return selectedOrder.scheduledDate;
                  })();
                  const timeWindowLabel = selectedOrder.customTime
                    ? selectedOrder.customTime
                    : selectedOrder.deliveryWindow === 'morning'
                    ? 'Morning Window (9:00 AM – 11:30 AM)'
                    : selectedOrder.deliveryWindow === 'midday' || selectedOrder.deliveryWindow === 'afternoon'
                    ? 'Midday Window (12:30 PM – 3:00 PM)'
                    : 'Evening Window (4:30 PM – 7:00 PM)';
                  const expectedTotal =
                    selectedOrder.total + (localDeliveryFee - (selectedOrder.deliveryFee || 0));
                  const isConfirmedOrDone =
                    ['payment_confirmed', 'in_production', 'completed'].includes(selectedOrder.status) ||
                    Boolean(selectedOrder.paymentConfirmedAt);
                  const rawWaDigits = (selectedOrder.customerPhone || '').replace(/[^\d]/g, '');
                  const normWa = rawWaDigits.startsWith('0') ? `234${rawWaDigits.slice(1)}` : rawWaDigits;
                  const channelDisplay =
                    selectedOrder.dispatchChannelPreference === 'whatsapp'
                      ? `WhatsApp (${selectedOrder.customerPhone})`
                      : selectedOrder.dispatchChannelPreference === 'social'
                      ? `${selectedOrder.customerSocialPlatform || 'Social Media'}${selectedOrder.customerSocial ? ` · ${selectedOrder.customerSocial}` : ''}`
                      : 'Bakers’ Thread';

                  return (
                    <div className="rounded-2xl border-2 border-[#C8A49F] bg-[#F6EFEA]/75 p-5 space-y-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C4AC] pb-3">
                        <div>
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#4D0E13] font-bold block">
                            Fixed-Price Baked Goods Pre-Order · No Specification Required
                          </span>
                          <h3 className="font-serif font-bold text-lg text-[#2D161A]">
                            Payment Verification &amp; Schedule Review
                          </h3>
                        </div>
                        <span
                          className={`font-mono text-[11px] px-3 py-1 rounded-full font-bold border ${
                            isConfirmedOrDone
                              ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                              : 'bg-amber-100 text-amber-900 border-amber-300'
                          }`}
                        >
                          {isConfirmedOrDone ? 'Payment Confirmed ✓' : 'Awaiting Payment Check'}
                        </span>
                      </div>

                      {/* Pre-Order Date, Chosen Delivery Date/Time & Channel Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="rounded-xl bg-white border border-[#D8C4AC] p-3 space-y-0.5">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#735659] block">
                            Pre-Order Placed On
                          </span>
                          <strong className="text-xs text-[#2D161A] block">{placedDateLabel}</strong>
                        </div>
                        <div className="rounded-xl bg-white border border-[#D8C4AC] p-3 space-y-0.5">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#735659] block">
                            {selectedOrder.timeRequestStatus === 'accepted' ? 'Confirmed' : 'Requested'}{' '}
                            {selectedOrder.fulfillmentMethod === 'pickup' ? 'Pickup' : 'Delivery'} Date &amp; Time
                          </span>
                          <strong className="text-xs text-[#4D0E13] block">{fulfillmentDateLabel}</strong>
                          <span className="text-[11px] text-[#52393B] block">
                            {selectedOrder.timeRequestStatus === 'accepted'
                              ? selectedOrder.confirmedTimeLabel || timeWindowLabel
                              : `${timeWindowLabel} · ${
                                  selectedOrder.timeRequestStatus === 'proposed'
                                    ? `Alt Proposed (${selectedOrder.proposedTimeLabel})`
                                    : selectedOrder.timeRequestStatus === 'declined'
                                    ? 'Declined'
                                    : 'Pending Confirmation'
                                }`}
                          </span>
                        </div>
                        <div className="rounded-xl bg-white border border-[#D8C4AC] p-3 space-y-0.5">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#735659] block">
                            Chosen Dispatch / Pickup Channel
                          </span>
                          <strong className="text-xs text-[#2D161A] block">{channelDisplay}</strong>
                          <span className="text-[10px] text-[#735659] block">
                            {selectedOrder.fulfillmentMethod === 'pickup'
                              ? 'Send dispatch contact & exact location'
                              : 'Send dispatch rider phone number'}
                          </span>
                        </div>
                      </div>

                      {/* Side-by-Side Receipt Screenshot & Tally Total Check */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                        <div className="rounded-xl bg-white border border-[#D8C4AC] p-4 space-y-2.5">
                          <strong className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] block">
                            Order Tally vs Amount Paid
                          </strong>
                          <div className="divide-y divide-[#EDE2D8]">
                            {selectedOrder.items.map((item) => (
                              <div key={item.id} className="py-1.5 flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <span className="font-semibold text-[#2D161A] block">
                                    {item.quantity} × {item.name}
                                  </span>
                                  {item.details && (
                                    <span className="text-[10px] text-[#735659] block leading-snug">
                                      {item.details}
                                    </span>
                                  )}
                                </div>
                                <span className="font-mono font-bold text-[#4D0E13] shrink-0 tabular-nums">
                                  ₦{(item.unitPrice * item.quantity).toLocaleString()}
                                </span>
                              </div>
                            ))}
                          </div>
                          <div className="pt-2 border-t border-[#D8C4AC] flex items-center justify-between text-sm font-bold">
                            <span className="text-[#2D161A]">Expected Transfer Total</span>
                            <span className="font-mono text-base text-[#4D0E13] tabular-nums">
                              ₦{expectedTotal.toLocaleString()}
                            </span>
                          </div>
                          <p className="text-[10px] text-[#735659] italic">
                            Verify that the bank transfer amount on the client&apos;s receipt matches ₦{expectedTotal.toLocaleString()} before clicking confirm.
                          </p>
                        </div>

                        <div className="rounded-xl bg-white border border-[#D8C4AC] p-4 space-y-2.5">
                          <strong className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] block">
                            Uploaded Payment Receipt
                          </strong>
                          {selectedOrder.paymentProofUrl ? (
                            <div className="rounded-xl overflow-hidden border border-[#C8A49F] bg-[#F6EFEA]">
                              <img
                                src={selectedOrder.paymentProofUrl}
                                alt="Client payment screenshot"
                                className="w-full max-h-64 object-contain mx-auto"
                              />
                            </div>
                          ) : (
                            <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 p-4 text-center text-amber-900">
                              No transfer receipt screenshot attached yet.
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Automated Soft & Sweet Confirmation Message Preview + Confirm Button */}
                      <div className="rounded-xl bg-white border border-[#D8C4AC] p-4 space-y-2.5">
                        <label className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#4D0E13] block">
                          Automated Confirmation Message Sent to Client on Confirm
                        </label>
                        <textarea
                          rows={3}
                          value={sweetConfirmDraft}
                          onChange={(e) => setSweetConfirmDraft(e.target.value)}
                          className="w-full rounded-xl border border-[#D8C4AC] bg-[#FAF7F2] p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                        />
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => confirmPayment(selectedOrder.id, sweetConfirmDraft)}
                            className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2.5 text-xs font-bold transition flex items-center gap-2 shadow-xs"
                          >
                            <Check className="w-4 h-4" />
                            {isConfirmedOrDone ? 'Payment Confirmed (Resend Message)' : 'Confirm Payment & Pre-Order'}
                          </button>
                          {(selectedOrder.dispatchChannelPreference === 'whatsapp' ||
                            selectedOrder.dispatchChannelPreference === 'social') && (
                            <button
                              type="button"
                              onClick={() => void handleSendOrderPdfToClientPlatform('invoice', 'full')}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4D0E13] hover:bg-[#34080C] text-white px-4 py-2.5 text-xs font-bold transition shadow-xs"
                            >
                              <Share2 className="w-3.5 h-3.5 text-[#C8A49F]" />
                              Send Paid Invoice PDF ({selectedOrder.dispatchChannelPreference === 'whatsapp' ? 'WhatsApp' : selectedOrder.customerSocialPlatform || 'Social'})
                            </button>
                          )}
                          {normWa && (
                            <a
                              href={`https://wa.me/${normWa}?text=${encodeURIComponent(sweetConfirmDraft)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] hover:bg-[#20BE59] text-white px-4 py-2.5 text-xs font-bold transition"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              WhatsApp Chat
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (typeof navigator !== 'undefined' && navigator.clipboard) {
                                void navigator.clipboard.writeText(sweetConfirmDraft);
                              }
                              notify(`Confirmation message copied for ${channelDisplay}!`, 'success');
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8C4AC] bg-[#EEE4DA] hover:bg-[#F6EFEA] text-[#34080C] px-3.5 py-2.5 text-xs font-bold transition"
                          >
                            <Copy className="w-3.5 h-3.5 text-[#4D0E13]" />
                            Copy Note for {selectedOrder.customerSocialPlatform || 'DM'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })() : (() => {
                  const extractedSpec = extractCakeSpecSummary(
                    selectedOrder,
                    cakeFillings,
                    decorations,
                    acrylicBoxPrices
                  );
                  const grandSpecTotal =
                    specTotal + (selectedOrder.rushFee || 0) + localDeliveryFee;
                  const formattedSpecText = buildFormattedSpecShareText({
                    order: selectedOrder,
                    summary: extractedSpec,
                    specLines,
                    specTotal,
                    deliveryFee: localDeliveryFee,
                    bakerySettings,
                    clientNotes: specClientNotes
                  });

                  const rawClientWaDigits = (selectedOrder.customerPhone || '').replace(/[^\d]/g, '');
                  const normalizedClientWa = rawClientWaDigits.startsWith('0')
                    ? `234${rawClientWaDigits.slice(1)}`
                    : rawClientWaDigits;
                  const clientPreferredChannel = selectedOrder.dispatchChannelPreference || 'thread';
                  const clientSocialDesc = selectedOrder.customerSocial
                    ? `${selectedOrder.customerSocialPlatform || 'Social'}: ${selectedOrder.customerSocial}`
                    : selectedOrder.customerSocialPlatform || 'Social Media';

                  return (
                    <div className="rounded-2xl border border-[#C8A49F] bg-[#F6EFEA]/70 p-5 space-y-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-[#4D0E13]" />
                          <strong className="font-serif font-bold text-base text-[#2D161A]">
                            Chef&apos;s Custom Cake Pricing &amp; Specification
                          </strong>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={handleAutoPopulateSpecFromCatalog}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#D8C4AC] bg-white hover:bg-[#EEE4DA] text-[#4D0E13] px-2.5 py-1 text-[11px] font-semibold transition"
                          >
                            <RefreshCw className="w-3 h-3" />
                            Auto-Fill Fillings &amp; Decor
                          </button>
                          <span className="font-mono font-bold text-[#4D0E13] bg-white px-3 py-1 rounded-lg border border-[#C8A49F] tabular-nums">
                            Spec Total: ₦{specTotal.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      {/* Structured Client & Custom Cake Specification Summary Preview */}
                      {(() => {
                        const liveSnapshot = buildLiveOrderSnapshotForPdf(selectedOrder);
                        const structuredPreview = buildStructuredInvoiceData({
                          order: liveSnapshot,
                          specification: liveSnapshot.specification,
                          docType: 'specification',
                          stage: 'full',
                          bakerySettings,
                          menuItems,
                          cakeFillings,
                          decorations
                        });
                        const specBanner = structuredPreview.breakdown.isJointOrder
                          ? 'BESPOKE JOINT CAKE SPECIFICATION'
                          : 'BESPOKE CUSTOM CAKE SPECIFICATION';

                        if (structuredPreview.customCakeSections.length > 0) {
                          return (
                            <div className="rounded-xl border border-[#D8C4AC] bg-white p-4 sm:p-5 space-y-5">
                              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#D8C4AC] pb-3">
                                <div>
                                  <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#4D0E13] font-bold block">
                                    {specBanner}
                                  </span>
                                  <h4 className="font-serif font-bold text-base text-[#2D161A] mt-0.5">
                                    {structuredPreview.customCakeSections[0]?.cakeName || extractedSpec.categoryHeading}
                                  </h4>
                                  <span className="text-[11px] text-[#735659] block mt-0.5">
                                    Client: <strong className="text-[#2D161A]">{selectedOrder.customerName}</strong>
                                  </span>
                                </div>
                                <span className="font-mono text-[11px] font-bold text-[#4D0E13]">
                                  {structuredPreview.customCakeSections[0]?.orderQuantityLabel
                                    ? `${structuredPreview.customCakeSections[0].orderQuantityLabel} · `
                                    : ''}
                                  Order Ref: {selectedOrder.orderNumber}
                                </span>
                              </div>

                              {structuredPreview.customCakeSections.map((cakeSec) => (
                                <div key={cakeSec.id} className="space-y-4">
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
                          <div className="rounded-xl border border-[#D8C4AC] bg-white p-4 space-y-2">
                            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EDE2D8] pb-2">
                              <div>
                                <span className="text-[10px] font-mono uppercase tracking-wider text-[#735659] block">
                                  Client: <strong className="text-[#2D161A] font-sans text-xs">{selectedOrder.customerName}</strong>
                                </span>
                                <h4 className="font-serif font-bold text-sm text-[#4D0E13]">
                                  {extractedSpec.categoryHeading}
                                </h4>
                              </div>
                              <span className="font-mono text-[11px] font-bold text-[#4D0E13]">
                                Order Ref: {selectedOrder.orderNumber}
                              </span>
                            </div>
                            <div className="space-y-1.5 text-[11px] sm:text-xs">
                              {specLines.map((line) => (
                                <div key={line.id} className="flex items-start justify-between gap-3 py-0.5">
                                  <span className="text-[#2D161A] leading-snug">{line.description}</span>
                                  <span className="font-mono font-bold text-[#4D0E13] whitespace-nowrap tabular-nums">
                                    ₦{(line.amount || 0).toLocaleString()}
                                  </span>
                                </div>
                              ))}
                            </div>
                            <div className="flex items-center justify-between border-t border-[#D8C4AC] pt-2 font-bold text-xs sm:text-sm text-[#2D161A]">
                              <span>FINAL QUOTATION</span>
                              <span className="font-mono text-[#4D0E13] tabular-nums">
                                ₦{grandSpecTotal.toLocaleString()}
                              </span>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Base Cake Cost + Extra Charges Checkboxes */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white p-3.5 rounded-xl border border-[#D8C4AC]">
                        <div>
                          <label className="font-bold text-[#4D0E13] block mb-1">
                            Flavors / Base Sponge Cost (₦):
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={baseCakeCost === 0 ? '' : baseCakeCost}
                            onChange={(e) => handleBaseCostChange(parseInt(e.target.value, 10) || 0)}
                            placeholder="Enter flavors/base cost (e.g. 35000)"
                            className="w-full rounded-lg border border-[#D8C4AC] p-2 text-xs font-mono font-bold text-[#2D161A]"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="font-bold text-[#4D0E13] block">Quick Extra Charges:</label>
                          {EXTRA_CHARGES.map((ec) => {
                            const checked = specLines.some((l) => l.id === ec.id);
                            return (
                              <label key={ec.id} className="flex items-center gap-2 cursor-pointer text-[11px] text-[#2D161A]">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleExtraCharge(ec)}
                                  className="accent-[#4D0E13]"
                                />
                                <span>
                                  {ec.label} (+₦{ec.amount.toLocaleString()})
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>

                      {/* Itemized Line Items Editor */}
                      <div className="space-y-2 bg-white p-3.5 rounded-xl border border-[#D8C4AC]">
                        {specLines.map((line) => (
                          <div key={line.id} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={line.description}
                              onChange={(e) => handleUpdateSpecLine(line.id, e.target.value, line.amount)}
                              className="flex-1 rounded-lg border border-[#D8C4AC] p-2 text-xs text-[#2D161A]"
                              placeholder="Line item description"
                            />
                            <div className="flex items-center gap-1 shrink-0">
                              <span className="text-[#4D0E13] font-mono">₦</span>
                              <input
                                type="number"
                                value={line.amount}
                                onChange={(e) => handleUpdateSpecLine(line.id, line.description, parseInt(e.target.value, 10) || 0)}
                                className="w-24 rounded-lg border border-[#D8C4AC] p-2 text-xs font-mono font-bold text-[#2D161A]"
                              />
                            </div>
                            {specLines.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveSpecLine(line.id)}
                                className="text-red-600 hover:text-red-700 p-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))}

                        <button
                          type="button"
                          onClick={handleAddSpecLine}
                          className="text-xs font-semibold text-[#4D0E13] hover:underline flex items-center gap-1 pt-1"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Custom Line Item
                        </button>
                      </div>

                      {/* Client Notes on Specification */}
                      <div>
                        <label className="font-bold text-[#4D0E13] block mb-1">Specification Note Visible to Client:</label>
                        <input
                          type="text"
                          value={specClientNotes}
                          onChange={(e) => setSpecClientNotes(e.target.value)}
                          className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A]"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={handleUpdateAndResendSpec}
                            className="rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-5 py-2.5 text-xs font-bold transition flex items-center gap-2 shadow-xs"
                          >
                            <Send className="w-3.5 h-3.5 text-[#C8A49F]" />
                            {selectedOrder.specificationGenerated
                              ? 'Update & Resend Specification'
                              : 'Generate & Send Specification'}
                          </button>

                          <button
                            type="button"
                            onClick={handlePrintCurrentSpecSheet}
                            className="rounded-xl border border-[#4D0E13] bg-white hover:bg-[#EEE4DA] text-[#4D0E13] px-4 py-2.5 text-xs font-bold transition flex items-center gap-1.5"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Print Spec Sheet
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {selectedOrder.specificationGenerated ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Sent to Client
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
                              <Clock className="w-3.5 h-3.5" /> Draft Only · Not Sent Yet
                            </span>
                          )}

                          {selectedOrder.specification?.agreedByClient && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full border border-emerald-300">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Client Agreed
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Send to Client Through the Means They Selected (PDF Format for WhatsApp & Social Platforms) */}
                      <div className="rounded-xl border border-[#D8C4AC] bg-white p-3.5 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#4D0E13]">
                            Send Specification via Client&apos;s Chosen Means
                          </span>
                          <span className="text-[11px] font-semibold text-[#52393B] bg-[#EEE4DA] px-2.5 py-0.5 rounded-md border border-[#D8C4AC]">
                            Chosen: {clientPreferredChannel === 'whatsapp' ? 'WhatsApp (PDF)' : clientPreferredChannel === 'social' ? `${clientSocialDesc} (PDF)` : 'Bakers’ Threads'}
                          </span>
                        </div>
                        {(clientPreferredChannel === 'whatsapp' || clientPreferredChannel === 'social') ? (
                          <div className="space-y-2.5">
                            <p className="text-[11px] text-[#52393B]">
                              Everything sent to <strong>{clientPreferredChannel === 'whatsapp' ? 'WhatsApp' : clientSocialDesc}</strong> is sent in official <strong>PDF format</strong>. Tap the PDF button below to share directly or save &amp; send.
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void handleSendOrderPdfToClientPlatform('specification')}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#4D0E13] hover:bg-[#34080C] text-white px-4 py-2 text-xs font-bold transition shadow-xs"
                              >
                                <Share2 className="w-3.5 h-3.5 text-[#C8A49F]" />
                                Send Specification PDF to{' '}
                                {clientPreferredChannel === 'whatsapp'
                                  ? 'WhatsApp'
                                  : selectedOrder.customerSocialPlatform || 'Social Media'}
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  handleUpdateAndResendSpec();
                                  generateOrderPdf(
                                    buildLiveOrderSnapshotForPdf(selectedOrder),
                                    'specification',
                                    bakerySettings,
                                    'full',
                                    { menuItems, cakeFillings, decorations }
                                  );
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8A49F] bg-[#F6EFEA] hover:bg-[#EEE4DA] text-[#4D0E13] px-3.5 py-2 text-xs font-bold transition"
                              >
                                <Download className="w-3.5 h-3.5" />
                                Download Spec PDF
                              </button>

                              {clientPreferredChannel === 'whatsapp' && normalizedClientWa && (
                                <a
                                  href={`https://wa.me/${normalizedClientWa}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] hover:bg-[#20BE59] text-white px-3.5 py-2 text-xs font-bold transition"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  Open WhatsApp Chat
                                </a>
                              )}

                              {localCustomerEmail.trim() && (
                                <a
                                  href={`mailto:${encodeURIComponent(localCustomerEmail.trim())}?subject=${encodeURIComponent(`${bakerySettings.bakeryName} Specification · ${selectedOrder.orderNumber}`)}&body=${encodeURIComponent(formattedSpecText)}`}
                                  onClick={() => handleUpdateAndResendSpec()}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-[#D8C4AC] hover:bg-[#EEE4DA] text-[#2D161A] px-3.5 py-2 text-xs font-semibold transition"
                                >
                                  <Mail className="w-3.5 h-3.5 text-[#4D0E13]" />
                                  Email Client Spec
                                </a>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            {normalizedClientWa && (
                              <button
                                type="button"
                                onClick={() => void handleSendOrderPdfToClientPlatform('specification')}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#F6EFEA] border border-[#C8A49F] text-[#4D0E13] hover:bg-[#EEE4DA] px-3.5 py-2 text-xs font-bold transition"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                                Send Spec PDF to WhatsApp
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => void handleSendOrderPdfToClientPlatform('specification')}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#F6EFEA] border border-[#C8A49F] text-[#4D0E13] hover:bg-[#EEE4DA] px-3.5 py-2 text-xs font-bold transition"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Send / Save Spec PDF
                            </button>

                            {localCustomerEmail.trim() && (
                              <a
                                href={`mailto:${encodeURIComponent(localCustomerEmail.trim())}?subject=${encodeURIComponent(`${bakerySettings.bakeryName} Specification · ${selectedOrder.orderNumber}`)}&body=${encodeURIComponent(formattedSpecText)}`}
                                onClick={() => handleUpdateAndResendSpec()}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-[#D8C4AC] hover:bg-[#EEE4DA] text-[#2D161A] px-3.5 py-2 text-xs font-semibold transition"
                              >
                                <Mail className="w-3.5 h-3.5 text-[#4D0E13]" />
                                Email Client Spec
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* Status, Delivery Fee, Dispatch Rider & Private Notes */}
                <div className="space-y-4 pt-1 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                        STATUS
                      </label>
                      <select
                        value={localStatus}
                        onChange={(e) => setLocalStatus(e.target.value as OrderStatus)}
                        className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 font-medium text-xs text-[#2D161A]"
                      >
                        <option value="pending">Pending</option>
                        {isSelectedCustomOrJoint && <option value="negotiation">Negotiation / Specs sent</option>}
                        {isSelectedCustomOrJoint && <option value="client_agreed">Client agreed</option>}
                        {isSelectedCustomOrJoint && <option value="invoice_sent">Invoice sent</option>}
                        <option value="payment_proof_received">Confirmed / Proof of payment received</option>
                        <option value="payment_confirmed">Payment confirmed</option>
                        <option value="in_production">In production</option>
                        <option value="completed">Completed (Collected / Delivered)</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                      <span className="text-[10px] text-[#735659] block mt-1">
                        Changing status automatically emails the client if an email is on file.
                      </span>
                    </div>

                    <div>
                      <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                        DELIVERY LOGISTICS FEE (₦)
                      </label>
                      <input
                        type="number"
                        value={localDeliveryFee || ''}
                        onChange={(e) => setLocalDeliveryFee(parseInt(e.target.value, 10) || 0)}
                        placeholder="0 (Courier service charge depends on client)"
                        className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 font-mono text-xs text-[#2D161A]"
                      />
                      <span className="text-[10px] text-[#735659] block mt-1">
                        Keep at ₦0 when dispatch courier service charge depends on the client upon delivery.
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                      CLIENT EMAIL (FOR AUTO STATUS EMAILS)
                    </label>
                    <input
                      type="email"
                      value={localCustomerEmail}
                      onChange={(e) => setLocalCustomerEmail(e.target.value)}
                      placeholder="client@example.com (optional)"
                      className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A]"
                    />
                  </div>

                  {selectedOrder.fulfillmentMethod === 'delivery' ? (
                    <div className="space-y-3 rounded-2xl border border-[#D8C4AC] bg-[#F6EFEA]/65 p-4">
                      <div>
                        <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                          DISPATCH RIDER NUMBER (CLIENT CHOSE:{' '}
                          {selectedOrder.dispatchChannelPreference === 'whatsapp'
                            ? 'WHATSAPP'
                            : selectedOrder.dispatchChannelPreference === 'social'
                            ? 'SOCIAL MEDIA'
                            : 'BAKERS’ THREADS'}
                          )
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="tel"
                            value={localDispatchRider}
                            onChange={(e) => setLocalDispatchRider(e.target.value)}
                            placeholder="Enter rider phone number"
                            className="flex-1 rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A]"
                          />
                          <button
                            type="button"
                            onClick={handleSendRiderToThread}
                            className="rounded-xl bg-[#4D0E13] hover:bg-[#34080C] text-white px-4 py-2 text-xs font-bold transition shrink-0"
                          >
                            Send Rider to Client
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                          INDEPENDENT COURIER SERVICE FEE NOTE
                        </label>
                        <input
                          type="text"
                          value={localCourierFeeNote}
                          onChange={(e) => setLocalCourierFeeNote(e.target.value)}
                          placeholder="Courier service charge depends on your location and is settled independently with the rider."
                          className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A]"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="rounded-2xl border border-[#D8C4AC] bg-[#F6EFEA]/65 p-4 space-y-2.5">
                        <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block">
                          PICKUP DISPATCH CONTACT &amp; EXACT LOCATION (CLIENT CHOSE:{' '}
                          {selectedOrder.dispatchChannelPreference === 'whatsapp'
                            ? 'WHATSAPP'
                            : selectedOrder.dispatchChannelPreference === 'social'
                            ? (selectedOrder.customerSocialPlatform || 'SOCIAL MEDIA').toUpperCase()
                            : 'BAKERS’ THREADS'}
                          )
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="tel"
                            value={localDispatchRider}
                            onChange={(e) => setLocalDispatchRider(e.target.value)}
                            placeholder="Enter studio dispatch / pickup coordinator number"
                            className="flex-1 rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!localDispatchRider.trim()) {
                                notify('Enter a dispatch / pickup contact phone number first.', 'warning');
                                return;
                              }
                              const locNote = `Exact Pickup Location: ${bakerySettings.location}${selectedOrder.pickupCode ? ` · Pickup Code: ${selectedOrder.pickupCode}` : ''}`;
                              sendDispatchRiderToClient(selectedOrder.id, localDispatchRider, locNote);
                            }}
                            className="rounded-xl bg-[#4D0E13] hover:bg-[#34080C] text-white px-4 py-2 text-xs font-bold transition shrink-0"
                          >
                            Send Pickup Contact &amp; Location
                          </button>
                        </div>
                      </div>

                      <form
                        onSubmit={handleVerifyPickupCode}
                        className="rounded-2xl border border-[#C8A49F] bg-[#F6EFEA]/75 p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] flex items-center gap-1.5">
                            <KeyRound className="w-3.5 h-3.5" />
                            Studio Pickup Handover Verification
                          </span>
                          {selectedOrder.pickupCodeUsed ? (
                            <span className="rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 px-2.5 py-0.5 text-[10px] font-bold uppercase">
                              COLLECTED / VERIFIED ✓
                            </span>
                          ) : (
                            <span className="font-mono text-[11px] font-bold text-[#4D0E13] bg-white px-2.5 py-0.5 rounded border border-[#C8A49F]">
                              Expected: {selectedOrder.pickupCode || `PICKUP-${selectedOrder.orderNumber.slice(-4)}`}
                            </span>
                          )}
                        </div>
                        {!selectedOrder.pickupCodeUsed ? (
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={pickupCodeInput}
                              onChange={(e) => setPickupCodeInput(e.target.value)}
                              placeholder="Enter client pickup code to verify & mark collected"
                              className="flex-1 rounded-xl border border-[#D8C4AC] bg-white p-2.5 font-mono text-xs uppercase text-[#2D161A]"
                            />
                            <button
                              type="submit"
                              className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-xs font-bold transition shrink-0 flex items-center justify-center gap-1.5"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Verify &amp; Complete Pickup
                            </button>
                          </div>
                        ) : (
                          <p className="text-[11px] text-emerald-900">
                            Pickup code verified and marked collected
                            {selectedOrder.pickupVerifiedAt
                              ? ` on ${new Date(selectedOrder.pickupVerifiedAt).toLocaleString()}`
                              : ''}
                            .
                          </p>
                        )}
                        {pickupVerifyFeedback && (
                          <p
                            className={`text-[11px] font-semibold ${
                              pickupVerifyFeedback.ok ? 'text-emerald-800' : 'text-red-700'
                            }`}
                          >
                            {pickupVerifyFeedback.text}
                          </p>
                        )}
                      </form>
                    </div>
                  )}

                  <div>
                    <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                      CHEF PRIVATE NOTES
                    </label>
                    <textarea
                      rows={2}
                      value={localPrivateNotes}
                      onChange={(e) => setLocalPrivateNotes(e.target.value)}
                      placeholder="Internal kitchen prep & packaging reminders..."
                      className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="font-serif text-base text-[#2D161A]">
                      Grand Total:{' '}
                      <strong className="font-bold text-[#4D0E13] tabular-nums">
                        ₦{(isSelectedCustomOrJoint
                          ? specTotal + (selectedOrder.rushFee || 0) + localDeliveryFee
                          : selectedOrder.total + (localDeliveryFee - (selectedOrder.deliveryFee || 0))
                        ).toLocaleString()}
                      </strong>
                    </span>
                    <button
                      onClick={handleSaveOrderLogistics}
                      className="rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-8 py-2.5 text-xs font-semibold transition shadow-xs"
                    >
                      Save Status & Logistics
                    </button>
                  </div>
                </div>

                {/* CUSTOM CAKE & JOINT SPLIT PAYMENT CONTROLS (Tap 60% / 40% + Payment Proofs + Invoice Generation) */}
                {isSelectedCustomOrJoint && (() => {
                  const bk = getOrderPaymentBreakdown(selectedOrder);
                  const currentPlan: PaymentPlanType = bk.planType;
                  return (
                    <div className="p-4 rounded-2xl border border-[#C8A49F] bg-[#FBF7F2] space-y-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C4AC] pb-3">
                        <div>
                          <span className="font-mono text-[10px] uppercase tracking-wider text-[#4D0E13] font-bold block">
                            {bk.category === 'joint'
                              ? 'Joint Payment Milestone Manager (Baked Goods Total 100% Payment Upfront · Non-Splittable + Cake Split)'
                              : 'Custom Cake Payment Plan & 60% / 40% Split Invoices'}
                          </span>
                          <strong className="font-serif text-base text-[#2D161A]">
                            {bk.isSplitPayment
                              ? `Split Active (${bk.initialPercent}% / ${bk.finalPercent}%) · Balance Due: ₦${bk.outstandingBalance.toLocaleString()}`
                              : '100% Full Payment (Single Invoice)'}
                          </strong>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void setOrderPaymentPlan(selectedOrder.id, 'full_100')}
                            className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold transition ${
                              currentPlan === 'full_100'
                                ? 'bg-[#4D0E13] text-white border-[#4D0E13]'
                                : 'bg-white border-[#D8C4AC] text-[#52393B] hover:bg-[#EEE4DA]'
                            }`}
                          >
                            100% Full
                          </button>
                          <button
                            type="button"
                            onClick={() => void setOrderPaymentPlan(selectedOrder.id, 'split_60_40')}
                            className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold transition ${
                              currentPlan === 'split_60_40' || currentPlan === 'split_50_50'
                                ? 'bg-[#4D0E13] text-white border-[#4D0E13]'
                                : 'bg-white border-[#D8C4AC] text-[#52393B] hover:bg-[#EEE4DA]'
                            }`}
                          >
                            60% / 40% Split
                          </button>
                        </div>
                      </div>

                      {bk.isSplitPayment ? (
                        <div className="space-y-3">
                          {/* Interactive 60% and 40% Milestone Tap Buttons */}
                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={() => setInspectorSplitStage('initial')}
                              className={`p-3 rounded-xl border text-left transition ${
                                inspectorSplitStage === 'initial'
                                  ? 'border-2 border-[#4D0E13] bg-white shadow-xs'
                                  : 'border-[#D8C4AC] bg-[#EEE4DA]/60 hover:bg-white'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-sm font-bold text-[#4D0E13]">
                                  {bk.initialPercent}% · First Invoice
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${
                                    bk.initialPaid
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-amber-100 text-amber-900'
                                  }`}
                                >
                                  {bk.initialPaid ? 'Paid' : 'Pending'}
                                </span>
                              </div>
                              <strong className="block font-mono text-sm text-[#2D161A] mt-1 tabular-nums">
                                ₦{bk.initialPaymentAmount.toLocaleString()}
                              </strong>
                              <span className="text-[10px] text-[#735659] block mt-0.5">
                                {bk.category === 'joint'
                                  ? '60% Custom Cake + 100% Baked Goods'
                                  : 'Initial Payment + Outstanding Balance Due'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setInspectorSplitStage('final')}
                              className={`p-3 rounded-xl border text-left transition ${
                                inspectorSplitStage === 'final'
                                  ? 'border-2 border-[#4D0E13] bg-white shadow-xs'
                                  : 'border-[#D8C4AC] bg-[#EEE4DA]/60 hover:bg-white'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-sm font-bold text-[#4D0E13]">
                                  {bk.finalPercent}% · Second Invoice
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${
                                    bk.finalPaid
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : bk.finalInvoiceIssued
                                      ? 'bg-amber-100 text-amber-900'
                                      : 'bg-[#EEE4DA] text-[#52393B]'
                                  }`}
                                >
                                  {bk.finalPaid
                                    ? 'Paid'
                                    : bk.finalInvoiceIssued
                                    ? 'Issued'
                                    : 'Before Delivery'}
                                </span>
                              </div>
                              <strong className="block font-mono text-sm text-[#2D161A] mt-1 tabular-nums">
                                ₦{bk.finalBalanceAmount.toLocaleString()}
                              </strong>
                              <span className="text-[10px] text-[#735659] block mt-0.5">
                                {bk.category === 'joint'
                                  ? '40% Custom Cake Balance Only'
                                  : 'Final Balance · Marks 100% Paid'}
                              </span>
                            </button>
                          </div>

                          {/* Focused Stage Card based on 60% or 40% tap */}
                          {inspectorSplitStage === 'initial' ? (
                            <div className="rounded-xl border border-[#D8C4AC] bg-white p-3.5 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <strong className="text-[#2D161A] block">
                                    First Invoice – Initial Payment ({bk.initialPercent}%{bk.category === 'joint' ? ' Cake + 100% Baked Goods' : ''})
                                  </strong>
                                  <span className="text-[11px] text-[#735659]">
                                    Total: ₦{bk.totalOrderAmount.toLocaleString()} · Initial: ₦{bk.initialPaymentAmount.toLocaleString()} · Outstanding: ₦{bk.finalBalanceAmount.toLocaleString()}
                                  </span>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDocModalStage('initial');
                                      setDocModalOrder(selectedOrder);
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg border border-[#D8C4AC] bg-[#EEE4DA] text-[11px] font-semibold text-[#34080C]"
                                  >
                                    Preview {bk.initialPercent}% Invoice
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      createInvoiceDoc(selectedOrder.id, bk.category === 'joint');
                                      generateOrderPdf(selectedOrder, 'invoice', bakerySettings, 'initial');
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#4D0E13] text-white text-[11px] font-semibold"
                                  >
                                    Issue &amp; PDF ({bk.initialPercent}%)
                                  </button>
                                </div>
                              </div>

                              {selectedOrder.paymentProofUrl && (
                                <div className="pt-2 border-t border-[#D8C4AC] space-y-2">
                                  <span className="font-semibold text-[#2D161A] block">
                                    Initial Transfer Screenshot:
                                  </span>
                                  <img
                                    src={selectedOrder.paymentProofUrl}
                                    alt="Initial payment receipt"
                                    className="rounded-xl border border-[#D8C4AC] max-w-xs max-h-48 object-cover"
                                  />
                                </div>
                              )}

                              {!bk.initialPaid && (
                                <button
                                  type="button"
                                  onClick={() => confirmPayment(selectedOrder.id, undefined, 'initial')}
                                  className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-xs font-bold flex items-center gap-1.5"
                                >
                                  <Check className="w-4 h-4" />
                                  Confirm {bk.initialPercent}% Initial Payment Received
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className="rounded-xl border border-[#D8C4AC] bg-white p-3.5 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <strong className="text-[#2D161A] block">
                                    Second Invoice – Final Balance ({bk.finalPercent}% Custom Cake Only)
                                  </strong>
                                  <span className="text-[11px] text-[#735659]">
                                    Outstanding Balance: ₦{bk.finalBalanceAmount.toLocaleString()} ·{' '}
                                    {bk.finalPaid
                                      ? 'Balance Completed · 100% Fully Paid'
                                      : 'Issue before delivery'}
                                  </span>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDocModalStage('final');
                                      setDocModalOrder(selectedOrder);
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg border border-[#D8C4AC] bg-[#EEE4DA] text-[11px] font-semibold text-[#34080C]"
                                  >
                                    Preview {bk.finalPercent}% Invoice
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      issueFinalInvoice(selectedOrder.id);
                                      generateOrderPdf(selectedOrder, 'invoice', bakerySettings, 'final');
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#4D0E13] text-white text-[11px] font-semibold"
                                  >
                                    Issue &amp; PDF ({bk.finalPercent}%)
                                  </button>
                                </div>
                              </div>

                              {bk.initialPaid && selectedOrder.status === 'payment_proof_received' && selectedOrder.paymentProofUrl && (
                                <div className="pt-2 border-t border-[#D8C4AC] space-y-2">
                                  <span className="font-semibold text-emerald-800 block">
                                    Client Uploaded Final {bk.finalPercent}% Transfer Receipt:
                                  </span>
                                  <img
                                    src={selectedOrder.paymentProofUrl}
                                    alt="Final balance receipt"
                                    className="rounded-xl border border-emerald-300 max-w-xs max-h-48 object-cover"
                                  />
                                </div>
                              )}

                              {!bk.finalPaid ? (
                                <div className="flex flex-wrap gap-2">
                                  {!bk.finalInvoiceIssued && (
                                    <button
                                      type="button"
                                      onClick={() => issueFinalInvoice(selectedOrder.id)}
                                      className="rounded-xl border border-[#4D0E13] bg-[#F6EFEA] hover:bg-[#EEE4DA] text-[#4D0E13] px-4 py-2 text-xs font-bold"
                                    >
                                      Issue 2nd &amp; Final Invoice to Client
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => confirmFinalBalancePayment(selectedOrder.id)}
                                    className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-xs font-bold flex items-center gap-1.5"
                                  >
                                    <Check className="w-4 h-4" />
                                    Confirm Final {bk.finalPercent}% Paid (Marks 100% Paid)
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center gap-2 text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 font-semibold">
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                  Final balance settled! Order is 100% Paid &amp; removed from awaiting final invoice list.
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        /* 100% Full Payment Single Invoice Proof Verification */
                        selectedOrder.paymentProofUrl && (
                          <div className="p-3 rounded-xl bg-white border border-[#D8C4AC] space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <strong className="font-bold text-[#2D161A] flex items-center gap-1.5">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                Client 100% Payment Screenshot Uploaded
                              </strong>
                              <span
                                className={`font-mono text-[11px] px-2.5 py-0.5 rounded font-bold border ${
                                  selectedOrder.status === 'payment_proof_received'
                                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                                    : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                }`}
                              >
                                {selectedOrder.status === 'payment_proof_received'
                                  ? 'Awaiting Payment Verification'
                                  : 'Payment Confirmed ✓'}
                              </span>
                            </div>
                            <div className="rounded-xl overflow-hidden border border-[#D8C4AC] max-w-xs shadow-xs">
                              <img
                                src={selectedOrder.paymentProofUrl}
                                alt="Payment Receipt"
                                className="w-full h-auto object-cover max-h-56"
                              />
                            </div>
                            {!bk.isFullyPaid && selectedOrder.status === 'payment_proof_received' && (
                              <button
                                type="button"
                                onClick={() => confirmPayment(selectedOrder.id, undefined, 'initial')}
                                className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2 text-xs font-bold transition flex items-center gap-2 shadow-xs"
                              >
                                <Check className="w-4 h-4" />
                                Verify Screenshot & Confirm 100% Payment
                              </button>
                            )}
                          </div>
                        )
                      )}
                    </div>
                  );
                })()}

                {/* Generate Official Invoice Action */}
                <div className="pt-4 border-t border-[#D8C4AC] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const bk = getOrderPaymentBreakdown(selectedOrder);
                          createInvoiceDoc(selectedOrder.id, bk.category === 'joint');
                          generateOrderPdf(
                            selectedOrder,
                            'invoice',
                            bakerySettings,
                            bk.isSplitPayment ? inspectorSplitStage : 'full',
                            { menuItems, cakeFillings, decorations }
                          );
                        }}
                        className="rounded-xl bg-[#34080C] hover:bg-[#4D0E13] text-white px-5 py-2.5 text-xs font-semibold transition flex items-center gap-2 shadow-xs"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#C8A49F]" />
                        {(() => {
                          const bk = getOrderPaymentBreakdown(selectedOrder);
                          if (bk.category === 'baked_goods') return 'Generate Paid Baked Goods Invoice PDF';
                          if (bk.isSplitPayment) {
                            return inspectorSplitStage === 'final'
                              ? `Generate 2nd (${bk.finalPercent}%) Final Invoice PDF`
                              : `Generate 1st (${bk.initialPercent}%) Initial Invoice PDF`;
                          }
                          return bk.category === 'joint'
                            ? 'Generate Joint Invoice PDF (100%)'
                            : 'Generate Official Invoice PDF (100%)';
                        })()}
                      </button>

                      {(selectedOrder.dispatchChannelPreference === 'whatsapp' ||
                        selectedOrder.dispatchChannelPreference === 'social') && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleSendOrderPdfToClientPlatform(
                              'invoice',
                              getOrderPaymentBreakdown(selectedOrder).isSplitPayment
                                ? inspectorSplitStage
                                : 'full'
                            )
                          }
                          className="rounded-xl bg-[#4D0E13] hover:bg-[#34080C] text-white px-4 py-2.5 text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
                        >
                          <Share2 className="w-3.5 h-3.5 text-[#C8A49F]" />
                          Send PDF to{' '}
                          {selectedOrder.dispatchChannelPreference === 'whatsapp'
                            ? 'WhatsApp'
                            : selectedOrder.customerSocialPlatform || 'Social Media'}
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-[#735659] mt-1">
                      {resolveOrderCategory(selectedOrder) === 'baked_goods'
                        ? 'Single paid baked goods invoice (no bank account details or split payment allowed).'
                        : `Includes ${bakerySettings.bankName} (${bakerySettings.accountNumber}) studio account details.`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const bk = getOrderPaymentBreakdown(selectedOrder);
                      setDocModalStage(bk.isSplitPayment ? inspectorSplitStage : 'full');
                      setDocModalOrder(selectedOrder);
                    }}
                    className="rounded-xl border border-[#D8C4AC] bg-[#EEE4DA] hover:bg-white px-4 py-2 text-xs font-semibold text-[#34080C]"
                  >
                    Preview / Print Sheet
                  </button>
                </div>

                {/* WhatsApp Workflow Response Buttons + Messages Thread */}
                <div className="pt-4 border-t border-[#D8C4AC] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-serif text-xl font-bold text-[#2D161A]">
                      Client Thread & Workflow Quick Replies
                    </h3>
                    <a
                      href={`https://wa.me/${selectedOrder.customerPhone.replace(/\D/g, '')}?text=${encodeURIComponent(bakerReplyText || `Hello ${selectedOrder.customerName}, update regarding ${selectedOrder.orderNumber}`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] hover:bg-[#20BE59] text-white px-3 py-1.5 text-[11px] font-bold transition"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Open WhatsApp Chat
                    </a>
                  </div>

                  {/* Quick Workflow Buttons */}
                  <div className={`grid gap-2 text-[11px] ${isSelectedCustomOrJoint ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'}`}>
                    <button
                      type="button"
                      onClick={() => sendWorkflowQuickReply(1)}
                      className="rounded-lg border border-[#C8A49F] bg-[#F6EFEA] hover:bg-[#4D0E13] hover:text-white text-[#4D0E13] px-2.5 py-2 font-semibold transition"
                    >
                      1. &quot;Order Pending&quot;
                    </button>
                    {isSelectedCustomOrJoint && (
                      <>
                        <button
                          type="button"
                          disabled={!isSelectedSpecSent}
                          onClick={() => sendWorkflowQuickReply(2)}
                          title={
                            isSelectedSpecSent
                              ? 'Send issued specification notification to client'
                              : 'Tap "Generate & Send Specification" above first'
                          }
                          className="rounded-lg border border-[#C8A49F] bg-[#F6EFEA] hover:bg-[#4D0E13] hover:text-white disabled:opacity-45 disabled:cursor-not-allowed text-[#4D0E13] px-2.5 py-2 font-semibold transition"
                        >
                          2. Send Spec &amp; Prices
                        </button>
                        <button
                          type="button"
                          onClick={() => sendWorkflowQuickReply(3)}
                          className="rounded-lg border border-[#C8A49F] bg-[#F6EFEA] hover:bg-[#4D0E13] hover:text-white text-[#4D0E13] px-2.5 py-2 font-semibold transition"
                        >
                          3. Send Plan & Acct
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => sendWorkflowQuickReply(4)}
                      className="rounded-lg border border-[#C8A49F] bg-[#F6EFEA] hover:bg-[#4D0E13] hover:text-white text-[#4D0E13] px-2.5 py-2 font-semibold transition"
                    >
                      {isSelectedCustomOrJoint ? '4. "Order Secured!"' : '2. "Order Secured!"'}
                    </button>
                  </div>

                  <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                    {selectedOrder.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`p-3 rounded-xl text-xs space-y-1 max-w-[88%] ${
                          m.sender === 'baker'
                            ? 'bg-[#4D0E13] text-white ml-auto'
                            : 'bg-[#EEE4DA] border border-[#D8C4AC] text-[#2D161A] mr-auto'
                        }`}
                      >
                        <p className="whitespace-pre-line">{m.text}</p>
                        <span className="text-[10px] opacity-75 block">
                          {m.senderName} · {new Date(m.timestamp).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleSendBakerReply} className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={bakerReplyText}
                      onChange={(e) => setBakerReplyText(e.target.value)}
                      placeholder="Reply directly to client thread..."
                      className="flex-1 rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-5 py-2.5 text-xs font-semibold transition"
                    >
                      Send
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: INVOICES & SPECIFICATIONS LEDGER */}
      {activeTab === 'ledger' && (
        <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-10 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#D8C4AC] pb-6">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] font-semibold">
                Document Accounting & Records
              </span>
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D161A]">
                Official Invoices & Specifications Ledger
              </h2>
              <p className="text-xs sm:text-sm text-[#735659] mt-1">
                Every cake specification proposal and official invoice is cataloged below for quick PDF download and print.
              </p>
            </div>

            <span className="font-mono text-xs font-bold text-[#4D0E13] bg-[#F6EFEA] border border-[#C8A49F] px-3.5 py-1.5 rounded-full">
              Total Documents: {orders.filter((o) => o.specification || o.invoiceGenerated).length}
            </span>
          </div>

          {orders.filter((o) => o.specification || o.invoiceGenerated).length === 0 ? (
            <div className="rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/60 p-10 text-center space-y-2 text-xs text-[#735659]">
              <strong className="font-serif text-base text-[#2D161A] block">
                0 Issued Specifications &amp; Invoices
              </strong>
              <p>
                Issued cake specifications and invoices will appear here once client orders are quoted or confirmed.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {orders
                .filter((o) => o.specification || o.invoiceGenerated)
                .map((ord) => {
                  const ordBk = getOrderPaymentBreakdown(ord);
                  return (
                  <div
                    key={ord.id}
                    className="rounded-2xl border border-[#D8C4AC] p-5 bg-[#EEE4DA]/60 space-y-3 text-xs hover:border-[#4D0E13] transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-bold text-[#4D0E13] bg-[#F6EFEA] border border-[#C8A49F] px-2 py-0.5 rounded">
                          {ord.invoiceGenerated ? 'INV' : 'SPEC'}-{ord.orderNumber.replace('MIMA-', '')}
                        </span>
                        <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded border border-[#D8C4AC] bg-white text-[#52393B]">
                          {ordBk.category === 'baked_goods'
                            ? 'Baked Goods · 1 Invoice'
                            : ordBk.category === 'joint'
                            ? ordBk.isSplitPayment
                              ? `Joint · ${ordBk.initialPercent}/${ordBk.finalPercent}`
                              : 'Joint · 100%'
                            : ordBk.isSplitPayment
                            ? `Custom · ${ordBk.initialPercent}/${ordBk.finalPercent}`
                            : 'Custom · 100%'}
                        </span>
                      </div>
                      <span className="text-[#735659]">
                        Order Ref: <strong>{ord.orderNumber}</strong> · {new Date(ord.createdAt).toLocaleDateString('en-GB')}
                      </span>
                    </div>

                    <div>
                      <strong className="text-sm font-serif text-[#2D161A] block">{ord.customerName}</strong>
                      <span className="text-[#735659]">{ord.customerPhone}</span>
                      <p className="text-[#735659] mt-1">
                        Scheduled: {ord.scheduledDate} ({ord.deliveryWindow} window)
                      </p>
                      {ordBk.isSplitPayment && (
                        <p className="font-mono text-[11px] text-[#4D0E13] mt-1">
                          Initial ({ordBk.initialPercent}%): ₦{ordBk.initialPaymentAmount.toLocaleString()} {ordBk.initialPaid ? '✓' : '· Pending'} · Final ({ordBk.finalPercent}%): ₦{ordBk.finalBalanceAmount.toLocaleString()} {ordBk.finalPaid ? '✓' : '· Due'}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#D8C4AC]">
                      <span className="font-mono font-bold text-base text-[#4D0E13] tabular-nums">
                        ₦{ordBk.totalOrderAmount.toLocaleString()}
                      </span>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setReceiptModalStage('auto');
                            setReceiptModalOrder(ord);
                          }}
                          className="px-3 py-1 rounded-lg border border-[#4D0E13] bg-white text-[#4D0E13] font-semibold hover:bg-[#F6EFEA] transition inline-flex items-center gap-1"
                        >
                          <Printer className="w-3 h-3" />
                          Receipt
                        </button>
                        {ordBk.isSplitPayment && ord.invoiceGenerated ? (
                          <>
                            <button
                              type="button"
                              onClick={() => generateOrderPdf(ord, 'invoice', bakerySettings, 'initial')}
                              className="px-2.5 py-1 rounded-lg bg-[#4D0E13] text-white font-medium hover:bg-[#3D0A0F] transition inline-flex items-center gap-1"
                            >
                              <Download className="w-3 h-3 text-[#C8A49F]" />
                              {ordBk.initialPercent}% PDF
                            </button>
                            <button
                              type="button"
                              onClick={() => generateOrderPdf(ord, 'invoice', bakerySettings, 'final')}
                              className="px-2.5 py-1 rounded-lg bg-[#34080C] text-white font-medium hover:bg-[#4D0E13] transition inline-flex items-center gap-1"
                            >
                              <Download className="w-3 h-3 text-[#C8A49F]" />
                              {ordBk.finalPercent}% PDF
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => generateOrderPdf(ord, ord.invoiceGenerated ? 'invoice' : 'specification', bakerySettings, 'full')}
                            className="px-3 py-1 rounded-lg bg-[#4D0E13] text-white font-medium hover:bg-[#3D0A0F] transition inline-flex items-center gap-1"
                          >
                            <Download className="w-3 h-3 text-[#C8A49F]" />
                            {ord.invoiceGenerated ? 'PDF Invoice' : 'PDF Spec'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setDocModalStage('auto');
                            setDocModalOrder(ord);
                          }}
                          className="px-3 py-1 rounded-lg border border-[#D8C4AC] bg-white text-[#2D161A] hover:bg-[#F6EFEA] transition"
                        >
                          Preview
                        </button>
                      </div>
                    </div>
                  </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MENU, PRICES & STOCK */}
      {activeTab === 'menu' && (
        <div className="space-y-6">
          <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#D8C4AC] pb-4">
              <h2 className="text-3xl font-serif font-bold text-[#2D161A]">
                Menu, Prices & Stock Availability
              </h2>
              <button
                onClick={() => setShowAddProductModal(true)}
                className="rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-4 py-2 text-xs font-semibold transition flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Product
              </button>
            </div>

            <div className="border border-[#D8C4AC] rounded-2xl bg-white divide-y divide-[#D8C4AC] overflow-hidden">
              {menuItems.map((item) => {
                const isExpanded = expandedItemId === item.id;
                const isAvail = item.available && item.availability !== false;
                return (
                  <div key={item.id} className="transition">
                    <div
                      onClick={() => setExpandedItemId(isExpanded ? null : item.id)}
                      className="p-4 sm:p-5 flex items-center justify-between cursor-pointer hover:bg-[#EEE4DA] transition select-none"
                    >
                      <div className="font-serif">
                        <span className="text-base sm:text-lg text-[#2D161A] font-medium">
                          {item.name}
                        </span>
                        <span className="text-xs text-[#735659] ml-2">· {item.category}</span>
                      </div>
                      <div>
                        {isAvail ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold">
                            <Check className="w-3 h-3 text-emerald-600" />
                            Available
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 text-red-800 border border-red-200 px-2.5 py-0.5 text-xs font-semibold">
                            <X className="w-3 h-3 text-red-600" />
                            Out of Stock
                          </span>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="p-6 bg-[#EEE4DA]/60 border-t border-[#D8C4AC] space-y-4 text-xs">
                        <div className="p-3.5 rounded-xl border border-[#D8C4AC] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-0.5">
                              PRODUCT AVAILABILITY STATUS
                            </label>
                            <p className="text-[11px] text-[#735659]">
                              Marks item as available or visually unavailable on the client Menu.
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => updateMenuItem({ ...item, available: true, availability: true })}
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                                isAvail ? 'bg-emerald-600 text-white' : 'bg-[#EEE4DA] text-[#52393B] border border-[#D8C4AC]'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" /> Available
                            </button>
                            <button
                              type="button"
                              onClick={() => updateMenuItem({ ...item, available: false, availability: false })}
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                                !isAvail ? 'bg-red-600 text-white' : 'bg-[#EEE4DA] text-[#52393B] border border-[#D8C4AC]'
                              }`}
                            >
                              <X className="w-3.5 h-3.5" /> Out of Stock
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                              PRODUCT NAME
                            </label>
                            <input
                              type="text"
                              value={item.name}
                              onChange={(e) => updateMenuItem({ ...item, name: e.target.value })}
                              className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A]"
                            />
                          </div>
                          <div>
                            <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                              CATEGORY
                            </label>
                            <input
                              type="text"
                              value={item.category}
                              onChange={(e) => updateMenuItem({ ...item, category: e.target.value })}
                              className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A]"
                            />
                          </div>
                        </div>

                        {(item.basePrice !== undefined || item.id.startsWith('item_custom_')) && (
                          <div className="p-3.5 rounded-xl border border-[#D8C4AC] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                              <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block">
                                BASE / STARTING PRICE (₦)
                              </label>
                              <p className="text-[11px] text-[#735659]">
                                Edit starting price for this treat; variant-specific prices are editable below.
                              </p>
                            </div>
                            <input
                              type="number"
                              min={0}
                              value={item.basePrice ?? 0}
                              onChange={(e) =>
                                updateMenuItem({ ...item, basePrice: Math.max(0, parseInt(e.target.value, 10) || 0) })
                              }
                              className="w-36 rounded-xl border border-[#D8C4AC] bg-[#EEE4DA] p-2.5 font-mono text-xs font-bold text-[#4D0E13] text-right"
                            />
                          </div>
                        )}

                        <div>
                          <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                            SECTION TAGLINE (KICKER ABOVE TITLE)
                          </label>
                          <input
                            type="text"
                            value={item.tagline || ''}
                            onChange={(e) => updateMenuItem({ ...item, tagline: e.target.value })}
                            placeholder="e.g. Signature Oven Loaves"
                            className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A]"
                          />
                        </div>

                        <div>
                          <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                            DESCRIPTION
                          </label>
                          <textarea
                            rows={2}
                            value={item.description}
                            onChange={(e) => updateMenuItem({ ...item, description: e.target.value })}
                            className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A]"
                          />
                        </div>

                        {item.sizeOptions && item.sizeOptions.length > 0 && (
                          <div className="space-y-2 p-3.5 rounded-xl border border-[#D8C4AC] bg-white">
                            <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block">
                              SIZE / PORTION PRICING & STOCK AVAILABILITY
                            </label>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {item.sizeOptions.map((opt) => {
                                const isOptAvail = item.sizeAvailability?.[opt] !== false;
                                const hasDirectPrice = item.priceMatrix?.[opt] !== undefined;
                                return (
                                  <div key={opt} className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#EEE4DA] border border-[#D8C4AC]">
                                    <span className="text-xs font-medium text-[#2D161A]">{opt}</span>
                                    <div className="flex items-center gap-2">
                                      {hasDirectPrice && (
                                        <input
                                          type="number"
                                          min={0}
                                          value={item.priceMatrix?.[opt] ?? 0}
                                          onChange={(e) =>
                                            handleUpdateMenuPriceKey(item.id, opt, parseInt(e.target.value, 10) || 0)
                                          }
                                          className="w-24 rounded-lg border border-[#D8C4AC] bg-white p-1 font-mono text-xs font-bold text-[#4D0E13] text-right"
                                        />
                                      )}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateMenuItem({
                                            ...item,
                                            sizeAvailability: { ...(item.sizeAvailability || {}), [opt]: !isOptAvail }
                                          })
                                        }
                                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${
                                          isOptAvail
                                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                            : 'bg-red-100 text-red-800 border border-red-300'
                                        }`}
                                      >
                                        {isOptAvail ? 'In Stock' : 'Out of Stock'}
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {(
                          (item.flavorOptions && item.flavorOptions.length > 0) ||
                          ['item_mini_banana_bread', 'item_cupcakes', 'item_cake_slices', 'item_cake_tubs', 'item_plain_cakes', 'item_cake_loaf'].includes(item.id) ||
                          item.id.startsWith('item_custom_')
                        ) && (
                          <div className="space-y-3 p-3.5 rounded-xl border border-[#D8C4AC] bg-white">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13]">
                                FLAVOR PRICING, STOCK &amp; DISCONTINUE ({item.flavorOptions?.length || 0})
                              </label>
                              <span className="text-[10px] text-[#735659]">
                                {item.id === 'item_cupcakes'
                                  ? '₦0 = Included in pack · Add surcharge > 0 if premium'
                                  : item.id === 'item_plain_cakes'
                                  ? 'Edits 8" Circle base price (use Section 8 below for 5"–14")'
                                  : item.id === 'item_cake_loaf'
                                  ? 'Edits Size 6" price (use Section 8B below for Sizes 6", 7", 8")'
                                  : 'Edit ₦ price, toggle stock, or discontinue flavors'}
                              </span>
                            </div>

                            {item.flavorOptions && item.flavorOptions.length > 0 ? (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {item.flavorOptions.map((fl) => {
                                  const key = fl.toLowerCase().replace(/[^a-z0-9]/g, '_');
                                  const priceKey = resolveFlavorPriceKey(item, fl);
                                  const livePrice = resolveFlavorPriceValue(item, fl);
                                  const isFlAvail =
                                    item.optionAvailability?.[fl] !== false &&
                                    item.optionAvailability?.[key] !== false &&
                                    item.optionAvailability?.[priceKey] !== false;
                                  return (
                                    <div key={fl} className="space-y-2 p-2.5 rounded-lg bg-[#EEE4DA] border border-[#D8C4AC]">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className={`text-xs font-medium truncate ${isFlAvail ? 'text-[#2D161A]' : 'text-gray-400 line-through'}`}>
                                          {fl}
                                        </span>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                          <div className="flex items-center gap-0.5">
                                            <span className="text-[10px] font-mono text-[#735659]">₦</span>
                                            <input
                                              type="number"
                                              min={0}
                                              value={livePrice}
                                              onChange={(e) =>
                                                handleUpdateMenuPriceKey(item.id, priceKey, parseInt(e.target.value, 10) || 0)
                                              }
                                              className="w-20 rounded-lg border border-[#D8C4AC] bg-white px-1.5 py-1 font-mono text-xs font-bold text-[#4D0E13] text-right"
                                              title={`Edit price for ${fl}`}
                                            />
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              updateMenuItem({
                                                ...item,
                                                optionAvailability: {
                                                  ...(item.optionAvailability || {}),
                                                  [fl]: !isFlAvail,
                                                  [key]: !isFlAvail,
                                                  [priceKey]: !isFlAvail
                                                }
                                              })
                                            }
                                            className={`px-2 py-1 rounded-md text-[10px] font-bold transition ${
                                              isFlAvail
                                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                                : 'bg-red-100 text-red-800 border border-red-300'
                                            }`}
                                          >
                                            {isFlAvail ? 'In Stock' : 'Out'}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleDiscontinueFlavor(item.id, fl)}
                                            className="p-1.5 rounded-md border border-red-200 bg-white text-red-600 hover:bg-red-50 transition"
                                            title={`Discontinue & remove ${fl}`}
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      </div>
                                      <input
                                        type="text"
                                        value={item.flavorDescriptions?.[fl] ?? ''}
                                        onChange={(e) => handleUpdateFlavorDescription(item.id, fl, e.target.value)}
                                        placeholder={`Tagline for ${fl}...`}
                                        className="w-full rounded-lg border border-[#D8C4AC] bg-white px-2 py-1 text-[11px] text-[#52393B] placeholder-[#9D8580]"
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <p className="text-[11px] text-[#735659] italic">No flavors added yet. Add one below.</p>
                            )}

                            {/* Add New Flavor Bar */}
                            <div className="pt-2 border-t border-[#D8C4AC] flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={newFlavorName}
                                onChange={(e) => setNewFlavorName(e.target.value)}
                                placeholder="Enter new flavor name"
                                className="flex-1 min-w-[160px] rounded-lg border border-[#D8C4AC] bg-[#EEE4DA]/60 px-3 py-1.5 text-xs text-[#2D161A] placeholder-[#9D8580]"
                              />
                              <div className="flex items-center gap-1">
                                <span className="text-xs font-mono text-[#4D0E13] font-bold">₦</span>
                                <input
                                  type="number"
                                  min={0}
                                  value={newFlavorPrice}
                                  onChange={(e) => setNewFlavorPrice(parseInt(e.target.value, 10) || 0)}
                                  className="w-24 rounded-lg border border-[#D8C4AC] bg-white px-2 py-1.5 font-mono text-xs font-bold text-[#4D0E13] text-right"
                                  placeholder="Price"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => handleAddFlavorToProduct(item.id)}
                                className="rounded-lg bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-3.5 py-1.5 text-xs font-bold transition flex items-center gap-1"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                Add Flavor
                              </button>
                            </div>
                          </div>
                        )}

                        {(item.category === 'Plain Cakes' || item.category === 'Cake Loaves') && item.inchesOptions && (
                          <div className="space-y-2 p-3.5 rounded-xl border border-[#D8C4AC] bg-white">
                            <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block">
                              INCHES STOCK AVAILABILITY
                            </label>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              {item.inchesOptions.map((inch) => {
                                const isInchAvail = item.sizeAvailability?.[String(inch)] !== false;
                                return (
                                  <div key={inch} className="flex items-center justify-between p-2 rounded-lg bg-[#EEE4DA] border border-[#D8C4AC]">
                                    <span className="text-xs font-medium text-[#2D161A]">{inch}"</span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateMenuItem({
                                          ...item,
                                          sizeAvailability: { ...(item.sizeAvailability || {}), [String(inch)]: !isInchAvail }
                                        })
                                      }
                                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                        isInchAvail ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                                      }`}
                                    >
                                      {isInchAvail ? 'In Stock' : 'Out'}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        <div className="pt-2 flex items-center gap-4">
                          <button
                            type="button"
                            onClick={() => {
                              notify(`Saved updates for ${item.name}!`, 'success');
                              setExpandedItemId(null);
                            }}
                            className="rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-6 py-2.5 text-xs font-semibold transition"
                          >
                            Save Changes
                          </button>

                          {confirmDeleteProdId === item.id ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  deleteMenuItem(item.id);
                                  setConfirmDeleteProdId(null);
                                  setExpandedItemId(null);
                                  notify(`Removed ${item.name} from menu.`, 'info');
                                }}
                                className="rounded-lg bg-red-600 text-white px-3 py-1.5 text-xs font-bold"
                              >
                                Confirm Remove
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProdId(null)}
                                className="text-xs text-[#735659] underline"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProdId(item.id)}
                              className="text-xs text-red-600 hover:underline font-medium"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 1. MINI BANANA BREAD FLAVOR PRICING */}
          {(() => {
            const bbItem = menuItems.find((m) => m.id === 'item_mini_banana_bread');
            const bbFlavors = bbItem?.flavorOptions || BANANA_BREAD_FLAVORS.map((f) => f.name);
            return (
              <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-8 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C4AC] pb-3">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#4D0E13] font-bold">
                      Direct Price Editor
                    </span>
                    <h3 className="text-xl font-bold font-serif text-[#2D161A]">
                      1. Mini Banana Bread Flavor Pricing (Per Loaf)
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono bg-[#F6EFEA] text-[#4D0E13] border border-[#C8A49F] px-3 py-1 rounded-full font-semibold">
                    Live Storefront Pricing
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {bbFlavors.map((fl) => {
                    const priceKey = bbItem ? resolveFlavorPriceKey(bbItem, fl) : fl.toLowerCase().replace(/[^a-z0-9]/g, '_');
                    const priceVal = bbItem ? resolveFlavorPriceValue(bbItem, fl) : 1500;
                    const avail =
                      bbItem?.optionAvailability?.[priceKey] !== false &&
                      bbItem?.optionAvailability?.[fl] !== false;
                    return (
                      <div key={fl} className="rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/60 p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-1">
                          <strong className="font-serif text-sm text-[#2D161A] truncate">{fl}</strong>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleOptionAvail('item_mini_banana_bread', [priceKey, fl], !avail)}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                avail ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {avail ? 'In Stock' : 'Out'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDiscontinueFlavor('item_mini_banana_bread', fl)}
                              className="p-1 rounded border border-red-200 bg-white text-red-600 hover:bg-red-50"
                              title={`Discontinue ${fl}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#735659]">Per Loaf (₦):</span>
                          <input
                            type="number"
                            min={0}
                            value={priceVal}
                            onChange={(e) =>
                              handleUpdateMenuPriceKey('item_mini_banana_bread', priceKey, parseInt(e.target.value, 10) || 0)
                            }
                            className="w-28 rounded-lg border border-[#D8C4AC] bg-white p-1.5 font-mono font-bold text-[#4D0E13] text-right"
                          />
                        </div>
                        <input
                          type="text"
                          value={
                            bbItem?.flavorDescriptions?.[fl] ??
                            BANANA_BREAD_FLAVORS.find((b) => b.name.toLowerCase() === fl.toLowerCase())?.desc ??
                            ''
                          }
                          onChange={(e) => handleUpdateFlavorDescription('item_mini_banana_bread', fl, e.target.value)}
                          placeholder={`Tagline for ${fl}...`}
                          className="w-full rounded-lg border border-[#D8C4AC] bg-white px-2.5 py-1.5 text-[11px] text-[#52393B] placeholder-[#9D8580]"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* 2 & 3. CAKE SLICES & CAKE TUBS PRICING */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {(() => {
              const slicesItem = menuItems.find((m) => m.id === 'item_cake_slices');
              const sliceFlavors = slicesItem?.flavorOptions || CAKE_SLICE_FLAVORS.map((s) => s.name);
              return (
                <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 shadow-xs space-y-4">
                  <div className="border-b border-[#D8C4AC] pb-3">
                    <h3 className="text-lg font-bold font-serif text-[#2D161A]">
                      2. Cake Slices Pricing (Whipped Cream)
                    </h3>
                  </div>
                  <div className="space-y-2.5 text-xs">
                    {sliceFlavors.map((fl) => {
                      const priceKey = slicesItem ? resolveFlavorPriceKey(slicesItem, fl) : fl;
                      const val = slicesItem ? resolveFlavorPriceValue(slicesItem, fl) : 2800;
                      const avail =
                        slicesItem?.optionAvailability?.[priceKey] !== false &&
                        slicesItem?.optionAvailability?.[fl] !== false;
                      return (
                        <div key={fl} className="space-y-2 rounded-xl border border-[#D8C4AC] bg-[#EEE4DA]/60 p-3">
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-semibold text-[#2D161A] truncate">{fl}</span>
                            <div className="flex items-center gap-2 shrink-0">
                              <input
                                type="number"
                                min={0}
                                value={val}
                                onChange={(e) =>
                                  handleUpdateMenuPriceKey('item_cake_slices', priceKey, parseInt(e.target.value, 10) || 0)
                                }
                                className="w-24 rounded-lg border border-[#D8C4AC] bg-white p-1.5 font-mono font-bold text-[#4D0E13] text-right"
                              />
                              <button
                                type="button"
                                onClick={() => handleToggleOptionAvail('item_cake_slices', [priceKey, fl], !avail)}
                                className={`px-2 py-1 rounded text-[10px] font-bold ${
                                  avail ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                                }`}
                              >
                                {avail ? 'In Stock' : 'Out'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDiscontinueFlavor('item_cake_slices', fl)}
                                className="p-1.5 rounded border border-red-200 bg-white text-red-600 hover:bg-red-50"
                                title={`Discontinue ${fl}`}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          <input
                            type="text"
                            value={
                              slicesItem?.flavorDescriptions?.[fl] ??
                              CAKE_SLICE_FLAVORS.find((s) => s.name.toLowerCase() === fl.toLowerCase())?.desc ??
                              ''
                            }
                            onChange={(e) => handleUpdateFlavorDescription('item_cake_slices', fl, e.target.value)}
                            placeholder={`Tagline for ${fl}...`}
                            className="w-full rounded-lg border border-[#D8C4AC] bg-white px-2.5 py-1.5 text-[11px] text-[#52393B] placeholder-[#9D8580]"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {(() => {
              const tubsItem = menuItems.find((m) => m.id === 'item_cake_tubs');
              const tubFlavors = tubsItem?.flavorOptions || CAKE_TUB_FLAVORS.map((t) => t.name);
              return (
                <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 shadow-xs space-y-4">
                  <div className="border-b border-[#D8C4AC] pb-3">
                    <h3 className="text-lg font-bold font-serif text-[#2D161A]">
                      3. Cake Tubs Pricing (Whipped Cream)
                    </h3>
                  </div>
                  <div className="space-y-2.5 text-xs">
                    {tubFlavors.map((fl) => {
                      const priceKey = tubsItem ? resolveFlavorPriceKey(tubsItem, fl) : fl;
                      const val = tubsItem ? resolveFlavorPriceValue(tubsItem, fl) : 3500;
                      const avail =
                        tubsItem?.optionAvailability?.[priceKey] !== false &&
                        tubsItem?.optionAvailability?.[fl] !== false;
                      return (
                        <div key={fl} className="space-y-2 rounded-xl border border-[#D8C4AC] bg-[#EEE4DA]/60 p-3">
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-semibold text-[#2D161A] truncate">{fl}</span>
                            <div className="flex items-center gap-2 shrink-0">
                              <input
                                type="number"
                                min={0}
                                value={val}
                                onChange={(e) =>
                                  handleUpdateMenuPriceKey('item_cake_tubs', priceKey, parseInt(e.target.value, 10) || 0)
                                }
                                className="w-24 rounded-lg border border-[#D8C4AC] bg-white p-1.5 font-mono font-bold text-[#4D0E13] text-right"
                              />
                              <button
                                type="button"
                                onClick={() => handleToggleOptionAvail('item_cake_tubs', [priceKey, fl], !avail)}
                                className={`px-2 py-1 rounded text-[10px] font-bold ${
                                  avail ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                                }`}
                              >
                                {avail ? 'In Stock' : 'Out'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDiscontinueFlavor('item_cake_tubs', fl)}
                                className="p-1.5 rounded border border-red-200 bg-white text-red-600 hover:bg-red-50"
                                title={`Discontinue ${fl}`}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          <input
                            type="text"
                            value={
                              tubsItem?.flavorDescriptions?.[fl] ??
                              CAKE_TUB_FLAVORS.find((t) => t.name.toLowerCase() === fl.toLowerCase())?.desc ??
                              ''
                            }
                            onChange={(e) => handleUpdateFlavorDescription('item_cake_tubs', fl, e.target.value)}
                            placeholder={`Tagline for ${fl}...`}
                            className="w-full rounded-lg border border-[#D8C4AC] bg-white px-2.5 py-1.5 text-[11px] text-[#52393B] placeholder-[#9D8580]"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* 4. CUPCAKES PACK PRICING & FLAVOR SURCHARGES */}
          {(() => {
            const cupItem = menuItems.find((m) => m.id === 'item_cupcakes');
            const cupFlavors = cupItem?.flavorOptions || CAKE_FLAVORS;
            const packKeys = [
              { key: 'Mini Size · 6', label: 'Mini Size · Pack of 6', fallback: 4500 },
              { key: 'Mini Size · 12', label: 'Mini Size · Pack of 12', fallback: 8500 },
              { key: 'Big Size · 6', label: 'Big Size · Pack of 6', fallback: 7500 },
              { key: 'Big Size · 12', label: 'Big Size · Pack of 12', fallback: 14000 },
              { key: 'third_flavor_fee', label: '3rd Flavor Mix Extra Fee', fallback: 2000 }
            ];
            return (
              <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-8 shadow-xs space-y-6">
                <div className="border-b border-[#D8C4AC] pb-3">
                  <h3 className="text-xl font-bold font-serif text-[#2D161A]">
                    4. Cupcakes Pack Pricing &amp; Standalone Flavor Extra Fees
                  </h3>
                  <p className="text-xs text-[#735659] mt-0.5">
                    Edit pack prices, the 3rd flavor fee, and optional per-flavor surcharges shown live to clients.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                  {packKeys.map((pk) => (
                    <div key={pk.key} className="rounded-xl border border-[#C8A49F] bg-[#F6EFEA]/60 p-3 space-y-1.5">
                      <span className="font-semibold text-[#4D0E13] block">{pk.label}</span>
                      <input
                        type="number"
                        min={0}
                        value={cupItem?.priceMatrix?.[pk.key] ?? pk.fallback}
                        onChange={(e) =>
                          handleUpdateMenuPriceKey('item_cupcakes', pk.key, parseInt(e.target.value, 10) || 0)
                        }
                        className="w-full rounded-lg border border-[#D8C4AC] bg-white p-1.5 font-mono font-bold text-[#2D161A]"
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#4D0E13] block">
                    Cupcake Flavor Surcharges (1st &amp; 2nd flavor picks only · 3rd flavor uses flat 3rd-Flavor Fee above · ₦0 = Included)
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
                    {cupFlavors.map((fl) => {
                      const fKey = `flavor_${fl}`;
                      const avail = cupItem?.optionAvailability?.[fl] !== false;
                      return (
                        <div key={fl} className="rounded-xl border border-[#D8C4AC] bg-[#EEE4DA]/60 p-2.5 space-y-1.5">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-semibold text-[#2D161A] truncate">{fl}</span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleToggleOptionAvail('item_cupcakes', [fl], !avail)}
                                className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                  avail ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                                }`}
                              >
                                {avail ? 'On' : 'Off'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDiscontinueFlavor('item_cupcakes', fl)}
                                className="p-0.5 rounded text-red-600 hover:bg-red-50"
                                title={`Discontinue ${fl}`}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          <input
                            type="number"
                            min={0}
                            value={cupItem?.priceMatrix?.[fKey] ?? 0}
                            onChange={(e) =>
                              handleUpdateMenuPriceKey('item_cupcakes', fKey, parseInt(e.target.value, 10) || 0)
                            }
                            className="w-full rounded-lg border border-[#D8C4AC] bg-white p-1.5 font-mono font-bold text-[#4D0E13]"
                          />
                          <input
                            type="text"
                            value={cupItem?.flavorDescriptions?.[fl] ?? ''}
                            onChange={(e) => handleUpdateFlavorDescription('item_cupcakes', fl, e.target.value)}
                            placeholder={`Tagline for ${fl}...`}
                            className="w-full rounded-lg border border-[#D8C4AC] bg-white px-2 py-1 text-[10px] text-[#52393B] placeholder-[#9D8580]"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Cupcake Frosting Availability Controls (Strictly American Buttercream & Whipped Cream) */}
                <div className="space-y-2.5 pt-2 border-t border-[#D8C4AC]">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#4D0E13] block">
                      Cupcake &amp; Cake Frosting Availability
                    </span>
                    <p className="text-[11px] text-[#735659]">
                      Mark either American Buttercream or Whipped Cream as Available or Not available across your menu &amp; cake forms.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {FROSTING_OPTIONS.map((fr) => {
                      const fKey = `frosting_${fr}`;
                      const isAvail =
                        cupItem?.optionAvailability?.[fKey] !== false &&
                        cupItem?.optionAvailability?.[fr] !== false;
                      return (
                        <div
                          key={fr}
                          className="rounded-xl border border-[#D8C4AC] bg-[#EEE4DA]/60 p-3 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div>
                            <strong className="text-[#2D161A] block">{fr}</strong>
                            <span className={`text-[10px] font-bold ${isAvail ? 'text-emerald-700' : 'text-red-700'}`}>
                              {isAvail ? 'Currently Available' : 'Currently Not available'}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleOptionAvail('item_cupcakes', [fKey, fr], true)}
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                                isAvail
                                  ? 'bg-emerald-700 text-white border-emerald-700 shadow-2xs'
                                  : 'bg-white text-[#52393B] border-[#D8C4AC] hover:bg-emerald-50'
                              }`}
                            >
                              Available
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleOptionAvail('item_cupcakes', [fKey, fr], false)}
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                                !isAvail
                                  ? 'bg-red-700 text-white border-red-700 shadow-2xs'
                                  : 'bg-white text-[#52393B] border-[#D8C4AC] hover:bg-red-50'
                              }`}
                            >
                              Not available
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 5. CHIN CHIN & SMALL CHOPS PRICING */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {(() => {
              const chinItem = menuItems.find((m) => m.id === 'item_chin_chin');
              return (
                <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 shadow-xs space-y-4">
                  <div className="border-b border-[#D8C4AC] pb-3">
                    <h3 className="text-lg font-bold font-serif text-[#2D161A]">
                      5A. Chin Chin Pricing
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {(['Pack', 'Bottle'] as const).map((sz) => (
                      <div key={sz} className="rounded-xl border border-[#D8C4AC] bg-[#EEE4DA]/60 p-3.5 space-y-2">
                        <strong className="text-[#2D161A] block">Chin Chin ({sz})</strong>
                        <input
                          type="number"
                          min={0}
                          value={chinItem?.priceMatrix?.[sz] ?? (sz === 'Pack' ? 1500 : 4000)}
                          onChange={(e) =>
                            handleUpdateMenuPriceKey('item_chin_chin', sz, parseInt(e.target.value, 10) || 0)
                          }
                          className="w-full rounded-lg border border-[#D8C4AC] bg-white p-2 font-mono font-bold text-[#4D0E13]"
                        />
                        <input
                          type="text"
                          value={
                            chinItem?.optionDescriptions?.[sz] ??
                            (sz === 'Pack'
                              ? 'Sealed snack pack for personal craving'
                              : 'Airtight pantry jar with ribbon finish')
                          }
                          onChange={(e) => handleUpdateOptionDescription('item_chin_chin', sz, e.target.value)}
                          placeholder={`Tagline for ${sz}...`}
                          className="w-full rounded-lg border border-[#D8C4AC] bg-white px-2 py-1 text-[11px] text-[#52393B]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {(() => {
              const chopsItem = menuItems.find((m) => m.id === 'item_small_chops');
              return (
                <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 shadow-xs space-y-4">
                  <div className="border-b border-[#D8C4AC] pb-3">
                    <h3 className="text-lg font-bold font-serif text-[#2D161A]">
                      5B. Small Chops Pricing (Mini, Midi, Tray)
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    {SMALL_CHOPS_SIZES.map((sc) => (
                      <div key={sc.id} className="rounded-xl border border-[#D8C4AC] bg-[#EEE4DA]/60 p-3 space-y-2">
                        <strong className="text-[#2D161A] block">{sc.name}</strong>
                        <input
                          type="number"
                          min={0}
                          value={chopsItem?.priceMatrix?.[sc.name] ?? sc.price}
                          onChange={(e) =>
                            handleUpdateMenuPriceKey('item_small_chops', sc.name, parseInt(e.target.value, 10) || 0)
                          }
                          className="w-full rounded-lg border border-[#D8C4AC] bg-white p-1.5 font-mono font-bold text-[#4D0E13]"
                        />
                        <input
                          type="text"
                          value={
                            chopsItem?.optionDescriptions?.[sc.id] ??
                            chopsItem?.optionDescriptions?.[sc.name] ??
                            sc.desc
                          }
                          onChange={(e) => handleUpdateOptionDescription('item_small_chops', sc.id, e.target.value)}
                          placeholder={`Tagline for ${sc.name}...`}
                          className="w-full rounded-lg border border-[#D8C4AC] bg-white px-2 py-1 text-[11px] text-[#52393B]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* 6. PEPPERED PROTEIN PRICING (MIDI & TRAY) */}
          {(() => {
            const protItem = menuItems.find((m) => m.id === 'item_peppered_protein');
            return (
              <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-8 shadow-xs space-y-4">
                <div className="border-b border-[#D8C4AC] pb-3">
                  <h3 className="text-xl font-bold font-serif text-[#2D161A]">
                    6. Peppered Protein Pricing (Midi &amp; Tray Portions)
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                  {PEPPERED_PROTEIN_ITEMS.map((p) => {
                    const midiKey = `${p.id}_midi`;
                    const trayKey = `${p.id}_tray`;
                    const avail = protItem?.optionAvailability?.[p.id] !== false;
                    return (
                      <div key={p.id} className="rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/60 p-4 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <strong className="font-serif text-sm text-[#2D161A]">{p.name}</strong>
                          <button
                            type="button"
                            onClick={() => handleToggleOptionAvail('item_peppered_protein', [p.id, p.name], !avail)}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              avail ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {avail ? 'In Stock' : 'Out'}
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#735659]">Midi (₦):</span>
                          <input
                            type="number"
                            min={0}
                            value={protItem?.priceMatrix?.[midiKey] ?? p.midiPrice}
                            onChange={(e) =>
                              handleUpdateMenuPriceKey('item_peppered_protein', midiKey, parseInt(e.target.value, 10) || 0)
                            }
                            className="w-24 rounded-lg border border-[#D8C4AC] bg-white p-1.5 font-mono font-bold text-[#4D0E13] text-right"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#735659]">Tray (₦):</span>
                          <input
                            type="number"
                            min={0}
                            value={protItem?.priceMatrix?.[trayKey] ?? p.trayPrice}
                            onChange={(e) =>
                              handleUpdateMenuPriceKey('item_peppered_protein', trayKey, parseInt(e.target.value, 10) || 0)
                            }
                            className="w-24 rounded-lg border border-[#D8C4AC] bg-white p-1.5 font-mono font-bold text-[#4D0E13] text-right"
                          />
                        </div>
                        <input
                          type="text"
                          value={
                            protItem?.optionDescriptions?.[p.id] ??
                            protItem?.optionDescriptions?.[p.name] ??
                            p.desc
                          }
                          onChange={(e) => handleUpdateOptionDescription('item_peppered_protein', p.id, e.target.value)}
                          placeholder={`Tagline for ${p.name}...`}
                          className="w-full rounded-lg border border-[#D8C4AC] bg-white px-2 py-1 text-[11px] text-[#52393B]"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* 7. MINI PIES DIRECT PRICE & STOCK EDITOR (Chicken Pie, Meatpie & Combo Pack of 10) */}
          {(() => {
            const pieItem = menuItems.find((m) => m.id === 'item_mini_pies');
            const meatAvail = pieItem?.optionAvailability?.['meat_pie'] !== false;
            const chickenAvail = pieItem?.optionAvailability?.['chicken_pie'] !== false;
            const comboAvail = pieItem?.optionAvailability?.['combo_10'] !== false;
            return (
              <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-8 shadow-xs space-y-5">
                <div className="border-b border-[#D8C4AC] pb-3">
                  <h3 className="text-xl font-bold font-serif text-[#2D161A]">
                    7. Mini Pies Pricing &amp; Stock (Chicken Pie, Meatpie &amp; Duo Combo Pack of 10)
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/60 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <strong className="text-sm font-bold text-[#2D161A]">Mini Meatpie</strong>
                      <button
                        type="button"
                        onClick={() => handleToggleOptionAvail('item_mini_pies', ['meat_pie', 'Mini Meatpie'], !meatAvail)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          meatAvail ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {meatAvail ? 'In Stock' : 'Out of Stock'}
                      </button>
                    </div>
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span>Pack of 6 (₦):</span>
                        <input
                          type="number"
                          min={0}
                          value={pieItem?.priceMatrix?.['meat_pie_6'] ?? 4000}
                          onChange={(e) => handleUpdateMiniPiePrice('meat_pie_6', parseInt(e.target.value, 10) || 0)}
                          className="w-24 rounded-lg border border-[#D8C4AC] bg-white p-1.5 font-mono font-bold text-[#4D0E13] text-right"
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Pack of 12 (₦):</span>
                        <input
                          type="number"
                          min={0}
                          value={pieItem?.priceMatrix?.['meat_pie_12'] ?? 7500}
                          onChange={(e) => handleUpdateMiniPiePrice('meat_pie_12', parseInt(e.target.value, 10) || 0)}
                          className="w-24 rounded-lg border border-[#D8C4AC] bg-white p-1.5 font-mono font-bold text-[#4D0E13] text-right"
                        />
                      </div>
                      <input
                        type="text"
                        value={
                          pieItem?.optionDescriptions?.['meat'] ??
                          'Flaky golden pastry parcels generously filled with savory minced beef, potatoes, and aromatic herbs.'
                        }
                        onChange={(e) => handleUpdateOptionDescription('item_mini_pies', 'meat', e.target.value)}
                        placeholder="Meatpie tagline..."
                        className="w-full rounded-lg border border-[#D8C4AC] bg-white px-2 py-1 text-[11px] text-[#52393B]"
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/60 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <strong className="text-sm font-bold text-[#2D161A]">Mini Chicken Pie</strong>
                      <button
                        type="button"
                        onClick={() => handleToggleOptionAvail('item_mini_pies', ['chicken_pie', 'Mini Chicken Pie'], !chickenAvail)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          chickenAvail ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {chickenAvail ? 'In Stock' : 'Out of Stock'}
                      </button>
                    </div>
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span>Pack of 6 (₦):</span>
                        <input
                          type="number"
                          min={0}
                          value={pieItem?.priceMatrix?.['chicken_pie_6'] ?? 4500}
                          onChange={(e) => handleUpdateMiniPiePrice('chicken_pie_6', parseInt(e.target.value, 10) || 0)}
                          className="w-24 rounded-lg border border-[#D8C4AC] bg-white p-1.5 font-mono font-bold text-[#4D0E13] text-right"
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Pack of 12 (₦):</span>
                        <input
                          type="number"
                          min={0}
                          value={pieItem?.priceMatrix?.['chicken_pie_12'] ?? 8500}
                          onChange={(e) => handleUpdateMiniPiePrice('chicken_pie_12', parseInt(e.target.value, 10) || 0)}
                          className="w-24 rounded-lg border border-[#D8C4AC] bg-white p-1.5 font-mono font-bold text-[#4D0E13] text-right"
                        />
                      </div>
                      <input
                        type="text"
                        value={
                          pieItem?.optionDescriptions?.['chicken'] ??
                          'Crispy butter crust stuffed with succulent spiced diced chicken breast, carrots, and potatoes.'
                        }
                        onChange={(e) => handleUpdateOptionDescription('item_mini_pies', 'chicken', e.target.value)}
                        placeholder="Chicken Pie tagline..."
                        className="w-full rounded-lg border border-[#D8C4AC] bg-white px-2 py-1 text-[11px] text-[#52393B]"
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#C8A49F] bg-[#F6EFEA] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <strong className="text-sm font-bold text-[#4D0E13]">Duo Combo (Pack of 10)</strong>
                      <button
                        type="button"
                        onClick={() => handleToggleOptionAvail('item_mini_pies', ['combo_10'], !comboAvail)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          comboAvail ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {comboAvail ? 'In Stock' : 'Out of Stock'}
                      </button>
                    </div>
                    <p className="text-[11px] text-[#735659]">5 Chicken Pies + 5 Meatpies</p>
                    <div className="flex items-center justify-between text-xs">
                      <span>Combo Price (₦):</span>
                      <input
                        type="number"
                        min={0}
                        value={pieItem?.priceMatrix?.['pie_combo_10'] ?? 6500}
                        onChange={(e) => handleUpdateMiniPiePrice('pie_combo_10', parseInt(e.target.value, 10) || 0)}
                        className="w-24 rounded-lg border border-[#C8A49F] bg-white p-1.5 font-mono font-bold text-[#4D0E13] text-right"
                      />
                    </div>
                    <input
                      type="text"
                      value={
                        pieItem?.optionDescriptions?.['combo'] ??
                        'The best of both worlds: 5x Mini Chicken Pies + 5x Mini Meatpies in a celebratory box.'
                      }
                      onChange={(e) => handleUpdateOptionDescription('item_mini_pies', 'combo', e.target.value)}
                      placeholder="Duo Combo tagline..."
                      className="w-full rounded-lg border border-[#C8A49F] bg-white px-2 py-1 text-[11px] text-[#52393B]"
                    />
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 8. PLAIN CAKES BASE PRICING MATRIX BY FLAVOR & INCHES */}
          {(() => {
            const plainItem = menuItems.find((m) => m.id === 'item_plain_cakes');
            const plainFlavors = plainItem?.flavorOptions || CAKE_FLAVORS;
            const inchList = plainItem?.inchesOptions || [5, 6, 7, 8, 9, 10, 12, 14];
            return (
              <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-8 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#D8C4AC] pb-4">
                  <div>
                    <h3 className="text-xl font-bold font-serif text-[#2D161A]">
                      8. Plain Cakes Base Pricing Matrix (5" to 14")
                    </h3>
                    <p className="text-xs text-[#735659] mt-0.5">
                      Pick a flavor and shape to edit base prices per inch on the Plain Cakes builder.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <select
                      value={plainFlavors.includes(adminPlainFlavor) ? adminPlainFlavor : plainFlavors[0] || 'Vanilla'}
                      onChange={(e) => setAdminPlainFlavor(e.target.value)}
                      className="rounded-xl border border-[#D8C4AC] bg-white p-2 font-semibold text-[#2D161A]"
                    >
                      {plainFlavors.map((fl) => (
                        <option key={fl} value={fl}>{fl}</option>
                      ))}
                    </select>
                    <div className="flex rounded-xl border border-[#D8C4AC] overflow-hidden">
                      {(['Circle', 'Square'] as const).map((sh) => (
                        <button
                          key={sh}
                          type="button"
                          onClick={() => setAdminPlainShape(sh)}
                          className={`px-3 py-2 font-bold ${
                            adminPlainShape === sh
                              ? 'bg-[#4D0E13] text-white'
                              : 'bg-white text-[#52393B]'
                          }`}
                        >
                          {sh}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  {inchList.map((inch) => {
                    const activeFlav = plainFlavors.includes(adminPlainFlavor) ? adminPlainFlavor : plainFlavors[0] || 'Vanilla';
                    const key = `${adminPlainShape} · ${inch} · ${activeFlav}`;
                    const currentVal = plainItem?.priceMatrix?.[key] ?? getPlainCakePrice(inch, activeFlav, adminPlainShape);
                    return (
                      <div key={inch} className="rounded-xl border border-[#D8C4AC] bg-[#EEE4DA]/60 p-3 space-y-1.5">
                        <span className="font-bold text-[#2D161A] block">
                          {adminPlainShape} {inch}" ({activeFlav})
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={currentVal}
                          onChange={(e) =>
                            handleUpdateMenuPriceKey('item_plain_cakes', key, parseInt(e.target.value, 10) || 0)
                          }
                          className="w-full rounded-lg border border-[#D8C4AC] bg-white p-1.5 font-mono font-bold text-[#4D0E13]"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* 8B. CAKE LOAF PRICING & AVAILABILITY MATRIX (SIZES 6", 7", 8") */}
          {(() => {
            const loafItem = menuItems.find((m) => m.id === 'item_cake_loaf');
            const loafFlavors = loafItem?.flavorOptions || CAKE_LOAF_FLAVORS;
            const loafSizes = loafItem?.inchesOptions || [...CAKE_LOAF_SIZES];
            const activeFlav = loafFlavors.includes(adminLoafFlavor)
              ? adminLoafFlavor
              : loafFlavors[0] || 'Vanilla';
            const slug = activeFlav.toLowerCase().replace(/[^a-z0-9]/g, '_');
            const isFlavorAvail =
              loafItem?.optionAvailability?.[activeFlav] !== false &&
              loafItem?.optionAvailability?.[slug] !== false;
            return (
              <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-8 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#D8C4AC] pb-4">
                  <div>
                    <h3 className="text-xl font-bold font-serif text-[#2D161A]">
                      8B. Cake Loaf Pricing &amp; Availability Matrix (6&quot;, 7&quot;, 8&quot;)
                    </h3>
                    <p className="text-xs text-[#735659] mt-0.5">
                      Pick a flavor to edit prices for Size 6&quot;, 7&quot;, and 8&quot;, or mark any flavor/size combo as &quot;Not available&quot;.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <select
                      value={activeFlav}
                      onChange={(e) => setAdminLoafFlavor(e.target.value)}
                      className="rounded-xl border border-[#D8C4AC] bg-white p-2 font-semibold text-[#2D161A]"
                    >
                      {loafFlavors.map((fl) => (
                        <option key={fl} value={fl}>{fl}</option>
                      ))}
                    </select>
                    {loafItem && (
                      <button
                        type="button"
                        onClick={() =>
                          updateMenuItem({
                            ...loafItem,
                            optionAvailability: {
                              ...(loafItem.optionAvailability || {}),
                              [activeFlav]: !isFlavorAvail,
                              [slug]: !isFlavorAvail
                            }
                          })
                        }
                        className={`px-3 py-2 rounded-xl font-bold border transition ${
                          isFlavorAvail
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                            : 'bg-red-100 text-red-800 border-red-300'
                        }`}
                      >
                        {isFlavorAvail ? 'Flavor: Available' : 'Flavor: Not available'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  {loafSizes.map((sz) => {
                    const key = `${sz} · ${activeFlav}`;
                    const currentVal = loafItem?.priceMatrix?.[key] ?? getCakeLoafPrice(sz, activeFlav);
                    const isSizeAvail = loafItem?.sizeAvailability?.[String(sz)] !== false;
                    const isComboAvail = loafItem?.optionAvailability?.[key] !== false && isSizeAvail && isFlavorAvail;
                    return (
                      <div key={sz} className="rounded-xl border border-[#D8C4AC] bg-[#EEE4DA]/60 p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#2D161A]">
                            Size {sz}&quot; ({activeFlav})
                          </span>
                          {loafItem && (
                            <button
                              type="button"
                              onClick={() =>
                                updateMenuItem({
                                  ...loafItem,
                                  optionAvailability: {
                                    ...(loafItem.optionAvailability || {}),
                                    [key]: !(loafItem.optionAvailability?.[key] !== false)
                                  }
                                })
                              }
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                isComboAvail
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                  : 'bg-red-100 text-red-800 border border-red-300'
                              }`}
                            >
                              {isComboAvail ? 'Available' : 'Not available'}
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-[#4D0E13]">₦</span>
                          <input
                            type="number"
                            min={0}
                            value={currentVal}
                            onChange={(e) =>
                              handleUpdateMenuPriceKey('item_cake_loaf', key, parseInt(e.target.value, 10) || 0)
                            }
                            className="w-full rounded-lg border border-[#D8C4AC] bg-white p-1.5 font-mono font-bold text-[#4D0E13]"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* 9. CAKE FILLINGS PRICING, AVAILABILITY & CUSTOM FILLINGS */}
          <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-8 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C4AC] pb-3">
              <div>
                <h3 className="text-xl font-bold font-serif text-[#2D161A]">
                  9. Cake Fillings Pricing, Availability &amp; Custom Fillings
                </h3>
                <p className="text-xs text-[#735659] mt-0.5">
                  Edit filling prices (₦), toggle In Stock / Out of Stock, discontinue fillings, or add new fillings. Syncs across Cupcakes, Plain Cakes &amp; Custom Cake Studio.
                </p>
              </div>
              <span className="text-[11px] font-mono bg-[#F6EFEA] text-[#4D0E13] border border-[#C8A49F] px-3 py-1 rounded-full font-semibold">
                {cakeFillings.filter((f) => f.available !== false).length} / {cakeFillings.length} Active Fillings
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {cakeFillings.map((fil) => {
                const isFilAvail = fil.available !== false;
                return (
                  <div
                    key={fil.id}
                    className={`rounded-xl border p-3.5 space-y-2.5 transition ${
                      isFilAvail
                        ? 'border-[#D8C4AC] bg-[#EEE4DA]/60'
                        : 'border-red-200 bg-red-50/40 opacity-85'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <strong className={`font-serif block truncate ${isFilAvail ? 'text-[#2D161A]' : 'text-gray-500 line-through'}`}>
                          {fil.name}
                        </strong>
                        <span className="text-[10px] text-[#735659] block truncate">
                          Best with: {fil.bestPairingFlavors?.join(', ') || 'All'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleCakeFillingAvailability(fil.id)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            isFilAvail ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {isFilAvail ? 'In Stock' : 'Out'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCakeFilling(fil.id)}
                          className="p-1 rounded border border-red-200 bg-white text-red-600 hover:bg-red-50"
                          title={`Discontinue ${fil.name}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#735659]">Extra Price (₦):</span>
                      <input
                        type="number"
                        min={0}
                        value={fil.price}
                        onChange={(e) => updateCakeFillingPrice(fil.id, parseInt(e.target.value, 10) || 0)}
                        className="w-24 rounded-lg border border-[#D8C4AC] bg-white p-1.5 font-mono font-bold text-[#4D0E13] text-right shrink-0"
                      />
                    </div>
                    <input
                      type="text"
                      value={fil.description}
                      onChange={(e) => updateCakeFillingDetails(fil.id, { description: e.target.value })}
                      placeholder="Filling tagline / description..."
                      className="w-full rounded-lg border border-[#D8C4AC] bg-white px-2.5 py-1.5 text-[11px] text-[#52393B] placeholder-[#9D8580]"
                    />
                  </div>
                );
              })}
            </div>

            {/* Add New Filling Form */}
            <form
              onSubmit={handleCreateFilling}
              className="rounded-2xl border border-[#C8A49F] bg-[#F6EFEA]/60 p-4 space-y-3 text-xs"
            >
              <strong className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] block">
                + Add New Cake Filling
              </strong>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={newFillingName}
                  onChange={(e) => setNewFillingName(e.target.value)}
                  placeholder="Enter filling name"
                  className="rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs text-[#2D161A]"
                />
                <input
                  type="number"
                  min={0}
                  value={newFillingPrice}
                  onChange={(e) => setNewFillingPrice(parseInt(e.target.value, 10) || 0)}
                  placeholder="Price (₦)"
                  className="rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 font-mono font-bold text-[#4D0E13]"
                />
                <input
                  type="text"
                  value={newFillingPairings}
                  onChange={(e) => setNewFillingPairings(e.target.value)}
                  placeholder="Best pairings (comma-separated)"
                  className="rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs text-[#2D161A]"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-4 py-2 font-bold transition flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Filling
                </button>
              </div>
              <input
                type="text"
                value={newFillingDesc}
                onChange={(e) => setNewFillingDesc(e.target.value)}
                placeholder="Optional short description for clients..."
                className="w-full rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs text-[#2D161A]"
              />
            </form>
          </div>

          {/* 9B. CLEAR ACRYLIC LUXURY CAKE BOX STOCK & PRICING BY SIZE */}
          <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-8 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8C4AC] pb-3">
              <div>
                <h3 className="text-xl font-bold font-serif text-[#2D161A]">
                  9B. Clear Acrylic Luxury Cake Box Stock &amp; Pricing by Size
                </h3>
                <p className="text-xs text-[#735659] mt-0.5">
                  Set per-size Naira pricing and toggle which cake sizes have clear acrylic showcase boxes in stock. Live prices update in Custom Cake Studio &amp; Joint Checkout.
                </p>
              </div>
              <span className="font-mono text-xs font-bold bg-[#F6EFEA] text-[#4D0E13] border border-[#C8A49F] px-3.5 py-1.5 rounded-full">
                {ACRYLIC_BOX_SIZES.filter((s) => acrylicBoxStock[s] === false).length} Size(s) Out of Stock
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {ACRYLIC_BOX_SIZES.map((sz) => {
                const inStock = acrylicBoxStock[sz] !== false;
                const currentPrice = acrylicBoxPrices[sz] ?? 4500;
                return (
                  <div
                    key={sz}
                    className={`rounded-2xl border p-4 space-y-3 transition ${
                      inStock
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-red-200 bg-red-50/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <strong className="font-serif text-sm text-[#2D161A] block">{sz}</strong>
                        <span className={`text-[11px] font-bold ${inStock ? 'text-emerald-700' : 'text-red-700'}`}>
                          {inStock ? 'In Stock' : 'Out of Stock'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleAcrylicBoxStock(sz)}
                        className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition ${
                          inStock
                            ? 'bg-white border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                            : 'bg-white border-red-300 text-red-800 hover:bg-red-100'
                        }`}
                      >
                        Toggle Stock
                      </button>
                    </div>

                    <div className="flex items-center gap-2 pt-1 border-t border-black/5">
                      <span className="text-[11px] font-semibold text-[#735659]">Size Price:</span>
                      <div className="flex items-center gap-1 ml-auto">
                        <span className="font-mono font-bold text-[#4D0E13]">₦</span>
                        <input
                          type="number"
                          min={0}
                          value={currentPrice}
                          onChange={(e) => updateAcrylicBoxPrice(sz, parseFloat(e.target.value) || 0)}
                          className="w-24 rounded-lg border border-[#D8C4AC] bg-white px-2.5 py-1 text-right font-mono font-bold text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Specialty Decorations Manager */}
          <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-8 shadow-xs space-y-6">
            <div className="border-b border-[#D8C4AC] pb-4">
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] font-semibold">
                Custom Studio Options
              </span>
              <h3 className="text-xl font-serif font-bold text-[#2D161A]">
                Specialty Decorations & Finishes
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {decorations.map((d) => {
                const isCustomQuote = isCustomQuoteDecoration(d);
                const isSizedBox = d.pricingMode === 'sized_box' || d.id === 'decor_acrylic_box';
                return (
                  <div key={d.id} className="p-4 rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/60 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xl">{d.icon}</span>
                      <div className="flex items-center gap-1.5">
                        {!isSizedBox && (
                          <button
                            type="button"
                            onClick={() =>
                              updateDecoration({
                                ...d,
                                pricingMode: isCustomQuote ? 'fixed' : 'custom_quote',
                                price: isCustomQuote ? d.price || 2500 : 0
                              })
                            }
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition ${
                              isCustomQuote
                                ? 'bg-[#F6EFEA] border-[#C8A49F] text-[#4D0E13]'
                                : 'bg-white border-[#D8C4AC] text-[#52393B]'
                            }`}
                          >
                            {isCustomQuote ? 'Quoted Individually' : 'Fixed ₦ Price'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => updateDecoration({ ...d, activeInStudio: !d.activeInStudio })}
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            d.activeInStudio ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-600'
                          }`}
                        >
                          {d.activeInStudio ? 'Active' : 'Inactive'}
                        </button>
                      </div>
                    </div>

                    <strong className="font-serif font-bold text-sm text-[#2D161A] block">{d.name}</strong>

                    {isCustomQuote ? (
                      <div className="rounded-lg border border-[#C8A49F] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#4D0E13]">
                        Quoted individually — priced on Chef Specification by size, complexity &amp; quantity
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="text-[#735659]">
                          {isSizedBox ? 'Default Reference (₦):' : 'Reference Price (₦):'}
                        </span>
                        <input
                          type="number"
                          value={d.price}
                          onChange={(e) => updateDecoration({ ...d, price: parseInt(e.target.value, 10) || 0 })}
                          className="w-24 rounded-lg border border-[#D8C4AC] bg-white p-1 font-mono text-xs font-bold text-[#4D0E13]"
                        />
                      </div>
                    )}

                    <input
                      type="text"
                      value={d.description}
                      onChange={(e) => updateDecoration({ ...d, description: e.target.value })}
                      placeholder="Decoration tagline / description..."
                      className="w-full rounded-lg border border-[#D8C4AC] bg-white px-2.5 py-1.5 text-[11px] text-[#52393B] placeholder-[#9D8580]"
                    />
                  </div>
                );
              })}
            </div>

            {/* Celebration Candles — Individual Option & Color Availability */}
            <div className="rounded-2xl border border-[#C8A49F] bg-[#F6EFEA]/55 p-4 sm:p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C4AC] pb-3">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#4D0E13] font-bold block">
                    9C · Celebration Candles Controls
                  </span>
                  <strong className="font-serif text-base text-[#2D161A]">
                    Candle Types &amp; Staple Colors Availability
                  </strong>
                  <p className="text-[11px] text-[#735659] mt-0.5">
                    Toggle individual candle styles and staple colors between Available and Not available in real time. Clients can always write a custom color request.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider font-bold text-[#4D0E13] block">
                    Candle Options
                  </span>
                  <div className="space-y-1.5">
                    {CANDLE_OPTION_ITEMS.map((opt) => {
                      const isAvailable = candleSettings.optionAvailability[opt.id] !== false;
                      return (
                        <div
                          key={opt.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[#D8C4AC] bg-white px-3 py-2"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-[#2D161A] block">{opt.label}</span>
                            <span className="text-[10px] font-mono text-[#735659]">{opt.group}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              updateCandleSettings({
                                ...candleSettings,
                                optionAvailability: {
                                  ...candleSettings.optionAvailability,
                                  [opt.id as CandleOptionId]: !isAvailable
                                }
                              })
                            }
                            className={`px-3 py-1 rounded-full text-[10px] font-bold transition shrink-0 ${
                              isAvailable
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : 'bg-red-50 text-red-700 border border-red-200'
                            }`}
                          >
                            {isAvailable ? 'Available' : 'Not Available'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider font-bold text-[#4D0E13] block">
                    Staple Candle Colors
                  </span>
                  <div className="space-y-1.5">
                    {CANDLE_STAPLE_COLORS.map((col) => {
                      const isAvailable = candleSettings.colorAvailability[col.id] !== false;
                      return (
                        <div
                          key={col.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[#D8C4AC] bg-white px-3 py-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-4 h-4 rounded-full border border-[#D8C4AC] shrink-0"
                              style={{ backgroundColor: col.hex }}
                            />
                            <span className="font-semibold text-[#2D161A]">{col.label}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              updateCandleSettings({
                                ...candleSettings,
                                colorAvailability: {
                                  ...candleSettings.colorAvailability,
                                  [col.id as CandleColorId]: !isAvailable
                                }
                              })
                            }
                            className={`px-3 py-1 rounded-full text-[10px] font-bold transition shrink-0 ${
                              isAvailable
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : 'bg-red-50 text-red-700 border border-red-200'
                            }`}
                          >
                            {isAvailable ? 'Available' : 'Not Available'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 9D. CUSTOM CAKE SHAPES & FLAVOURS AVAILABILITY */}
          {(() => {
            const plainFlavors9D = menuItems.find((m) => m.id === 'item_plain_cakes')?.flavorOptions || [];
            const cupFlavors9D = menuItems.find((m) => m.id === 'item_cupcakes')?.flavorOptions || [];
            const allStudioFlavors9D = Array.from(
              new Set([...CAKE_FLAVORS, ...plainFlavors9D, ...cupFlavors9D])
            );
            return (
              <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-8 shadow-xs space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8C4AC] pb-3">
                  <div>
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] font-semibold">
                      9D · Custom Studio Availability Controls
                    </span>
                    <h3 className="text-xl font-bold font-serif text-[#2D161A]">
                      Custom Cake Options (Bento to Tiered), Shapes &amp; Cake Flavours Availability
                    </h3>
                    <p className="text-xs text-[#735659] mt-0.5">
                      Toggle individual custom cake options from Bento to Tiered, pan shapes, and cake flavours between Available and Not Available. Syncs live across Custom Cake Studio, Tiered Builder, and Joint Checkout.
                    </p>
                  </div>
                </div>

                {/* Custom Cake Categories (Bento to Tiered) Availability */}
                <div className="space-y-2.5 text-xs border-b border-[#EEE4DA] pb-5">
                  <span className="font-mono text-[10px] uppercase tracking-wider font-bold text-[#4D0E13] block">
                    Custom Cake Options — Bento to Tiered (
                    {
                      CUSTOM_CAKE_CATEGORY_OPTIONS.filter(
                        (opt) => customCakeAvailability.categories?.[opt.id] !== false
                      ).length
                    }{' '}
                    / {CUSTOM_CAKE_CATEGORY_OPTIONS.length} Available)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {CUSTOM_CAKE_CATEGORY_OPTIONS.map((opt) => {
                      const isAvail = customCakeAvailability.categories?.[opt.id] !== false;
                      const label =
                        studioTaglines.customCakeCategories[opt.id]?.label || opt.label;
                      return (
                        <div
                          key={opt.id}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition ${
                            isAvail
                              ? 'border-[#D8C4AC] bg-[#FBF7F2]'
                              : 'border-red-200 bg-red-50/40 opacity-85'
                          }`}
                        >
                          <span
                            className={`font-semibold truncate ${
                              isAvail ? 'text-[#2D161A]' : 'text-gray-500 line-through'
                            }`}
                          >
                            {label}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              toggleCustomCategoryAvailability(opt.id as CustomCakeCategoryId)
                            }
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition shrink-0 ${
                              isAvail
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-200/70'
                                : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                            }`}
                          >
                            {isAvail ? 'Available' : 'Not Available'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
                  {/* Shapes Availability */}
                  <div className="space-y-2.5">
                    <span className="font-mono text-[10px] uppercase tracking-wider font-bold text-[#4D0E13] block">
                      Cake Shapes
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {CUSTOM_CAKE_SHAPE_OPTIONS.map((opt) => {
                        const isAvail = customCakeAvailability.shapes[opt.id] !== false;
                        return (
                          <div
                            key={opt.id}
                            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition ${
                              isAvail
                                ? 'border-[#D8C4AC] bg-[#FBF7F2]'
                                : 'border-red-200 bg-red-50/40 opacity-85'
                            }`}
                          >
                            <span
                              className={`font-semibold ${
                                isAvail ? 'text-[#2D161A]' : 'text-gray-500 line-through'
                              }`}
                            >
                              {opt.label}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleCustomShapeAvailability(opt.id as CustomCakeShapeOptionId)}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition shrink-0 ${
                                isAvail
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-200/70'
                                  : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                              }`}
                            >
                              {isAvail ? 'Available' : 'Not Available'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Cake Flavours Availability */}
                  <div className="space-y-2.5">
                    <span className="font-mono text-[10px] uppercase tracking-wider font-bold text-[#4D0E13] block">
                      Cake Flavours ({allStudioFlavors9D.filter((f) => customCakeAvailability.flavors[f] !== false).length} / {allStudioFlavors9D.length} Available)
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {allStudioFlavors9D.map((flavor) => {
                        const isAvail = customCakeAvailability.flavors[flavor] !== false;
                        return (
                          <div
                            key={flavor}
                            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition ${
                              isAvail
                                ? 'border-[#D8C4AC] bg-[#FBF7F2]'
                                : 'border-red-200 bg-red-50/40 opacity-85'
                            }`}
                          >
                            <span
                              className={`font-semibold truncate ${
                                isAvail ? 'text-[#2D161A]' : 'text-gray-500 line-through'
                              }`}
                            >
                              {flavor}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleCustomFlavorAvailability(flavor)}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition shrink-0 ${
                                isAvail
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-200/70'
                                  : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                              }`}
                            >
                              {isAvail ? 'Available' : 'Not Available'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 10. HERO SIGNATURE & CUSTOM CAKE STUDIO TAGLINES EDITOR */}
          {(() => {
            const plainFlavors = menuItems.find((m) => m.id === 'item_plain_cakes')?.flavorOptions || [];
            const cupFlavors = menuItems.find((m) => m.id === 'item_cupcakes')?.flavorOptions || [];
            const allStudioFlavors = Array.from(
              new Set([...CAKE_FLAVORS, ...plainFlavors, ...cupFlavors])
            );
            return (
              <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-8 shadow-xs space-y-6">
                <div className="border-b border-[#D8C4AC] pb-4">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] font-semibold">
                    Home Hero &amp; Custom Cake Copy
                  </span>
                  <h3 className="text-xl font-serif font-bold text-[#2D161A]">
                    10. Brand, Hero Signature &amp; Custom Cake Studio Taglines
                  </h3>
                  <p className="text-xs text-[#735659] mt-0.5">
                    Edit your Bakery Brand Tagline (Header, Footer &amp; Invoices), Home Hero Signature Banner &amp; Subtitle, Custom Cake Studio header, cake style taglines, and individual sponge flavor taglines live.
                  </p>
                </div>

                {/* Bakery Brand Tagline (Header, Hero & Footer) */}
                <div className="rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/60 p-4 space-y-2.5 text-xs">
                  <strong className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] block">
                    Brand Tagline · Header Bar, Hero Quote &amp; Footer
                  </strong>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={settingsForm.tagline}
                      onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
                      placeholder="From my palate to yours — made with feeling, finished with a little flair."
                      className="flex-1 rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs text-[#2D161A] overflow-x-auto"
                    />
                    <button
                      type="button"
                      onClick={() => void updateBakerySettings(settingsForm)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-4 py-2 text-xs font-bold transition shrink-0"
                    >
                      <Save className="w-3.5 h-3.5 text-[#C8A49F]" />
                      Save Tagline
                    </button>
                  </div>
                </div>

                {/* Home Hero Signature Card Copy */}
                <div className="rounded-2xl border border-[#C8A49F] bg-[#F6EFEA]/60 p-4 space-y-3 text-xs">
                  <strong className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] block">
                    Home Hero · Signature Spotlight Card
                  </strong>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-semibold text-[#52393B] block mb-1">Badge Label</label>
                      <input
                        type="text"
                        value={studioTaglines.signatureBadge}
                        onChange={(e) =>
                          updateStudioTaglines({ ...studioTaglines, signatureBadge: e.target.value })
                        }
                        className="w-full rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs text-[#2D161A]"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-[#52393B] block mb-1">Signature Headline</label>
                      <input
                        type="text"
                        value={studioTaglines.signatureTitle}
                        onChange={(e) =>
                          updateStudioTaglines({ ...studioTaglines, signatureTitle: e.target.value })
                        }
                        className="w-full rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs font-semibold text-[#2D161A]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="font-semibold text-[#52393B] block mb-1">Signature Subtitle (Scrollable)</label>
                    <textarea
                      rows={3}
                      value={studioTaglines.signatureSubtitle}
                      onChange={(e) =>
                        updateStudioTaglines({ ...studioTaglines, signatureSubtitle: e.target.value })
                      }
                      className="w-full rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs text-[#2D161A] overflow-y-auto"
                    />
                  </div>
                </div>

                {/* Custom Cake Studio Banner & Category Taglines */}
                <div className="rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/60 p-4 space-y-4 text-xs">
                  <strong className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] block">
                    Custom Cake Studio · Hero &amp; Cake Styles
                  </strong>
                  <div className="grid grid-cols-1 gap-3">
                    <div>
                      <label className="font-semibold text-[#52393B] block mb-1">Studio Eyebrow Tagline</label>
                      <input
                        type="text"
                        value={studioTaglines.customCakeStudioTagline}
                        onChange={(e) =>
                          updateStudioTaglines({ ...studioTaglines, customCakeStudioTagline: e.target.value })
                        }
                        className="w-full rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs text-[#2D161A]"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-[#52393B] block mb-1">Studio Header Description</label>
                      <textarea
                        rows={2}
                        value={studioTaglines.customCakeStudioDescription}
                        onChange={(e) =>
                          updateStudioTaglines({ ...studioTaglines, customCakeStudioDescription: e.target.value })
                        }
                        className="w-full rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs text-[#2D161A]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    {(['bento', 'bento_combo', 'layered', 'tiered'] as const).map((catKey) => (
                      <div key={catKey} className="rounded-xl border border-[#D8C4AC] bg-white p-3 space-y-2">
                        <label className="font-bold text-[#4D0E13] uppercase text-[10px] tracking-wider block">
                          {catKey.replace('_', ' ')} Style
                        </label>
                        <input
                          type="text"
                          value={studioTaglines.customCakeCategories[catKey]?.label || ''}
                          onChange={(e) =>
                            updateStudioTaglines({
                              ...studioTaglines,
                              customCakeCategories: {
                                ...studioTaglines.customCakeCategories,
                                [catKey]: {
                                  ...studioTaglines.customCakeCategories[catKey],
                                  label: e.target.value
                                }
                              }
                            })
                          }
                          placeholder="Style tab label"
                          className="w-full rounded-lg border border-[#D8C4AC] bg-[#EEE4DA]/60 px-2.5 py-1.5 text-xs font-bold text-[#2D161A]"
                        />
                        <input
                          type="text"
                          value={studioTaglines.customCakeCategories[catKey]?.tagline || ''}
                          onChange={(e) =>
                            updateStudioTaglines({
                              ...studioTaglines,
                              customCakeCategories: {
                                ...studioTaglines.customCakeCategories,
                                [catKey]: {
                                  ...studioTaglines.customCakeCategories[catKey],
                                  tagline: e.target.value
                                }
                              }
                            })
                          }
                          placeholder="Style tagline"
                          className="w-full rounded-lg border border-[#D8C4AC] bg-white px-2.5 py-1.5 text-[11px] text-[#52393B]"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Custom Cake Sponge Flavor Taglines */}
                <div className="space-y-3 text-xs">
                  <strong className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] block">
                    Custom Cake Sponge Flavor Taglines
                  </strong>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {allStudioFlavors.map((fl) => (
                      <div key={fl} className="rounded-xl border border-[#D8C4AC] bg-[#EEE4DA]/60 p-3 space-y-1.5">
                        <strong className="font-serif text-xs text-[#2D161A] block">{fl}</strong>
                        <input
                          type="text"
                          value={studioTaglines.customCakeFlavorTaglines[fl] || ''}
                          onChange={(e) =>
                            updateStudioTaglines({
                              ...studioTaglines,
                              customCakeFlavorTaglines: {
                                ...studioTaglines.customCakeFlavorTaglines,
                                [fl]: e.target.value
                              }
                            })
                          }
                          placeholder={`Tagline for ${fl} sponge...`}
                          className="w-full rounded-lg border border-[#D8C4AC] bg-white px-2.5 py-1.5 text-[11px] text-[#52393B] placeholder-[#9D8580]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 11. EDITABLE & SCROLLABLE FAQ SECTION MANAGER */}
          <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-8 shadow-xs space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D8C4AC] pb-4">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] font-semibold">
                  Home Page Information
                </span>
                <h3 className="text-xl font-serif font-bold text-[#2D161A]">
                  11. Frequently Asked Questions (FAQ) Editor
                </h3>
                <p className="text-xs text-[#735659] mt-0.5">
                  Edit, add, or remove FAQs displayed on your storefront. Scroll below to manage all entries.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const nextFaq: FaqItem = {
                      id: `faq_${Date.now()}`,
                      category: 'General',
                      question: 'New Question',
                      answer: 'Answer details here...'
                    };
                    updateFaqItems([...faqItems, nextFaq]);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-3.5 py-2 text-xs font-bold transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add FAQ Item
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetFaqItems();
                    notify('FAQs restored to bakery defaults.', 'info');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8C4AC] bg-[#EEE4DA] hover:bg-[#F6EFEA] text-[#4D0E13] px-3.5 py-2 text-xs font-bold transition"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Reset Defaults ({FAQ_ITEMS.length})
                </button>
              </div>
            </div>

            <div className="max-h-[480px] overflow-y-auto pr-1 space-y-3">
              {faqItems.map((faq, idx) => (
                <div
                  key={faq.id || `faq_${idx}`}
                  className="rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/55 p-4 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#4D0E13]">
                      FAQ #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (faqItems.length <= 1) {
                          notify('Keep at least one FAQ item visible on the Home page.', 'warning');
                          return;
                        }
                        updateFaqItems(faqItems.filter((_, i) => i !== idx));
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-red-700 hover:text-red-900"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="font-semibold text-[#52393B] block mb-1">Category Badge</label>
                      <input
                        type="text"
                        value={faq.category}
                        onChange={(e) => {
                          const updated = faqItems.map((item, i) =>
                            i === idx ? { ...item, category: e.target.value } : item
                          );
                          updateFaqItems(updated);
                        }}
                        className="w-full rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs font-mono text-[#4D0E13]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="font-semibold text-[#52393B] block mb-1">Question</label>
                      <input
                        type="text"
                        value={faq.question}
                        onChange={(e) => {
                          const updated = faqItems.map((item, i) =>
                            i === idx ? { ...item, question: e.target.value } : item
                          );
                          updateFaqItems(updated);
                        }}
                        className="w-full rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs font-semibold text-[#2D161A]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="font-semibold text-[#52393B] block mb-1">Answer</label>
                    <textarea
                      rows={3}
                      value={faq.answer}
                      onChange={(e) => {
                        const updated = faqItems.map((item, i) =>
                          i === idx ? { ...item, answer: e.target.value } : item
                        );
                        updateFaqItems(updated);
                      }}
                      className="w-full rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs text-[#52393B] overflow-y-auto"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CLIENT REVIEWS MODERATION */}
      {activeTab === 'reviews' && (
        <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-10 shadow-xs space-y-6">
          <div className="border-b border-[#D8C4AC] pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] font-semibold">
                Home Screen Testimonials Control
              </span>
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D161A]">
                Reviews Spot Management
              </h2>
              <p className="text-xs sm:text-sm text-[#735659] mt-1">
                Show or remove any review on your Home screen at any time, add approved testimonials directly, or delete reviews permanently.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="text-xs font-mono font-bold bg-[#F6EFEA] text-[#4D0E13] px-3.5 py-1.5 rounded-full border border-[#C8A49F]">
                {reviews.filter((r) => r.isApprovedForHome).length} / {reviews.length} on Home Screen
              </span>
              {reviews.some((r) => r.isApprovedForHome) && (
                <button
                  type="button"
                  onClick={() => setAllReviewsHomeVisibility(false)}
                  className="rounded-xl border border-[#D8C4AC] bg-white hover:bg-[#F6EFEA] text-[#4D0E13] px-3 py-1.5 text-xs font-bold transition"
                >
                  Remove All from Home
                </button>
              )}
              {reviews.some((r) => !r.isApprovedForHome) && (
                <button
                  type="button"
                  onClick={() => setAllReviewsHomeVisibility(true)}
                  className="rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-3 py-1.5 text-xs font-bold transition"
                >
                  Add All Back to Home
                </button>
              )}
              {reviews.length > 0 && (
                !confirmClearAllReviews ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAllReviews(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 px-3 py-1.5 text-xs font-bold transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear All Reviews
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5 rounded-xl border border-red-400 bg-red-50 px-2.5 py-1">
                    <span className="text-[11px] font-bold text-red-800">Delete all {reviews.length} reviews?</span>
                    <button
                      type="button"
                      disabled={clearingAllReviews}
                      onClick={async () => {
                        setClearingAllReviews(true);
                        try {
                          await clearAllReviews();
                          setConfirmClearAllReviews(false);
                        } finally {
                          setClearingAllReviews(false);
                        }
                      }}
                      className="rounded-lg bg-red-700 hover:bg-red-800 text-white px-2.5 py-1 text-[10px] font-bold transition disabled:opacity-50"
                    >
                      {clearingAllReviews ? 'Clearing...' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAllReviews(false)}
                      className="rounded-lg border border-[#D8C4AC] bg-white px-2 py-1 text-[10px] font-semibold text-[#52393B]"
                    >
                      Cancel
                    </button>
                  </div>
                )
              )}
            </div>
          </div>

          {/* Add Review Inline Form */}
          <form
            onSubmit={handleAddOwnerReview}
            className="rounded-2xl border border-[#C8A49F] bg-[#F6EFEA]/60 p-5 space-y-3 text-xs"
          >
            <strong className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] block">
              + Add a Client Review to Storefront
            </strong>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={newRevAuthor}
                onChange={(e) => setNewRevAuthor(e.target.value)}
                placeholder="Client Name *"
                className="rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs text-[#2D161A]"
              />
              <input
                type="text"
                value={newRevTitle}
                onChange={(e) => setNewRevTitle(e.target.value)}
                placeholder="Cake / Treat Title"
                className="rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs text-[#2D161A]"
              />
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#D8C4AC] bg-white px-3 py-2">
                <span className="text-[11px] font-semibold text-[#4D0E13]">Rating:</span>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setNewRevRating(n)}
                      className="p-0.5"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          n <= newRevRating ? 'fill-[#4D0E13] text-[#4D0E13]' : 'text-[#D8C4AC]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <textarea
              rows={2}
              required
              value={newRevQuote}
              onChange={(e) => setNewRevQuote(e.target.value)}
              placeholder="Write client review quote..."
              className="w-full rounded-xl border border-[#D8C4AC] bg-white p-3 text-xs text-[#2D161A]"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-[#2D161A]">
                <input
                  type="checkbox"
                  checked={newRevShowOnHome}
                  onChange={(e) => setNewRevShowOnHome(e.target.checked)}
                  className="accent-[#4D0E13]"
                />
                <span>Show on Home Screen immediately</span>
              </label>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-4 py-2 text-xs font-bold transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Save Client Review
              </button>
            </div>
          </form>

          {reviews.length === 0 ? (
            <div className="rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/60 p-8 text-center text-xs text-[#735659]">
              No reviews saved yet. Add a review above or wait for verified client submissions after completed orders.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className={`rounded-2xl border p-5 space-y-3 flex flex-col justify-between transition ${
                    rev.isApprovedForHome
                      ? 'border-[#C8A49F] bg-[#EEE4DA]/70'
                      : 'border-[#D8C4AC] bg-gray-50/70 opacity-85'
                  }`}
                >
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-serif font-bold text-sm text-[#2D161A]">{rev.author || rev.clientName}</span>
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
                          rev.isApprovedForHome
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-gray-200 text-gray-700'
                        }`}
                      >
                        {rev.isApprovedForHome ? 'On Home Screen' : 'Hidden from Home'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex text-[#4D0E13]">
                        {[...Array(rev.rating || rev.stars || 5)].map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-[#4D0E13]" />
                        ))}
                      </div>
                      <span className="text-[11px] text-[#735659]">{rev.date}</span>
                    </div>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#F6EFEA] text-[#4D0E13] border border-[#C8A49F] font-semibold text-[11px]">
                      {rev.title || rev.flavorOrCake}
                    </span>
                    <blockquote className="italic text-[#2D161A] text-xs leading-relaxed">
                      “{rev.quote || rev.comment}”
                    </blockquote>
                    {rev.orderNumber && (
                      <span className="block font-mono text-[10px] text-[#735659]">
                        Order Ref: {rev.orderNumber}
                      </span>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#D8C4AC] flex items-center justify-between gap-2">
                    <button
                      onClick={() => toggleApproveReview(rev.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex-1 ${
                        rev.isApprovedForHome
                          ? 'bg-[#F6EFEA] text-[#4D0E13] border border-[#C8A49F] hover:bg-[#C8A49F]/40'
                          : 'bg-[#4D0E13] text-white hover:bg-[#3D0A0F]'
                      }`}
                    >
                      {rev.isApprovedForHome ? 'Remove from Home Screen' : 'Add Back to Home Screen'}
                    </button>

                    {confirmDeleteReviewId === rev.id ? (
                      <button
                        onClick={() => {
                          deleteReview(rev.id);
                          setConfirmDeleteReviewId(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold"
                      >
                        Confirm Delete
                      </button>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteReviewId(rev.id)}
                        className="p-2 rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50 transition"
                        title="Delete Review"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: FINANCIAL INTELLIGENCE (LIVE ORDER BREAKDOWN) */}
      {activeTab === 'analytics' && (() => {
        const resolveCategory = (o: Order): 'custom_cake' | 'baked_goods' | 'joint' => {
          if (o.orderCategory === 'joint') return 'joint';
          if (o.orderCategory === 'custom_cake') return 'custom_cake';
          if (o.orderCategory === 'baked_goods') return 'baked_goods';
          const hasCustom = o.items.some((i) => i.type === 'custom_cake');
          const hasBaked = o.items.some((i) => i.type === 'menu_item');
          if (hasCustom && hasBaked) return 'joint';
          if (hasCustom) return 'custom_cake';
          return 'baked_goods';
        };

        const ledgerRows = dateFilteredOrders.map((o) => {
          const bk = getOrderPaymentBreakdown(o);
          const category = bk.category;
          const effectiveTotal = bk.totalOrderAmount;
          const rushFee = o.rushFee || 0;
          const deliveryFee = o.deliveryFee || 0;
          const itemsAndCakesBase = Math.max(0, effectiveTotal - rushFee - deliveryFee);

          const collected = bk.finalPaid
            ? effectiveTotal
            : bk.initialPaid
            ? bk.initialPaymentAmount
            : 0;

          const pendingVerification =
            o.status === 'payment_proof_received'
              ? bk.initialPaid
                ? bk.finalBalanceAmount
                : bk.initialPaymentAmount
              : 0;

          const balanceDue = bk.outstandingBalance;

          return {
            order: o,
            category,
            effectiveTotal,
            itemsAndCakesBase,
            rushFee,
            deliveryFee,
            plan: bk.planType,
            collected,
            pendingVerification,
            balanceDue
          };
        });

        const totalPricedValue = ledgerRows.reduce((s, r) => s + r.effectiveTotal, 0);
        const totalCollected = ledgerRows.reduce((s, r) => s + r.collected, 0);
        const totalPendingProof = ledgerRows.reduce((s, r) => s + r.pendingVerification, 0);
        const totalOutstanding = ledgerRows.reduce((s, r) => s + r.balanceDue, 0);
        const unquotedOrders = ledgerRows.filter((r) => r.effectiveTotal === 0);
        const pendingProofCount = ledgerRows.filter((r) => r.pendingVerification > 0).length;
        const collectionPct = totalPricedValue > 0 ? Math.round((totalCollected / totalPricedValue) * 100) : 0;

        // Category Breakdown
        const customRows = ledgerRows.filter((r) => r.category === 'custom_cake');
        const bakedRows = ledgerRows.filter((r) => r.category === 'baked_goods');
        const jointRows = ledgerRows.filter((r) => r.category === 'joint');

        const categorySummary = [
          {
            key: 'custom_cake',
            label: 'Custom Celebration Cakes',
            count: customRows.length,
            total: customRows.reduce((s, r) => s + r.effectiveTotal, 0),
            collected: customRows.reduce((s, r) => s + r.collected, 0),
            barClass: 'bg-[#4D0E13]'
          },
          {
            key: 'baked_goods',
            label: 'Baked Goods & Small Chops',
            count: bakedRows.length,
            total: bakedRows.reduce((s, r) => s + r.effectiveTotal, 0),
            collected: bakedRows.reduce((s, r) => s + r.collected, 0),
            barClass: 'bg-[#C8A49F]'
          },
          {
            key: 'joint',
            label: 'Joint Pre-Order + Custom Cake',
            count: jointRows.length,
            total: jointRows.reduce((s, r) => s + r.effectiveTotal, 0),
            collected: jointRows.reduce((s, r) => s + r.collected, 0),
            barClass: 'bg-[#34080C]'
          }
        ];

        // Fee & Revenue Component Breakdown
        const totalItemsBase = ledgerRows.reduce((s, r) => s + r.itemsAndCakesBase, 0);
        const totalDeliveryFees = ledgerRows.reduce((s, r) => s + r.deliveryFee, 0);
        const totalRushFees = ledgerRows.reduce((s, r) => s + r.rushFee, 0);

        // Payment Plan Breakdown
        const planSummary = [
          {
            id: 'full_100',
            label: '100% Full Payment',
            rows: ledgerRows.filter((r) => r.plan === 'full_100')
          },
          {
            id: 'split_50_50',
            label: '50% / 50% Split Deposit',
            rows: ledgerRows.filter((r) => r.plan === 'split_50_50')
          },
          {
            id: 'split_60_40',
            label: '60% / 40% Split Deposit',
            rows: ledgerRows.filter((r) => r.plan === 'split_60_40')
          }
        ];

        // Dynamic Monthly Grouping from actual orders (revenue + volume trends for Recharts)
        const monthMap = new Map<string, MonthlyAnalyticsPoint>();
        ledgerRows.forEach((r) => {
          const parsedDate = new Date(r.order.createdAt || r.order.scheduledDate || Date.now());
          const validDate = isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
          const monthKey = `${validDate.getFullYear()}-${String(validDate.getMonth() + 1).padStart(2, '0')}`;
          const label = validDate.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
          const existing = monthMap.get(monthKey) || {
            monthKey,
            label,
            cakesAndJoint: 0,
            baked: 0,
            totalRevenue: 0,
            orderVolume: 0,
            completedVolume: 0
          };
          if (r.category === 'baked_goods') {
            existing.baked += r.effectiveTotal;
          } else {
            existing.cakesAndJoint += r.effectiveTotal;
          }
          existing.totalRevenue += r.effectiveTotal;
          existing.orderVolume += 1;
          if (r.order.status === 'completed') {
            existing.completedVolume += 1;
          }
          monthMap.set(monthKey, existing);
        });
        const monthlySeries = Array.from(monthMap.values()).sort((a, b) => a.monthKey.localeCompare(b.monthKey));
        const totalCakesAndJoint = categorySummary[0].total + categorySummary[2].total;
        const cakesSharePct = totalPricedValue > 0 ? Math.round((totalCakesAndJoint / totalPricedValue) * 100) : 0;
        const bakedSharePct = totalPricedValue > 0 ? Math.max(0, 100 - cakesSharePct) : 0;

        return (
          <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-10 shadow-xs space-y-8">
            <div className="border-b border-[#D8C4AC] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] font-semibold">
                  Financial Intelligence · Live Ledger
                </span>
                <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D161A]">
                  Live Revenue, Cashflow &amp; Receivables Breakdown
                </h2>
                <p className="text-xs sm:text-sm text-[#735659] mt-1">
                  Real-time figures calculated strictly from {dateFilteredOrders.length} studio order(s)
                  {dateRangeStart || dateRangeEnd ? ' in the selected date range' : ''}, confirmed deposits, fees, and outstanding balances.
                </p>
              </div>
              <div className="text-xs font-mono text-[#4D0E13] bg-[#F6EFEA] border border-[#C8A49F] px-3.5 py-2 rounded-xl shrink-0">
                Collection Rate: <strong className="font-bold">{collectionPct}%</strong>
              </div>
            </div>

            {renderDateRangePickerBar()}

            {/* 4 Live Cashflow KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="p-5 rounded-2xl bg-[#F6EFEA] border border-[#C8A49F] space-y-1">
                <span className="text-[11px] uppercase tracking-wider text-[#4D0E13] font-semibold block">
                  Total Priced Order Value
                </span>
                <div className="text-2xl sm:text-3xl font-serif font-bold text-[#2D161A] tabular-nums">
                  ₦{totalPricedValue.toLocaleString()}
                </div>
                <p className="text-[11px] text-[#4D0E13] font-medium">
                  Across {dateFilteredOrders.length - unquotedOrders.length} priced order(s)
                  {unquotedOrders.length > 0 ? ` · ${unquotedOrders.length} awaiting quote` : ''}
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1">
                <span className="text-[11px] uppercase tracking-wider text-emerald-800 font-semibold block">
                  Confirmed Cash Collected
                </span>
                <div className="text-2xl sm:text-3xl font-serif font-bold text-emerald-950 tabular-nums">
                  ₦{totalCollected.toLocaleString()}
                </div>
                <p className="text-[11px] text-emerald-800 font-medium">
                  Verified deposits &amp; completed orders
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1">
                <span className="text-[11px] uppercase tracking-wider text-amber-900 font-semibold block">
                  Pending Receipt Verification
                </span>
                <div className="text-2xl sm:text-3xl font-serif font-bold text-amber-950 tabular-nums">
                  ₦{totalPendingProof.toLocaleString()}
                </div>
                <p className="text-[11px] text-amber-900 font-medium">
                  {pendingProofCount} uploaded screenshot(s) awaiting approval
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-[#EEE4DA] border border-[#D8C4AC] space-y-1">
                <span className="text-[11px] uppercase tracking-wider text-[#4D0E13] font-semibold block">
                  Outstanding Balance Due
                </span>
                <div className="text-2xl sm:text-3xl font-serif font-bold text-[#2D161A] tabular-nums">
                  ₦{totalOutstanding.toLocaleString()}
                </div>
                <p className="text-[11px] text-[#735659] font-medium">
                  Remaining split balances &amp; unpaid invoices
                </p>
              </div>
            </div>

            {/* Category Split + Fees & Payment Plan Mix */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Revenue by Category */}
              <div className="p-6 rounded-2xl border border-[#D8C4AC] bg-white space-y-4">
                <div className="flex items-center justify-between">
                  <strong className="text-sm font-serif text-[#2D161A]">Revenue by Order Category</strong>
                  <span className="text-[11px] font-mono text-[#735659]">Priced vs Collected</span>
                </div>
                <div className="space-y-4">
                  {categorySummary.map((cat) => {
                    const sharePct = totalPricedValue > 0 ? Math.round((cat.total / totalPricedValue) * 100) : 0;
                    return (
                      <div key={cat.key} className="space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#2D161A]">
                            {cat.label}{' '}
                            <span className="text-[11px] font-mono text-[#735659]">({cat.count})</span>
                          </span>
                          <span className="font-mono font-bold text-[#4D0E13] tabular-nums">
                            ₦{cat.total.toLocaleString()} ({sharePct}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-[#EEE4DA] border border-[#D8C4AC] overflow-hidden">
                          <div
                            style={{ width: `${sharePct}%` }}
                            className={`h-full rounded-full ${cat.barClass} transition-all`}
                          />
                        </div>
                        <div className="flex justify-between text-[11px] text-[#735659] font-mono tabular-nums">
                          <span>Collected: ₦{cat.collected.toLocaleString()}</span>
                          <span>Due: ₦{Math.max(0, cat.total - cat.collected).toLocaleString()}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Revenue Components & Payment Plan Mix */}
              <div className="p-6 rounded-2xl border border-[#D8C4AC] bg-white space-y-5">
                <div className="space-y-3">
                  <strong className="text-sm font-serif text-[#2D161A] block">
                    Revenue Components &amp; Fees Breakdown
                  </strong>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="p-3 rounded-xl bg-[#EEE4DA] border border-[#D8C4AC]">
                      <span className="text-[10px] uppercase font-mono text-[#735659] block">Cakes &amp; Treats</span>
                      <strong className="font-mono text-sm text-[#2D161A] tabular-nums">
                        ₦{totalItemsBase.toLocaleString()}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-[#EEE4DA] border border-[#D8C4AC]">
                      <span className="text-[10px] uppercase font-mono text-[#735659] block">Delivery Fees</span>
                      <strong className="font-mono text-sm text-[#2D161A] tabular-nums">
                        ₦{totalDeliveryFees.toLocaleString()}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F6EFEA] border border-[#C8A49F]">
                      <span className="text-[10px] uppercase font-mono text-[#4D0E13] block">24h Rush Fees</span>
                      <strong className="font-mono text-sm text-[#4D0E13] tabular-nums">
                        ₦{totalRushFees.toLocaleString()}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#D8C4AC] space-y-2.5">
                  <strong className="text-sm font-serif text-[#2D161A] block">Payment Plan Mix</strong>
                  <div className="space-y-2 text-xs">
                    {planSummary.map((p) => {
                      const planTotal = p.rows.reduce((s, r) => s + r.effectiveTotal, 0);
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#EEE4DA] border border-[#D8C4AC]"
                        >
                          <span className="font-medium text-[#2D161A]">
                            {p.label} <span className="text-[#735659] font-mono">({p.rows.length})</span>
                          </span>
                          <span className="font-mono font-bold text-[#4D0E13] tabular-nums">
                            ₦{planTotal.toLocaleString()}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Dynamic Order Status Distribution & Monthly Revenue/Volume Charts (Recharts) */}
            <AdminAnalyticsCharts
              monthlyData={monthlySeries}
              statusDistribution={orderStatusDistribution}
              totalOrders={dateFilteredOrders.length}
              cakesSharePct={cakesSharePct}
              bakedSharePct={bakedSharePct}
            />

            {/* Order-by-Order Financial Audit Ledger */}
            <div className="rounded-2xl border border-[#D8C4AC] overflow-hidden">
              <div className="px-6 py-4 bg-[#EEE4DA] border-b border-[#D8C4AC] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <strong className="text-sm font-serif text-[#2D161A]">Order-by-Order Financial Ledger</strong>
                  <span className="text-[11px] font-mono text-[#735659]">{ledgerRows.length} order(s) in range</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleExportOrdersCsv(dateFilteredOrders, 'mima-financial-ledger')}
                  disabled={dateFilteredOrders.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8C4AC] bg-white hover:bg-[#F6EFEA] disabled:opacity-50 px-3.5 py-1.5 text-xs font-bold text-[#4D0E13] transition"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Export Period CSV ({dateFilteredOrders.length})
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#D8C4AC] bg-white text-[11px] uppercase font-mono text-[#4D0E13]">
                      <th className="py-3 px-4">Order #</th>
                      <th className="py-3 px-4">Client</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Plan</th>
                      <th className="py-3 px-4 text-right">Order Total</th>
                      <th className="py-3 px-4 text-right">Collected</th>
                      <th className="py-3 px-4 text-right">Balance Due</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D8C4AC]">
                    {ledgerRows.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-10 px-4 text-center text-xs text-[#735659]">
                          0 studio orders recorded yet. Financial totals start at ₦0 until your first client order arrives.
                        </td>
                      </tr>
                    ) : (
                      ledgerRows.map((row) => {
                        const catLabel =
                          row.category === 'joint'
                            ? 'Joint Order'
                            : row.category === 'custom_cake'
                            ? 'Custom Cake'
                            : 'Baked Goods';
                        const planLabel =
                          row.plan === 'split_50_50'
                            ? '50/50 Split'
                            : row.plan === 'split_60_40'
                            ? '60/40 Split'
                            : '100% Full';
                        return (
                          <tr key={row.order.id} className="hover:bg-[#F6EFEA]/40">
                            <td className="py-3 px-4 font-mono font-bold text-[#4D0E13]">
                              {row.order.orderNumber}
                            </td>
                            <td className="py-3 px-4 font-medium text-[#2D161A]">
                              {row.order.customerName}
                            </td>
                            <td className="py-3 px-4 text-[#52393B]">{catLabel}</td>
                            <td className="py-3 px-4 font-mono text-[11px] text-[#735659]">{planLabel}</td>
                            <td className="py-3 px-4 text-right font-mono font-semibold text-[#2D161A] tabular-nums">
                              {row.effectiveTotal > 0 ? `₦${row.effectiveTotal.toLocaleString()}` : 'Awaiting Quote'}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                              ₦{row.collected.toLocaleString()}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-semibold text-[#4D0E13] tabular-nums">
                              ₦{row.balanceDue.toLocaleString()}
                            </td>
                            <td className="py-3 px-4">
                              <motion.span
                                key={`ledger-${row.order.id}-${row.order.status}`}
                                initial={{ scale: 0.92, opacity: 0.65 }}
                                animate={{ scale: 1, opacity: 1 }}
                                transition={{ duration: 0.28, ease: 'easeOut' }}
                                className={`inline-block rounded-lg px-2 py-0.5 text-[10px] font-mono uppercase border transition-all duration-300 ${getOrderStatusBadgeClass(
                                  row.order.status
                                )}`}
                              >
                                {row.order.status.replace(/_/g, ' ')}
                              </motion.span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedOrderId(row.order.id);
                                  setActiveTab('orders');
                                }}
                                className="text-[11px] font-bold text-[#4D0E13] hover:underline"
                              >
                                Inspect
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}

      {/* TAB 6: STUDIO SETTINGS (NO EXAMPLE PLACEHOLDERS) */}
      {activeTab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-10 shadow-xs space-y-6 text-xs"
        >
          <div className="border-b border-[#D8C4AC] pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] font-semibold">
                Brand &amp; Payment Configuration
              </span>
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D161A]">
                Bakery Studio Settings
              </h2>
              <p className="text-xs sm:text-sm text-[#735659] mt-1">
                Customize your bakery identity, official settlement bank account, WhatsApp contact, and social handles. Changes update live across storefront headers, checkout, receipts, and PDF invoices.
              </p>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-6 py-3 text-xs font-bold transition shadow-xs shrink-0"
            >
              <Save className="w-4 h-4 text-[#C8A49F]" />
              Save Studio Settings
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Bakery Identity */}
            <div className="p-5 rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/50 space-y-4">
              <h3 className="font-serif text-lg font-bold text-[#2D161A]">
                Bakery Identity
              </h3>
              <div>
                <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                  Bakery Name
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.bakeryName}
                  onChange={(e) => setSettingsForm({ ...settingsForm, bakeryName: e.target.value })}
                  placeholder="Enter bakery name"
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
              </div>
              <div>
                <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                  Tagline
                </label>
                <input
                  type="text"
                  value={settingsForm.tagline}
                  onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
                  placeholder="Enter bakery tagline"
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
              </div>
              <div>
                <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                  Location / City
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.location}
                  onChange={(e) => setSettingsForm({ ...settingsForm, location: e.target.value })}
                  placeholder="e.g. Lagos, Nigeria or Abuja, FCT"
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
              </div>
              <div>
                <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                  Delivery Areas / Neighborhoods (Optional)
                </label>
                <input
                  type="text"
                  value={settingsForm.deliveryAreas || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, deliveryAreas: e.target.value })}
                  placeholder="Leave blank or list neighborhoods (e.g. Lekki, VI, Ikoyi)"
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
                <p className="text-[10px] text-[#735659] mt-1">
                  Shown under your city in the website footer. Leave blank to hide extra area names.
                </p>
              </div>
            </div>

            {/* Official Bank Account Details */}
            <div className="p-5 rounded-2xl border border-[#C8A49F] bg-[#F6EFEA]/60 space-y-4">
              <h3 className="font-serif text-lg font-bold text-[#2D161A]">
                Settlement Bank Account Details
              </h3>
              <div>
                <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                  Bank Name
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.bankName}
                  onChange={(e) => setSettingsForm({ ...settingsForm, bankName: e.target.value })}
                  placeholder="Enter bank name"
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
              </div>
              <div>
                <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                  Account Number
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.accountNumber}
                  onChange={(e) => setSettingsForm({ ...settingsForm, accountNumber: e.target.value })}
                  placeholder="Enter bank account number"
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 font-mono font-bold text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
              </div>
              <div>
                <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                  Account Name
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.accountName}
                  onChange={(e) => setSettingsForm({ ...settingsForm, accountName: e.target.value })}
                  placeholder="Enter registered account name"
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
              </div>
            </div>

            {/* Direct Contact & WhatsApp */}
            <div className="p-5 rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/50 space-y-4">
              <h3 className="font-serif text-lg font-bold text-[#2D161A]">
                WhatsApp &amp; Direct Contact
              </h3>
              <div>
                <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                  WhatsApp Number
                </label>
                <input
                  type="tel"
                  required
                  value={settingsForm.whatsappNumber}
                  onChange={(e) => setSettingsForm({ ...settingsForm, whatsappNumber: e.target.value })}
                  placeholder="Enter WhatsApp business number"
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 font-mono text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
              </div>
              <div>
                <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                  Studio Email Address
                </label>
                <input
                  type="email"
                  value={settingsForm.email}
                  onChange={(e) => setSettingsForm({ ...settingsForm, email: e.target.value })}
                  placeholder="Enter studio contact email"
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
              </div>
            </div>

            {/* Social Media Accounts */}
            <div className="p-5 rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/50 space-y-4">
              <h3 className="font-serif text-lg font-bold text-[#2D161A]">
                Social Media Accounts
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                    Instagram Handle
                  </label>
                  <input
                    type="text"
                    value={settingsForm.instagram}
                    onChange={(e) => setSettingsForm({ ...settingsForm, instagram: e.target.value })}
                    placeholder="Enter Instagram handle"
                    className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                    TikTok Handle
                  </label>
                  <input
                    type="text"
                    value={settingsForm.tiktok}
                    onChange={(e) => setSettingsForm({ ...settingsForm, tiktok: e.target.value })}
                    placeholder="Enter TikTok handle"
                    className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                    Facebook Page
                  </label>
                  <input
                    type="text"
                    value={settingsForm.facebook}
                    onChange={(e) => setSettingsForm({ ...settingsForm, facebook: e.target.value })}
                    placeholder="Enter Facebook page name"
                    className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                    X / Twitter Handle
                  </label>
                  <input
                    type="text"
                    value={settingsForm.twitter}
                    onChange={(e) => setSettingsForm({ ...settingsForm, twitter: e.target.value })}
                    placeholder="Enter X / Twitter handle"
                    className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-7 py-3 text-xs font-bold transition shadow-xs"
            >
              <Save className="w-4 h-4 text-[#C8A49F]" />
              Save Studio Settings
            </button>
          </div>
        </form>
      )}

      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          {/* Dedicated Masked SMTP Password + Live Health Indicator */}
          <form
            onSubmit={handleApplySmtpPassword}
            className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-8 shadow-xs space-y-5"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#D8C4AC] pb-4">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] font-semibold">
                  Automatic Order Email Notifications
                </span>
                <h3 className="text-xl font-serif font-bold text-[#2D161A] flex items-center gap-2 mt-0.5">
                  <Mail className="w-5 h-5 text-[#4D0E13]" />
                  Email Notification Secret
                </h3>
                <p className="text-xs text-[#735659] mt-1">
                  Enter your 16-character Google App Password below to activate instant order notification emails.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void checkSmtpHealth()}
                className="inline-flex items-center gap-1 rounded-xl border border-[#D8C4AC] bg-[#EEE4DA] hover:bg-[#F6EFEA] px-3 py-1.5 text-[11px] font-bold text-[#4D0E13] shrink-0 transition"
                title="Re-check SMTP email health"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${smtpHealth.status === 'checking' ? 'animate-spin' : ''}`}
                />
                Test Health
              </button>
            </div>

            {/* Live Health Check Indicator */}
            <div
              className={`rounded-2xl border p-4 flex items-start gap-3 ${
                smtpHealth.status === 'ready'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : smtpHealth.status === 'checking'
                  ? 'bg-amber-50 border-amber-200 text-amber-950'
                  : 'bg-red-50 border-red-200 text-red-950'
              }`}
            >
              {smtpHealth.status === 'ready' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : smtpHealth.status === 'checking' ? (
                <RefreshCw className="w-5 h-5 text-amber-600 shrink-0 mt-0.5 animate-spin" />
              ) : (
                <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              )}
              <div className="space-y-0.5">
                <strong className="block text-xs">
                  {smtpHealth.status === 'ready'
                    ? 'SMTP Configuration Valid & Ready'
                    : smtpHealth.status === 'checking'
                    ? 'Verifying SMTP Configuration…'
                    : 'SMTP Configuration Needs Attention'}
                </strong>
                <p className="text-[11px] leading-relaxed">{smtpHealth.message}</p>
              </div>
            </div>

            {/* Single Masked SMTP Password Field (uses CSS masking on text input to prevent iOS Safari Password Autofill) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="smtp-pass-input"
                  className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13]"
                >
                  SMTP App Password (16-Char Google App Code)
                </label>
                <span className="text-[11px] font-mono text-[#735659] tabular-nums">
                  {smtpPasswordInput.replace(/\s+/g, '').length} / 16 chars
                </span>
              </div>
              <div className="relative">
                <input
                  id="smtp-pass-input"
                  name="mima_smtp_app_token"
                  type="text"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-form-type="other"
                  value={smtpPasswordInput}
                  onChange={(e) => setSmtpPasswordInput(e.target.value)}
                  placeholder="Paste 16-letter Google App Password"
                  className={`w-full rounded-xl border border-[#D8C4AC] bg-[#EEE4DA]/60 pl-3.5 ${
                    smtpPasswordInput ? 'pr-24' : 'pr-11'
                  } py-3 font-mono text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none ${
                    !showSmtpPassword ? 'masked-secret-input' : ''
                  }`}
                />
                <div className="absolute right-3 top-2.5 flex items-center gap-2">
                  {smtpPasswordInput && (
                    <button
                      type="button"
                      onClick={() => setSmtpPasswordInput('')}
                      className="text-[11px] font-bold text-[#4D0E13] hover:underline"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowSmtpPassword((prev) => !prev)}
                    className="p-0.5 text-[#735659] hover:text-[#4D0E13] transition"
                    aria-label={showSmtpPassword ? 'Hide SMTP password' : 'Show SMTP password'}
                    title={showSmtpPassword ? 'Hide password' : 'Show password'}
                  >
                    {showSmtpPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isApplyingSmtp}
              className="w-full rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] disabled:opacity-60 text-white py-3 text-xs font-bold transition shadow-xs flex items-center justify-center gap-2"
            >
              <KeyRound className="w-4 h-4 text-[#C8A49F]" />
              {isApplyingSmtp ? 'Verifying & Applying…' : 'Verify & Apply SMTP Password'}
            </button>

            <div className="rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/45 p-3.5 text-[11px] text-[#593E41] space-y-1.5">
              <p className="font-bold text-[#2D161A] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                Automatic Owner Studio Vault Sync Active
              </p>
              <p className="leading-relaxed">
                When you verify and apply your 16-letter Google App Password above, it is saved securely to your private owner-only Firebase Studio vault and automatically re-syncs whenever the app republishes or restarts — no Google Cloud Console edits required.
              </p>
            </div>
          </form>

          {/* Owner Dashboard Password Linker (after Google unlock / Firebase Email toggle) */}
          <form
            onSubmit={handleLinkOwnerLoginPassword}
            className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-8 shadow-xs space-y-5"
          >
            <div className="border-b border-[#D8C4AC] pb-4">
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] font-semibold">
                Owner Dashboard Access
              </span>
              <h3 className="text-xl font-serif font-bold text-[#2D161A] flex items-center gap-2 mt-0.5">
                <ShieldCheck className="w-5 h-5 text-[#4D0E13]" />
                Set or Update Owner Password
              </h3>
              <p className="text-xs text-[#735659] mt-1">
                If you unlocked with Google Sign-In and want to sign in with your own password too, set it here (after enabling Email/Password in Firebase Console).
              </p>
            </div>

            {ownerLoginPassFeedback && (
              <div
                className={`rounded-2xl border p-3.5 text-[11px] space-y-2 ${
                  ownerLoginPassFeedback.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
                }`}
              >
                <div className="flex items-start gap-2">
                  {ownerLoginPassFeedback.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <span>{ownerLoginPassFeedback.text}</span>
                </div>
                {!ownerLoginPassFeedback.ok &&
                  ownerLoginPassFeedback.text.includes('Firebase Console') && (
                    <a
                      href="https://console.firebase.google.com/project/hardy-garage-1lvvl/authentication/providers"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-[#4D0E13] underline pl-6"
                    >
                      Open Firebase Sign-in Providers <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="owner-login-pass-input"
                className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block"
              >
                New Dashboard Password (Min 6 Characters)
              </label>
              <div className="relative">
                <input
                  id="owner-login-pass-input"
                  type={showOwnerLoginPass ? 'text' : 'password'}
                  minLength={6}
                  autoComplete="new-password"
                  value={ownerLoginPassInput}
                  onChange={(e) => setOwnerLoginPassInput(e.target.value)}
                  placeholder="Enter dashboard password"
                  className="w-full rounded-xl border border-[#D8C4AC] bg-[#EEE4DA]/60 pl-3.5 pr-11 py-3 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowOwnerLoginPass((prev) => !prev)}
                  className="absolute right-3 top-2.5 p-0.5 text-[#735659] hover:text-[#4D0E13] transition"
                  aria-label={showOwnerLoginPass ? 'Hide dashboard password' : 'Show dashboard password'}
                >
                  {showOwnerLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingOwnerLoginPass}
              className="w-full rounded-xl border border-[#C8A49F] bg-[#F6EFEA] hover:bg-[#C8A49F]/30 disabled:opacity-60 text-[#4D0E13] py-3 text-xs font-bold transition flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4 text-[#4D0E13]" />
              {savingOwnerLoginPass ? 'Saving Password…' : 'Save Owner Login Password'}
            </button>
          </form>

          {/* Editable Daily Booking Capacity Limits */}
          <form
            onSubmit={handleSaveLimits}
            className="lg:col-span-2 rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-8 shadow-xs space-y-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D8C4AC] pb-4">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] font-semibold">
                  Production &amp; Fulfilment Capacity Control
                </span>
                <h3 className="text-xl font-serif font-bold text-[#2D161A] flex items-center gap-2 mt-0.5">
                  <SlidersHorizontal className="w-5 h-5 text-[#4D0E13]" />
                  Editable Booking Capacity Limits
                </h3>
                <p className="text-xs text-[#735659] mt-1">
                  Adjust daily caps below at any time. Customers never see numeric slot counts — once a limit is reached, bookings automatically close for the day.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLimitsDraft(DEFAULT_BOOKING_LIMITS)}
                className="rounded-xl border border-[#D8C4AC] bg-[#EEE4DA] hover:bg-[#F6EFEA] px-3 py-1.5 text-[11px] font-bold text-[#4D0E13] transition"
              >
                Reset to Defaults (30 / 25 / 5 / 5)
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/50 p-4 space-y-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#4D0E13] font-bold block">
                  Baked Goods · Mon–Wed
                </span>
                <label className="font-serif font-bold text-sm text-[#2D161A] block">
                  Daily Pre-Order Intake Cap
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={limitsDraft.bakedPreOrderDailyLimit}
                  onChange={(e) =>
                    setLimitsDraft((prev) => ({
                      ...prev,
                      bakedPreOrderDailyLimit: Math.max(1, parseInt(e.target.value, 10) || 1)
                    }))
                  }
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 font-mono font-bold text-sm text-[#4D0E13]"
                />
                <p className="text-[11px] text-[#735659]">Default: 30 orders/day (Mon–Wed)</p>
              </div>

              <div className="rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/50 p-4 space-y-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#4D0E13] font-bold block">
                  Baked Goods · Thu–Sat
                </span>
                <label className="font-serif font-bold text-sm text-[#2D161A] block">
                  Daily Delivery / Pickup Cap
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={limitsDraft.bakedDeliveryDailyLimit}
                  onChange={(e) =>
                    setLimitsDraft((prev) => ({
                      ...prev,
                      bakedDeliveryDailyLimit: Math.max(1, parseInt(e.target.value, 10) || 1)
                    }))
                  }
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 font-mono font-bold text-sm text-[#4D0E13]"
                />
                <p className="text-[11px] text-[#735659]">Default: 25 slots/day (Thu–Sat)</p>
              </div>

              <div className="rounded-2xl border border-[#C8A49F] bg-[#F6EFEA]/65 p-4 space-y-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#4D0E13] font-bold block">
                  Custom Cakes · 48h+
                </span>
                <label className="font-serif font-bold text-sm text-[#2D161A] block">
                  Standard 48h+ Daily Slots
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={limitsDraft.customCake48hDailyLimit}
                  onChange={(e) =>
                    setLimitsDraft((prev) => ({
                      ...prev,
                      customCake48hDailyLimit: Math.max(0, parseInt(e.target.value, 10) || 0)
                    }))
                  }
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 font-mono font-bold text-sm text-[#4D0E13]"
                />
                <p className="text-[11px] text-[#735659]">Default: 5 cakes/day</p>
              </div>

              <div className="rounded-2xl border border-[#C8A49F] bg-[#F6EFEA]/65 p-4 space-y-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#4D0E13] font-bold block">
                  Custom Cakes · 24h
                </span>
                <label className="font-serif font-bold text-sm text-[#2D161A] block">
                  Express 24h Daily Slots
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={limitsDraft.customCake24hDailyLimit}
                  onChange={(e) =>
                    setLimitsDraft((prev) => ({
                      ...prev,
                      customCake24hDailyLimit: Math.max(0, parseInt(e.target.value, 10) || 0)
                    }))
                  }
                  className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 font-mono font-bold text-sm text-[#4D0E13]"
                />
                <p className="text-[11px] text-[#735659]">
                  Default: 5 cakes/day · Total: {limitsDraft.customCake48hDailyLimit + limitsDraft.customCake24hDailyLimit}/day
                </p>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-6 py-2.5 text-xs font-bold transition shadow-xs"
              >
                <Save className="w-4 h-4 text-[#C8A49F]" />
                Save Booking Capacity Limits
              </button>
            </div>
          </form>

          {/* Customizable SMTP Email Notification Templates */}
          {(() => {
            const activeTpl =
              templatesDraft[activeEmailTemplateStatus] ||
              DEFAULT_EMAIL_TEMPLATES[activeEmailTemplateStatus];
            const sampleOrd = selectedOrder || orders[0];
            const previewMap: Record<string, string> = {
              '{{customerName}}': sampleOrd?.customerName || 'Customer Name',
              '{{orderNumber}}': sampleOrd?.orderNumber || 'ORD-1001',
              '{{statusLabel}}': activeTpl.label,
              '{{scheduledDate}}': sampleOrd?.scheduledDate || '2026-12-01',
              '{{deliveryTime}}': sampleOrd?.customTime || 'Midday Window (12:30 PM – 3:00 PM)',
              '{{fulfillmentMethod}}':
                sampleOrd?.fulfillmentMethod === 'pickup' ? 'Studio Pickup' : 'Delivery Dispatch',
              '{{total}}': `₦${(sampleOrd?.total ?? 28500).toLocaleString()}`,
              '{{pickupCode}}': sampleOrd?.pickupCode || 'PICKUP-1001',
              '{{dispatchRiderPhone}}': sampleOrd?.dispatchRiderPhone || '0800 000 0000',
              '{{bakeryName}}': bakerySettings.bakeryName,
              '{{location}}': bakerySettings.location,
              '{{whatsappNumber}}': bakerySettings.whatsappNumber
            };
            const applyPreview = (raw: string) =>
              Object.entries(previewMap).reduce(
                (acc, [token, val]) => acc.split(token).join(val),
                raw
              );

            return (
              <form
                onSubmit={handleSaveEmailTemplates}
                className="lg:col-span-2 rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-8 shadow-xs space-y-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D8C4AC] pb-4">
                  <div>
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] font-semibold">
                      SMTP Client Communications
                    </span>
                    <h3 className="text-xl font-serif font-bold text-[#2D161A] flex items-center gap-2 mt-0.5">
                      <Mail className="w-5 h-5 text-[#4D0E13]" />
                      Customizable Order Status Email Templates
                    </h3>
                    <p className="text-xs text-[#735659] mt-1">
                      Customize the automated SMTP subject &amp; message sent to customers when each order status changes, or toggle off notifications for specific steps.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setTemplatesDraft((prev) => ({
                          ...prev,
                          [activeEmailTemplateStatus]: DEFAULT_EMAIL_TEMPLATES[activeEmailTemplateStatus]
                        }))
                      }
                      className="rounded-xl border border-[#D8C4AC] bg-[#EEE4DA] hover:bg-[#F6EFEA] px-3 py-1.5 text-[11px] font-bold text-[#4D0E13] transition"
                    >
                      Reset This Status
                    </button>
                    <button
                      type="button"
                      onClick={() => setTemplatesDraft(DEFAULT_EMAIL_TEMPLATES)}
                      className="rounded-xl border border-[#D8C4AC] bg-white hover:bg-[#F6EFEA] px-3 py-1.5 text-[11px] font-semibold text-[#52393B] transition"
                    >
                      Reset All Defaults
                    </button>
                  </div>
                </div>

                {/* Status selector */}
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(DEFAULT_EMAIL_TEMPLATES) as EmailTemplateKey[]).map((statusKey) => {
                    const tpl = templatesDraft[statusKey] || DEFAULT_EMAIL_TEMPLATES[statusKey];
                    const isSelected = activeEmailTemplateStatus === statusKey;
                    return (
                      <button
                        key={statusKey}
                        type="button"
                        onClick={() => setActiveEmailTemplateStatus(statusKey)}
                        className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold transition flex items-center gap-1.5 ${
                          isSelected
                            ? 'bg-[#4D0E13] text-white border-[#4D0E13]'
                            : 'bg-[#EEE4DA]/60 text-[#2D161A] border-[#D8C4AC] hover:bg-[#F6EFEA]'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            tpl.enabled ? 'bg-emerald-500' : 'bg-gray-400'
                          }`}
                        />
                        {tpl.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Editor Pane */}
                  <div className="space-y-4">
                    <label className="flex items-center gap-2.5 cursor-pointer rounded-xl border border-[#D8C4AC] bg-[#F6EFEA]/70 px-3.5 py-2.5">
                      <input
                        type="checkbox"
                        checked={activeTpl.enabled}
                        onChange={(e) =>
                          setTemplatesDraft((prev) => ({
                            ...prev,
                            [activeEmailTemplateStatus]: {
                              ...activeTpl,
                              enabled: e.target.checked
                            }
                          }))
                        }
                        className="accent-[#4D0E13] w-4 h-4"
                      />
                      <span className="font-bold text-xs text-[#2D161A]">
                        Send automatic SMTP email when status becomes &ldquo;{activeTpl.label}&rdquo;
                      </span>
                    </label>

                    <div>
                      <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                        Email Subject Line
                      </label>
                      <input
                        ref={emailSubjectInputRef}
                        type="text"
                        value={activeTpl.subject}
                        onFocus={() => setFocusedEmailField('subject')}
                        onChange={(e) =>
                          setTemplatesDraft((prev) => ({
                            ...prev,
                            [activeEmailTemplateStatus]: {
                              ...activeTpl,
                              subject: e.target.value
                            }
                          }))
                        }
                        className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="font-bold uppercase tracking-wider text-[11px] text-[#4D0E13] block mb-1">
                        Email Body Copy
                      </label>
                      <textarea
                        ref={emailBodyTextareaRef}
                        rows={8}
                        value={activeTpl.body}
                        onFocus={() => setFocusedEmailField('body')}
                        onChange={(e) =>
                          setTemplatesDraft((prev) => ({
                            ...prev,
                            [activeEmailTemplateStatus]: {
                              ...activeTpl,
                              body: e.target.value
                            }
                          }))
                        }
                        className="w-full rounded-xl border border-[#D8C4AC] bg-white p-3 text-xs leading-relaxed text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#735659] block">
                        Click a variable token to insert into {focusedEmailField}:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {EMAIL_TEMPLATE_VARIABLES.map((v) => (
                          <button
                            key={v.token}
                            type="button"
                            onClick={() => handleInsertEmailToken(v.token)}
                            title={v.description}
                            className="rounded-lg border border-[#D8C4AC] bg-[#EEE4DA] hover:bg-[#4D0E13] hover:text-white text-[#4D0E13] px-2 py-1 font-mono text-[10px] font-bold transition"
                          >
                            {v.token}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Live Email Preview Pane */}
                  <div className="rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/55 p-5 space-y-3">
                    <div className="flex items-center justify-between border-b border-[#D8C4AC] pb-2.5">
                      <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-[#4D0E13]">
                        Live SMTP Preview {sampleOrd ? `· ${sampleOrd.orderNumber}` : '· Sample Order'}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                          activeTpl.enabled
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'bg-gray-200 text-gray-700'
                        }`}
                      >
                        {activeTpl.enabled ? 'Auto-Send Enabled' : 'Muted'}
                      </span>
                    </div>

                    <div className="rounded-xl bg-white border border-[#D8C4AC] overflow-hidden shadow-xs">
                      <div className="bg-[#34080C] text-white px-4 py-3">
                        <p className="font-serif font-bold text-sm">{bakerySettings.bakeryName}</p>
                        <p className="text-[10px] text-[#C8A49F]">{bakerySettings.tagline}</p>
                      </div>
                      <div className="p-4 space-y-3">
                        <p className="text-xs font-bold text-[#4D0E13] border-b border-[#EEE4DA] pb-2">
                          Subject: {applyPreview(activeTpl.subject)}
                        </p>
                        <div className="text-xs text-[#2D161A] whitespace-pre-line leading-relaxed">
                          {applyPreview(activeTpl.body)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white px-6 py-2.5 text-xs font-bold transition shadow-xs"
                  >
                    <Save className="w-4 h-4 text-[#C8A49F]" />
                    Save Email Templates
                  </button>
                </div>
              </form>
            );
          })()}
        </div>
      )}

      {/* TAB: LOYALTY CIRCLE & VIP CLIENT REWARDS */}
      {activeTab === 'loyalty' && (
        <div className="space-y-6">
          <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-8 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EEE4DA] pb-4">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] font-semibold">
                  Owner-Triggered Client Rewards
                </span>
                <h2 className="text-2xl font-serif font-bold text-[#2D161A] flex items-center gap-2 mt-0.5">
                  <Award className="w-6 h-6 text-[#4D0E13]" />
                  Atelier Loyalty Circle
                </h2>
                <p className="text-xs text-[#735659] mt-1 max-w-2xl">
                  The loyalty progress bar stays hidden on customer profiles until you trigger it here in due time after a client has proven loyal. Award points as they return or customize their milestone reward anytime.
                </p>
              </div>

              <div className="relative sm:w-72">
                <Search className="w-4 h-4 text-[#4D0E13] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={loyaltySearchQuery}
                  onChange={(e) => setLoyaltySearchQuery(e.target.value)}
                  placeholder="Search client name or phone..."
                  className="w-full rounded-xl border border-[#D8C4AC] bg-[#EEE4DA]/40 pl-9 pr-3 py-2 text-xs text-[#2D161A] focus:border-[#4D0E13] focus:outline-none"
                />
              </div>
            </div>

            {(() => {
              const clientMap = new Map<
                string,
                {
                  digits: string;
                  phone: string;
                  name: string;
                  totalOrders: number;
                  completedOrders: number;
                  totalSpend: number;
                  latestOrderDate: string;
                }
              >();

              orders.forEach((ord) => {
                const digits = (ord.customerPhone || '').replace(/[^\d]/g, '').slice(-10);
                if (digits.length < 7) return;
                const prev = clientMap.get(digits);
                const ordDate = ord.createdAt || ord.scheduledDate || '';
                if (!prev) {
                  clientMap.set(digits, {
                    digits,
                    phone: ord.customerPhone,
                    name: ord.customerName || 'Client',
                    totalOrders: 1,
                    completedOrders: ord.status === 'completed' ? 1 : 0,
                    totalSpend: Number(ord.total) || 0,
                    latestOrderDate: ordDate
                  });
                } else {
                  prev.totalOrders += 1;
                  if (ord.status === 'completed') prev.completedOrders += 1;
                  prev.totalSpend += Number(ord.total) || 0;
                  if (ordDate > prev.latestOrderDate) {
                    prev.latestOrderDate = ordDate;
                    if (ord.customerName) prev.name = ord.customerName;
                  }
                }
              });

              const q = loyaltySearchQuery.trim().toLowerCase();
              const customers = Array.from(clientMap.values())
                .filter(
                  (c) =>
                    !q ||
                    c.name.toLowerCase().includes(q) ||
                    c.phone.toLowerCase().includes(q)
                )
                .sort((a, b) => {
                  const aActive = getLoyaltyByPhone(a.phone)?.loyaltyEnabled ? 1 : 0;
                  const bActive = getLoyaltyByPhone(b.phone)?.loyaltyEnabled ? 1 : 0;
                  if (bActive !== aActive) return bActive - aActive;
                  if (b.completedOrders !== a.completedOrders) return b.completedOrders - a.completedOrders;
                  return b.totalOrders - a.totalOrders;
                });

              if (customers.length === 0) {
                return (
                  <div className="rounded-2xl bg-[#EEE4DA]/45 border border-[#D8C4AC] p-8 text-center text-xs text-[#735659]">
                    No client order history matched your search yet. Once customers place orders, you can unlock Loyalty Points Tracking for returning clients here.
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {customers.map((cust) => {
                    const loyalty = getLoyaltyByPhone(cust.phone);
                    const isEnabled = Boolean(loyalty?.loyaltyEnabled);
                    const safeGoal = Math.max(50, loyalty?.goalPoints || 1000);
                    const pts = loyalty?.points || 0;
                    const pct = Math.min(100, Math.round((pts / safeGoal) * 100));
                    const isEditing = editingLoyaltyPhone === cust.digits;

                    return (
                      <div
                        key={cust.digits}
                        className={`rounded-2xl border p-5 space-y-3.5 transition ${
                          isEnabled
                            ? 'border-[#4D0E13]/40 bg-[#EEE4DA]/45 shadow-xs'
                            : 'border-[#D8C4AC] bg-white'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <strong className="font-serif text-lg font-bold text-[#2D161A]">
                                {cust.name}
                              </strong>
                              {isEnabled ? (
                                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300">
                                  Loyalty Active
                                </span>
                              ) : loyalty ? (
                                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                                  Paused
                                </span>
                              ) : (
                                <span className="text-[10px] font-mono text-[#735659]">
                                  Not unlocked yet
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] font-mono text-[#735659] mt-0.5">
                              {cust.phone} · {cust.totalOrders} order(s) ({cust.completedOrders} completed) · ₦{cust.totalSpend.toLocaleString()}
                            </p>
                          </div>

                          {!isEnabled ? (
                            <button
                              type="button"
                              onClick={() =>
                                void activateCustomerLoyalty(cust.phone, {
                                  initialPoints:
                                    loyalty?.points ?? Math.max(200, cust.completedOrders * 200)
                                })
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4D0E13] hover:bg-[#34080C] text-[#EEE4DA] px-3.5 py-2 text-[11px] font-bold transition shadow-xs shrink-0"
                            >
                              <Award className="w-3.5 h-3.5 text-[#C8A49F]" />
                              {loyalty ? 'Re-Activate' : 'Trigger Loyalty'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void toggleCustomerLoyalty(cust.phone, false)}
                              className="rounded-xl border border-[#D8C4AC] bg-white hover:bg-[#EEE4DA] text-[#52393B] px-3 py-1.5 text-[11px] font-semibold transition shrink-0"
                            >
                              Pause
                            </button>
                          )}
                        </div>

                        {loyalty && (
                          <div className="rounded-xl bg-white border border-[#D8C4AC]/80 p-3.5 space-y-2.5 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-[#4D0E13] flex items-center gap-1.5">
                                <Gift className="w-3.5 h-3.5" />
                                {loyalty.rewardTitle}
                              </span>
                              <span className="font-mono font-bold text-[#2D161A] tabular-nums">
                                {pts.toLocaleString()} / {safeGoal.toLocaleString()} pts ({pct}%)
                              </span>
                            </div>

                            <div className="h-2.5 w-full rounded-full bg-[#EEE4DA] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#4D0E13] to-[#C8A49F] transition-all duration-300"
                                style={{ width: `${pct}%` }}
                              />
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void adjustCustomerLoyaltyPoints(cust.phone, 100, 'add')}
                                  className="rounded-lg bg-[#4D0E13] hover:bg-[#34080C] text-white px-2.5 py-1 text-[11px] font-bold transition"
                                >
                                  +100 pts
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void adjustCustomerLoyaltyPoints(cust.phone, 250, 'add')}
                                  className="rounded-lg border border-[#4D0E13] bg-white hover:bg-[#EEE4DA] text-[#4D0E13] px-2.5 py-1 text-[11px] font-bold transition"
                                >
                                  +250 pts
                                </button>
                                {pts >= safeGoal && (
                                  <button
                                    type="button"
                                    onClick={() => void adjustCustomerLoyaltyPoints(cust.phone, 0, 'redeem')}
                                    className="rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-2.5 py-1 text-[11px] font-bold transition"
                                  >
                                    Mark Reward Redeemed
                                  </button>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  if (isEditing) {
                                    setEditingLoyaltyPhone(null);
                                  } else {
                                    setEditingLoyaltyPhone(cust.digits);
                                    setLoyaltyCustomPoints(loyalty.points);
                                    setLoyaltyGoalInput(loyalty.goalPoints);
                                    setLoyaltyRewardInput(loyalty.rewardTitle);
                                    setLoyaltyTierInput(loyalty.tierName);
                                    setLoyaltyNoteInput(loyalty.ownerNote || '');
                                  }
                                }}
                                className="text-[11px] font-semibold text-[#4D0E13] underline"
                              >
                                {isEditing ? 'Close Editor' : 'Customize Milestone'}
                              </button>
                            </div>

                            {isEditing && (
                              <div className="pt-3 mt-2 border-t border-[#EEE4DA] space-y-2.5 text-[11px]">
                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <label className="font-bold text-[#4D0E13] block mb-1">Current Points</label>
                                    <input
                                      type="number"
                                      min={0}
                                      value={loyaltyCustomPoints}
                                      onChange={(e) => setLoyaltyCustomPoints(parseInt(e.target.value, 10) || 0)}
                                      className="w-full rounded-lg border border-[#D8C4AC] px-2.5 py-1.5 font-mono"
                                    />
                                  </div>
                                  <div>
                                    <label className="font-bold text-[#4D0E13] block mb-1">Reward Goal (pts)</label>
                                    <input
                                      type="number"
                                      min={50}
                                      value={loyaltyGoalInput}
                                      onChange={(e) => setLoyaltyGoalInput(parseInt(e.target.value, 10) || 1000)}
                                      className="w-full rounded-lg border border-[#D8C4AC] px-2.5 py-1.5 font-mono"
                                    />
                                  </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <div>
                                    <label className="font-bold text-[#4D0E13] block mb-1">VIP Tier Title</label>
                                    <input
                                      type="text"
                                      value={loyaltyTierInput}
                                      onChange={(e) => setLoyaltyTierInput(e.target.value)}
                                      className="w-full rounded-lg border border-[#D8C4AC] px-2.5 py-1.5"
                                    />
                                  </div>
                                  <div>
                                    <label className="font-bold text-[#4D0E13] block mb-1">Next Reward Description</label>
                                    <input
                                      type="text"
                                      value={loyaltyRewardInput}
                                      onChange={(e) => setLoyaltyRewardInput(e.target.value)}
                                      className="w-full rounded-lg border border-[#D8C4AC] px-2.5 py-1.5"
                                    />
                                  </div>
                                </div>
                                <div>
                                  <label className="font-bold text-[#4D0E13] block mb-1">Personal Chef Note (Optional)</label>
                                  <input
                                    type="text"
                                    value={loyaltyNoteInput}
                                    onChange={(e) => setLoyaltyNoteInput(e.target.value)}
                                    placeholder="e.g. Thank you for celebrating every milestone with Mima!"
                                    className="w-full rounded-lg border border-[#D8C4AC] px-2.5 py-1.5"
                                  />
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    void adjustCustomerLoyaltyPoints(cust.phone, loyaltyCustomPoints, 'set', {
                                      goalPoints: loyaltyGoalInput,
                                      rewardTitle: loyaltyRewardInput,
                                      tierName: loyaltyTierInput,
                                      ownerNote: loyaltyNoteInput
                                    });
                                    setEditingLoyaltyPhone(null);
                                  }}
                                  className="rounded-lg bg-[#4D0E13] hover:bg-[#34080C] text-white px-4 py-1.5 font-bold transition"
                                >
                                  Save Loyalty Milestone
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* MERGE INTO JOINT ORDER MODAL */}
      {showMergeModal && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#D8C4AC] p-6 shadow-2xl text-[#2D161A] space-y-4">
            <div className="flex items-center justify-between border-b border-[#D8C4AC] pb-3">
              <div className="flex items-center gap-2">
                <GitMerge className="w-5 h-5 text-[#4D0E13]" />
                <h3 className="font-serif text-lg font-bold">Combine Two Orders Into One</h3>
              </div>
              <button onClick={() => setShowMergeModal(false)} className="text-[#735659] hover:text-black">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[#735659]">
              Combine <strong>{selectedOrder.orderNumber}</strong> ({selectedOrder.customerName}) with another order below into one single consolidated order &amp; invoice:
            </p>

            <select
              value={mergeTargetId}
              onChange={(e) => setMergeTargetId(e.target.value)}
              className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs font-medium text-[#2D161A]"
            >
              {candidateMergeOrders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.orderNumber} · {o.customerName} (₦{o.total.toLocaleString()})
                </option>
              ))}
            </select>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowMergeModal(false)}
                className="flex-1 rounded-xl border border-[#D8C4AC] py-2.5 text-xs font-semibold text-[#52393B]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmMerge}
                className="flex-1 rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white py-2.5 text-xs font-bold"
              >
                Merge Orders
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD NEW PRODUCT MODAL */}
      {showAddProductModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#D8C4AC] p-6 shadow-2xl text-[#2D161A] space-y-4">
            <div className="flex items-center justify-between border-b border-[#D8C4AC] pb-3">
              <h3 className="font-serif text-lg font-bold">Add Menu Treat</h3>
              <button onClick={() => setShowAddProductModal(false)} className="text-[#735659] hover:text-black">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateProduct} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-[#4D0E13] block mb-1">Treat Name *</label>
                <input
                  type="text"
                  required
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  placeholder="Enter product name"
                  className="w-full rounded-xl border border-[#D8C4AC] p-2.5"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-[#4D0E13] block mb-1">Category</label>
                  <input
                    type="text"
                    value={newProdCategory}
                    onChange={(e) => setNewProdCategory(e.target.value)}
                    className="w-full rounded-xl border border-[#D8C4AC] p-2.5"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#4D0E13] block mb-1">Base Price (₦)</label>
                  <input
                    type="number"
                    value={newProdPrice}
                    onChange={(e) => setNewProdPrice(parseInt(e.target.value, 10) || 0)}
                    className="w-full rounded-xl border border-[#D8C4AC] p-2.5 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold text-[#4D0E13] block mb-1">Flavors (Optional, comma-separated)</label>
                <input
                  type="text"
                  value={newProdFlavors}
                  onChange={(e) => setNewProdFlavors(e.target.value)}
                  placeholder="Flavors (comma-separated, optional)"
                  className="w-full rounded-xl border border-[#D8C4AC] p-2.5"
                />
              </div>
              <div>
                <label className="font-semibold text-[#4D0E13] block mb-1">Description</label>
                <textarea
                  rows={2}
                  value={newProdDesc}
                  onChange={(e) => setNewProdDesc(e.target.value)}
                  className="w-full rounded-xl border border-[#D8C4AC] p-2.5"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddProductModal(false)}
                  className="flex-1 rounded-xl border border-[#D8C4AC] py-2.5 font-semibold text-[#52393B]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white py-2.5 font-bold"
                >
                  Create Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DOCUMENT PREVIEW MODAL */}
      {docModalOrder && (
        <DocumentModal
          order={docModalOrder}
          specification={docModalOrder.specification}
          type={docModalOrder.invoiceGenerated ? 'invoice' : 'specification'}
          defaultInvoiceStage={docModalStage}
          onClose={() => {
            setDocModalOrder(null);
            setDocModalStage('auto');
          }}
        />
      )}

      {/* DEDICATED PRINTABLE RECEIPT MODAL */}
      {receiptModalOrder && (
        <PrintableReceipt
          order={receiptModalOrder}
          specification={receiptModalOrder.specification}
          defaultDocType={receiptModalOrder.invoiceGenerated ? 'invoice' : 'specification'}
          defaultInvoiceStage={receiptModalStage}
          onClose={() => {
            setReceiptModalOrder(null);
            setReceiptModalStage('auto');
          }}
        />
      )}

      {/* CLIENT INSPO PICTURE VIEW & SAVE LIGHTBOX */}
      {inspoModalState && (
        <InspoPhotoModal
          orderNumber={inspoModalState.orderNumber}
          photos={inspoModalState.photos}
          initialIndex={inspoModalState.initialIndex}
          onClose={() => setInspoModalState(null)}
          onSaved={(msg) => notify(msg, 'success')}
        />
      )}
    </div>
  );
};
