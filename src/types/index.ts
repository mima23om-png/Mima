export type CakeShape = 'circle' | 'square' | 'rectangle' | 'heart' | 'triangle' | 'oval' | 'custom';

export type DeliveryWindow =
  | 'morning'    // 9:00 AM – 11:30 AM (Morning Dispatch)
  | 'midday'     // 12:30 PM – 3:00 PM (Midday Dispatch)
  | 'afternoon'  // Legacy alias -> mapped to 12:30 PM – 3:00 PM
  | 'evening'    // 4:30 PM – 7:00 PM (Evening Dispatch)
  | 'custom';    // Specific exact time

export type FulfillmentMethod = 'delivery' | 'pickup';

export type OrderStatus =
  | 'pending'
  | 'negotiation'
  | 'client_agreed'
  | 'invoice_sent'
  | 'payment_proof_received'
  | 'payment_confirmed'
  | 'in_production'
  | 'completed'
  | 'cancelled';

export interface ReviewItem {
  id: string;
  orderNumber?: string;
  clientName: string;
  clientSocial?: string;
  clientSocialPlatform?: string;
  stars: number; // 1-5
  comment: string;
  flavorOrCake: string;
  date: string;
  isApprovedForHome: boolean;
  author?: string;
  rating?: number;
  quote?: string;
  title?: string;
  location?: string;
}

export interface SpecialtyDecoration {
  id: string;
  name: string;
  price: number;
  pricingMode?: 'fixed' | 'sized_box' | 'custom_quote';
  description: string;
  icon: string;
  activeInStudio: boolean;
  maxInches?: number; // e.g. 10 for clear acrylic box
}

export interface CakeFilling {
  id: string;
  name: string;
  price: number;
  description: string;
  available?: boolean;
  isBestPairing?: boolean;
  bestPairingFlavors?: string[];
}

export type CakeTierRole = 'bottom' | 'middle' | 'top';

export interface CakeTierConfig {
  tierNumber: number; // 1 = Bottom ... N = Top
  role: CakeTierRole;
  inches: number;
  rectWidth?: number;
  rectLength?: number;
  layers: number;
  flavors: string[];
  fillings: string[];
  extraHalfFilling?: string;
}

export interface CustomCakeConfig {
  cakeType: 'bento' | 'bento_combo' | 'layered' | 'tiered';
  tiersCount?: number;
  tiers?: CakeTierConfig[];
  bentoCupcakesCount?: number;
  bentoCupcakeFlavorCounts?: Record<string, number>;
  shape: CakeShape;
  inches: number;
  rectWidth?: number;
  rectLength?: number;
  layers: number;
  flavors: string[]; // up to 5 flavors (bento max 3, bento_combo max 2)
  fillings: string[]; // bento max 3, bento_combo max 1; layered/tiered: 1L=0, 2L=1, 3L=2, 4L=3, 5-6L=4
  extraHalfFilling?: string; // optional extra half filling at half price (50%) for 4-6 layer layered/tiered cakes
  frostingType: 'American Buttercream' | 'Whipped Cream';
  frostingColor: string; // primary color or emoji name
  selectedColors?: string[]; // multiple chosen colors e.g. ["Midnight Black ⚫️", "Crimson Red 🔴"]
  customColorsDescription?: string; // what the client writes e.g. "Emerald Green and Metallic Gold"
  colorPaletteDescription?: string;
  customShapeName?: string;
  isBakerFreestyle?: boolean;
  messageOnCake: string;
  inspoPhotoUrl?: string;
  inspoPhotoUrls?: string[];
  candleSelection?: CandleSelection;
  specialDeliveryNotes?: string;
  decorations: string[];
  estimatedPrice: number;
  clientSocialPlatform?: string;
  clientSocialHandle?: string;
}

export interface MenuItem {
  id: string;
  name: string;
  category: string;
  tagline?: string;
  description: string;
  available: boolean;
  availability: boolean; // Explicit availability boolean flag requested by user
  sizeAvailability?: Record<string, boolean>; // e.g. { 'Mini Size': true, 'Big Size': false }
  optionAvailability?: Record<string, boolean>; // e.g. { 'oreo': false, 'turkey_wings': true }
  stockOnHand?: number | null;
  lowStockAlert?: number;
  imageUrl?: string;
  basePrice?: number;
  sizeOptions?: string[];
  flavorOptions?: string[];
  flavorDescriptions?: Record<string, string>; // Editable taglines for each flavor variation
  optionDescriptions?: Record<string, string>; // Editable taglines for packs/portions/variants
  packOptions?: number[];
  shapeOptions?: string[];
  inchesOptions?: number[];
  priceMatrix?: Record<string, number>;
  fillingOptions?: string[];
  fillingPrices?: Record<string, number>;
}

export interface CartItemInvoiceMeta {
  baseDescription?: string;
  baseUnitAmount?: number;
  flavors?: { name: string; extraAmount?: number; isThirdFlavor?: boolean }[];
  thirdFlavorFee?: number;
  fillings?: { name: string; quantity: number; unitAmount: number; totalAmount: number }[];
  extras?: { name: string; quantity?: number; amount?: number; note?: string }[];
  frosting?: string;
  colorTheme?: string;
}

export interface CartItem {
  id: string;
  type: 'menu_item' | 'custom_cake';
  name: string;
  category: string;
  details: string;
  quantity: number;
  unitPrice: number;
  inspoImageUrl?: string;
  inspoImageUrls?: string[];
  customCakeConfig?: CustomCakeConfig;
  invoiceMeta?: CartItemInvoiceMeta;
}

export interface SpecificationLineItem {
  id: string;
  description: string;
  amount: number;
}

export interface OrderSpecification {
  id: string;
  orderId: string;
  createdAt: string;
  updatedAt: string;
  lineItems: SpecificationLineItem[];
  totalAmount: number;
  clientNotes?: string;
  agreedByClient: boolean;
  agreedAt?: string;
  selectedPaymentPlan?: 'full_100' | 'split_50_50' | 'split_60_40';
  proposedPrice?: number;
  proposedNote?: string;
}

export interface OrderMessage {
  id: string;
  sender: 'client' | 'baker';
  senderName: string;
  text: string;
  timestamp: string;
  isSystemNotice?: boolean;
}

export type PaymentPlanType = 'full_100' | 'split_60_40' | 'split_50_50';
export type InvoiceStage = 'full' | 'initial' | 'final';

export interface PaymentSchedule {
  planType: string;
  depositAmount?: number;
  balanceDue?: number;
  initialPercent?: number;
  finalPercent?: number;
  initialPaid?: boolean;
  initialPaidAt?: string;
  finalInvoiceIssued?: boolean;
  finalInvoiceIssuedAt?: string;
  finalPaid?: boolean;
  finalPaidAt?: string;
  activeInvoiceStage?: InvoiceStage;
}

export type TimeRequestStatus =
  | 'pending'
  | 'accepted'
  | 'proposed'
  | 'declined'
  | 'client_declined';

export interface TimeDecisionEntry {
  id: string;
  actor: 'client' | 'owner';
  action:
    | 'requested'
    | 'accepted_requested'
    | 'proposed_alternative'
    | 'declined_requested'
    | 'client_accepted_proposal'
    | 'client_declined_proposal';
  timeLabel: string;
  channel?: 'thread' | 'whatsapp' | 'social';
  note?: string;
  timestamp: string;
}

export interface Order {
  id: string;
  orderNumber: string; // e.g. MIMA-18329D or ORD-7537
  customerUid?: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerSocial?: string;
  customerSocialPlatform?: string;
  eventType: string;
  guestCount?: number;
  fulfillmentMethod: FulfillmentMethod;
  deliveryAddress?: string;
  scheduledDate: string;
  deliveryWindow: DeliveryWindow;
  customTime?: string;
  timeRequestStatus?: TimeRequestStatus;
  originalDeliveryWindow?: DeliveryWindow;
  originalCustomTime?: string;
  originalRequestedTimeLabel?: string;
  proposedTimeLabel?: string;
  proposedAt?: string;
  proposedChannel?: 'thread' | 'whatsapp' | 'social';
  confirmedTimeLabel?: string;
  timeDecisionAt?: string;
  timeDecisionHistory?: TimeDecisionEntry[];
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  rushFee?: number;
  total: number;
  status: OrderStatus;
  isPriorityRush?: boolean;
  isExpress24h?: boolean;
  expressDeadline?: string;
  dispatchRiderPhone?: string;
  dispatchChannelPreference?: 'thread' | 'whatsapp' | 'social';
  courierFeeNote?: string;
  pickupCode?: string; // Verification code for self-pickup or rider handover
  pickupCodeUsed?: boolean;
  pickupVerifiedAt?: string;
  jointWithOrderId?: string;
  extraCharges?: { id: string; name: string; amount: number }[];
  privateNotes?: string;
  specification?: OrderSpecification;
  specificationGenerated?: boolean;
  invoiceGenerated?: boolean;
  jointInvoiceGenerated?: boolean;
  messages: OrderMessage[];
  paymentProofUrl?: string;
  paymentConfirmedAt?: string;
  orderCategory?: 'custom_cake' | 'baked_goods' | 'joint';
  paymentSchedule?: PaymentSchedule;
  negotiationCounter?: { proposedPrice: number; note: string };
  reviewSubmitted?: boolean;
  reviewId?: string;
}

export interface BulkInquiry {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  social?: string;
  eventType: string;
  guestCount: number;
  eventDate: string;
  budgetRange: string;
  requestedItems: string;
  venueDetails: string;
  createdAt: string;
}

export interface ClientProfile {
  name: string;
  phone: string;
  email?: string;
  loggedInAt: string;
}

export interface PushReminderLog {
  id: string;
  orderId: string;
  orderNumber: string;
  message: string;
  sentAt: string;
  scheduledFor: string;
  browserPushDelivered: boolean;
}

export interface BakerySettings {
  bakeryName: string;
  tagline: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  whatsappNumber: string;
  instagram: string;
  tiktok: string;
  facebook: string;
  twitter: string;
  email: string;
  location: string;
  deliveryAreas?: string;
}

export interface StudioTaglines {
  signatureBadge: string;
  signatureTitle: string;
  signatureSubtitle: string;
  customCakeStudioTagline: string;
  customCakeStudioDescription: string;
  customCakeCategories: Record<
    'bento' | 'bento_combo' | 'layered' | 'tiered',
    { label: string; tagline: string }
  >;
  customCakeFlavorTaglines: Record<string, string>;
}

export interface BlockedSlotRule {
  date: string; // YYYY-MM-DD
  blockCustomCake: boolean;
  blockBakedGoods: boolean;
  manualCustomSlotsBlocked48h?: number; // 0..5 manual slot blocks for 48h+ Standard
  manualCustomSlotsBlocked24h?: number; // 0..5 manual slot blocks for 24h Express
  blockedWindows?: DeliveryWindow[]; // 'morning' | 'midday' | 'evening'
  blockedCustomTimes?: string[]; // normalized 24h 'HH:MM' strings e.g. '10:00', '14:30'
  note?: string;
}

export interface LoyaltyProfile {
  phoneHash: string;
  loyaltyEnabled: boolean;
  points: number;
  lifetimePoints: number;
  goalPoints: number;
  rewardTitle: string;
  tierName: string;
  rewardsRedeemed: number;
  ownerNote?: string;
  activatedAt: string;
  updatedAt: string;
}

export interface BookingCapacityLimits {
  bakedPreOrderDailyLimit: number;
  bakedDeliveryDailyLimit: number;
  customCake48hDailyLimit: number;
  customCake24hDailyLimit: number;
}

export type EmailTemplateKey = OrderStatus;

export interface EmailTemplateConfig {
  status: EmailTemplateKey;
  label: string;
  enabled: boolean;
  subject: string;
  body: string;
}

export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export type CandleOptionId =
  | 'number'
  | 'straight_short'
  | 'straight_long'
  | 'spiral_short'
  | 'spiral_long'
  | 'heart'
  | 'star';

export type CandleColorId = 'black' | 'red' | 'silver' | 'gold' | 'white';

export interface CandleSettings {
  optionAvailability: Record<CandleOptionId, boolean>;
  colorAvailability: Record<CandleColorId, boolean>;
}

export interface CandleSelection {
  types: CandleOptionId[];
  numberText?: string;
  colors: CandleColorId[];
  customColor?: string;
}

export type CustomCakeCategoryId = 'bento' | 'bento_combo' | 'layered' | 'tiered';

export type CustomCakeShapeOptionId =
  | 'circle'
  | 'square'
  | 'rectangle'
  | 'heart'
  | 'oval'
  | 'custom';

export interface CustomCakeAvailabilitySettings {
  categories: Record<CustomCakeCategoryId, boolean>;
  shapes: Record<CustomCakeShapeOptionId, boolean>;
  flavors: Record<string, boolean>;
  flavorPrices?: Record<string, number>;
  frostingAvailability?: Record<string, boolean>;
  frostingPrices?: Record<string, number>;
  frostingDescriptions?: Record<string, string>;
}

