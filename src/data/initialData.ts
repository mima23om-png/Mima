import {
  MenuItem,
  SpecialtyDecoration,
  CakeFilling,
  Order,
  CustomCakeConfig,
  ReviewItem,
  BakerySettings,
  StudioTaglines,
  BookingCapacityLimits,
  EmailTemplateConfig,
  EmailTemplateKey,
  FaqItem,
  CandleOptionId,
  CandleColorId,
  CandleSettings,
  CustomCakeCategoryId,
  CustomCakeShapeOptionId,
  CustomCakeAvailabilitySettings
} from '../types';

export const CANDLE_OPTION_ITEMS: { id: CandleOptionId; label: string; group: string }[] = [
  { id: 'number', label: 'Number Candles', group: 'Numbers (0–9)' },
  { id: 'straight_short', label: 'Straight Candles — Short', group: 'Straight' },
  { id: 'straight_long', label: 'Straight Candles — Long', group: 'Straight' },
  { id: 'spiral_short', label: 'Spiral Candles — Short', group: 'Spiral' },
  { id: 'spiral_long', label: 'Spiral Candles — Long', group: 'Spiral' },
  { id: 'heart', label: 'Heart Candle', group: 'Shaped' },
  { id: 'star', label: 'Star Candle', group: 'Shaped' }
];

export const CANDLE_STAPLE_COLORS: { id: CandleColorId; label: string; hex: string }[] = [
  { id: 'black', label: 'Black', hex: '#1C1917' },
  { id: 'red', label: 'Red', hex: '#DC2626' },
  { id: 'silver', label: 'Silver', hex: '#CBD5E1' },
  { id: 'gold', label: 'Gold', hex: '#D97706' },
  { id: 'white', label: 'White', hex: '#FDFBF7' }
];

export const DEFAULT_CANDLE_SETTINGS: CandleSettings = {
  optionAvailability: {
    number: true,
    straight_short: true,
    straight_long: true,
    spiral_short: true,
    spiral_long: true,
    heart: true,
    star: true
  },
  colorAvailability: {
    black: true,
    red: true,
    silver: true,
    gold: true,
    white: true
  }
};

export const DEFAULT_BOOKING_LIMITS: BookingCapacityLimits = {
  bakedPreOrderDailyLimit: 30,
  bakedDeliveryDailyLimit: 25,
  customCake48hDailyLimit: 5,
  customCake24hDailyLimit: 5
};

export const EMAIL_TEMPLATE_VARIABLES: { token: string; description: string }[] = [
  { token: '{{customerName}}', description: 'Customer full name' },
  { token: '{{orderNumber}}', description: 'Order reference number (e.g. ORD-1234)' },
  { token: '{{statusLabel}}', description: 'Human-readable status label' },
  { token: '{{scheduledDate}}', description: 'Scheduled delivery or pickup date' },
  { token: '{{deliveryTime}}', description: 'Chosen time window or exact hour' },
  { token: '{{fulfillmentMethod}}', description: 'Delivery or Studio Pickup' },
  { token: '{{total}}', description: 'Formatted total amount in Naira' },
  { token: '{{pickupCode}}', description: 'Pickup verification code (if pickup)' },
  { token: '{{dispatchRiderPhone}}', description: 'Assigned rider phone (if delivery)' },
  { token: '{{bakeryName}}', description: 'Studio brand name' },
  { token: '{{location}}', description: 'Studio location / pickup address' },
  { token: '{{whatsappNumber}}', description: 'Bakery WhatsApp contact number' }
];

export const DEFAULT_EMAIL_TEMPLATES: Record<EmailTemplateKey, EmailTemplateConfig> = {
  pending: {
    status: 'pending',
    label: 'Order Received / Pending Review',
    enabled: true,
    subject: 'Order Received: {{orderNumber}} · {{bakeryName}}',
    body:
      'Hello {{customerName}},\n\nThank you for your order {{orderNumber}} with {{bakeryName}}! We have received your booking for {{scheduledDate}} ({{deliveryTime}}) and Chef Mima is currently reviewing the details.\n\nWe will notify you promptly as your order moves forward.\n\nWarm regards,\nChef Mima · {{bakeryName}}'
  },
  negotiation: {
    status: 'negotiation',
    label: 'Specification & Price Proposal Sent',
    enabled: true,
    subject: 'Custom Cake Specification Ready: {{orderNumber}} · {{bakeryName}}',
    body:
      'Hello {{customerName}},\n\nChef Mima has prepared your bespoke cake specification & pricing breakdown for {{orderNumber}} (Total: {{total}}).\n\nPlease open the Track Order portal using your Order ID to review your itemized specification sheet, choose your payment plan, or propose an adjustment.\n\nWarm regards,\nChef Mima · {{bakeryName}}'
  },
  client_agreed: {
    status: 'client_agreed',
    label: 'Client Agreed to Specification',
    enabled: true,
    subject: 'Specification Confirmed: {{orderNumber}} · {{bakeryName}}',
    body:
      'Hello {{customerName}},\n\nThank you for confirming the specification for {{orderNumber}} (Total: {{total}}). Your scheduled date is {{scheduledDate}} ({{deliveryTime}}).\n\nYour official invoice is ready so we can lock in your studio slot.\n\nWarm regards,\nChef Mima · {{bakeryName}}'
  },
  invoice_sent: {
    status: 'invoice_sent',
    label: 'Official Invoice Ready',
    enabled: true,
    subject: 'Official Invoice Issued: {{orderNumber}} · {{bakeryName}}',
    body:
      'Hello {{customerName}},\n\nYour official invoice for order {{orderNumber}} (Total: {{total}}) has been issued for {{scheduledDate}}.\n\nPlease review your invoice details in the Order Tracker portal to complete payment and upload your transfer receipt.\n\nWarm regards,\nChef Mima · {{bakeryName}}'
  },
  payment_proof_received: {
    status: 'payment_proof_received',
    label: 'Payment Proof Received (Awaiting Review)',
    enabled: true,
    subject: 'Payment Receipt Received: {{orderNumber}} · {{bakeryName}}',
    body:
      'Hello {{customerName}},\n\nWe have received your transfer screenshot for order {{orderNumber}} ({{total}}). Chef Mima is verifying your payment now and will issue your official confirmation shortly.\n\nWarm regards,\nChef Mima · {{bakeryName}}'
  },
  payment_confirmed: {
    status: 'payment_confirmed',
    label: 'Payment Verified & Order Confirmed',
    enabled: true,
    subject: 'Payment Confirmed & Paid Receipt Ready: {{orderNumber}} · {{bakeryName}}',
    body:
      'Hello {{customerName}},\n\nGreat news! Your payment for order {{orderNumber}} ({{total}}) has been verified and confirmed.\n\nYour Paid Invoice & Receipt is now unlocked in the Order Tracker.\nFulfillment: {{fulfillmentMethod}} on {{scheduledDate}} ({{deliveryTime}}).\nPickup Code (if applicable): {{pickupCode}}\n\nThank you for choosing {{bakeryName}}!\n\nWarm regards,\nChef Mima'
  },
  in_production: {
    status: 'in_production',
    label: 'In Production / Baking Now',
    enabled: true,
    subject: 'In Production Now: {{orderNumber}} · {{bakeryName}}',
    body:
      'Hello {{customerName}},\n\nYour order {{orderNumber}} is now actively in preparation in our kitchen for {{scheduledDate}} ({{deliveryTime}}).\n\nDispatch Rider (when assigned): {{dispatchRiderPhone}}\nNote: Courier delivery charges depend on independent dispatch rates.\n\nWarm regards,\nChef Mima · {{bakeryName}}'
  },
  completed: {
    status: 'completed',
    label: 'Order Dispatched / Collected (Completed)',
    enabled: true,
    subject: 'Order Completed: {{orderNumber}} · {{bakeryName}}',
    body:
      'Hello {{customerName}},\n\nYour order {{orderNumber}} has been completed! Thank you for choosing {{bakeryName}} — we hope every bite brings warmth to your celebration.\n\nWe would love your review in the Track Order portal.\n\nWarm regards,\nChef Mima · {{bakeryName}}'
  },
  cancelled: {
    status: 'cancelled',
    label: 'Order Cancelled / Slot Released',
    enabled: true,
    subject: 'Order Update (Cancelled): {{orderNumber}} · {{bakeryName}}',
    body:
      'Hello {{customerName}},\n\nThis is a confirmation that order {{orderNumber}} has been cancelled. If you need assistance rebooking a future slot, please reply via WhatsApp ({{whatsappNumber}}).\n\nWarm regards,\nChef Mima · {{bakeryName}}'
  }
};

export const DEFAULT_STUDIO_TAGLINES: StudioTaglines = {
  signatureBadge: 'Chef Mima Signature',
  signatureTitle: 'Fluffy Cakes & Lush Fillings',
  signatureSubtitle:
    'Handcrafted signature sponges layered with velvety buttercream, rich artisan fillings & satin-ribbon showcase finishes.',
  customCakeStudioTagline: 'Bespoke Celebration Studio',
  customCakeStudioDescription:
    'Craft your bespoke cake with artisanal sponge layers, gourmet fillings, curated palettes, and luxury finishes. Custom cakes bypass the shopping cart with ₦0 charged upfront — Chef Mima prepares your official itemized specification proposal directly in your private order thread.',
  customCakeCategories: {
    bento: {
      label: 'Bento Cake',
      tagline: 'Intimate 4"–5" celebration sponge cake nestled in a keepsake box with up to 3 flavors & 3 fillings.'
    },
    bento_combo: {
      label: 'Bento Combo',
      tagline: 'Signature Bento centerpiece paired seamlessly with 4, 6, or 8 matching gourmet cupcakes.'
    },
    layered: {
      label: 'Layered Cake',
      tagline: 'Tall 6"–14" celebratory sponge stack built up to 6 layers with plush interior fillings & luxury piping.'
    },
    tiered: {
      label: 'Tiered Cake',
      tagline: 'Grand 2 to 6-tier structural showpiece engineered for weddings, milestone galas, and receptions.'
    }
  },
  customCakeFlavorTaglines: {
    Vanilla: 'Featherlight Bourbon vanilla bean crumb with warm Madagascar aroma',
    'Red Velvet': 'Tender cocoa-kissed crimson sponge with balanced buttermilk tang',
    Chocolate: 'Deep Dutch-process dark cocoa crumb, rich and cloud-soft',
    'Cookies & Cream': 'Fluffy vanilla bean batter folded with crushed chocolate wafers',
    Oreo: 'Loaded with dark Oreo biscuit crunch throughout every moist slice',
    Coconut: 'Toasted coconut flakes & creamy coconut milk velvet crumb',
    Orange: 'Bright sun-ripened orange zest & citrus juice infused sponge',
    Lemon: 'Freshly zested Amalfi lemon sponge with delicate citrus lift',
    Carrot: 'Warmly spiced cinnamon carrot sponge studded with caramelized sweetness',
    'Marble (Vanilla & Chocolate)': 'Two-way hand-marbled Bourbon vanilla bean & dark Dutch cocoa swirl',
    'Marble (Vanilla & Red Velvet)': 'Two-way hand-marbled Bourbon vanilla & crimson buttermilk velvet swirl',
    'Marble (Red Velvet & Chocolate)': 'Two-way hand-marbled crimson velvet & rich dark cocoa swirl',
    'Marble (Red Velvet, Vanilla & Chocolate)': 'Three-way signature triple-swirl blending Red Velvet, Vanilla & Dark Chocolate'
  }
};

export const DEFAULT_BAKERY_SETTINGS: BakerySettings = {
  bakeryName: "Mima's Pantry & Bake Studio",
  tagline: 'From my palate to yours — made with feeling, finished with a little flair, adding warmth to your moments.',
  bankName: 'Moniepoint MFB / Zenith Bank',
  accountNumber: '8136945273',
  accountName: 'Mima Artisan Confectionery',
  whatsappNumber: '2348136945273',
  instagram: '@mima_bakestudio',
  tiktok: '@mima_bakestudio',
  facebook: "Mima's Pantry & Bake Studio",
  twitter: '',
  email: '',
  location: 'Port Harcourt, Rivers State',
  deliveryAreas: ''
};
import heroCelebrationImg from '../assets/images/hero_celebration_cake_1794568158983.jpg';
import customLayeredImg from '../assets/images/custom_layered_showcase_1794568160414.jpg';
import cupcakeInspoImg from '../assets/images/cupcake_inspo_swirl_1794568159873.jpg';
import savoryPiesImg from '../assets/images/savory_mini_pies_1794568160918.jpg';

export const INITIAL_DECORATIONS: SpecialtyDecoration[] = [
  {
    id: 'decor_fresh_florals',
    name: 'Fake Flowers',
    price: 0,
    pricingMode: 'custom_quote',
    description: 'Realistic luxury silk faux flowers & decorative floral spray — priced individually based on size, complexity, and quantity.',
    icon: '🌸',
    activeInStudio: true
  },
  {
    id: 'decor_acrylic_lettering',
    name: 'Custom Acrylic Lettering',
    price: 0,
    pricingMode: 'custom_quote',
    description: 'Laser-cut metallic mirror or frosted custom acrylic cake lettering & personalized name plaque — priced individually based on size, complexity, and quantity.',
    icon: '🔤',
    activeInStudio: true
  },
  {
    id: 'decor_choco_cookies',
    name: 'Chocolate Blocks and Cookies',
    price: 0,
    pricingMode: 'custom_quote',
    description: 'Artisanal dark & milk chocolate blocks, cookie clusters, and handcrafted chocolate shards — priced individually based on size, complexity, and quantity.',
    icon: '🍫',
    activeInStudio: true
  },
  {
    id: 'decor_candles',
    name: 'Celebration Candles',
    price: 0,
    pricingMode: 'custom_quote',
    description: 'Number candles, straight & spiral (short/long), heart & star candles in curated or custom colors — priced individually based on style and quantity.',
    icon: '🕯️',
    activeInStudio: true
  },
  {
    id: 'decor_acrylic_box',
    name: 'Sturdy Clear Acrylic Cake Boxes',
    price: 4500,
    pricingMode: 'sized_box',
    description: 'Reinforced luxury crystal-clear showcase transport box tied with signature satin ribbon — price depends on cake size (Fits up to 10" cakes).',
    icon: '🎁',
    activeInStudio: true,
    maxInches: 10
  }
];

export const REAL_COLOR_OPTIONS = [
  { name: 'Red 🔴', hex: '#DC2626' },
  { name: 'Blue 🔵', hex: '#2563EB' },
  { name: 'Deep Blue 🔷', hex: '#1E3A8A' },
  { name: 'Purple 🟣', hex: '#7C3AED' },
  { name: 'Black ⚫️', hex: '#1C1917' },
  { name: 'Gray 🩶', hex: '#6B7280' },
  { name: 'Brown 🟤', hex: '#78350F' },
  { name: 'White ⚪', hex: '#FDFBF7' },
  { name: 'Pink 🌸', hex: '#F472B6' },
  { name: 'Green 🟢', hex: '#15803D' },
  { name: 'Caramel / Gold 🟡', hex: '#D97706' },
  { name: 'Lavender 🪻', hex: '#A78BFA' }
];

export const SOCIAL_PLATFORMS = [
  'Instagram',
  'TikTok',
  'WhatsApp',
  'Facebook',
  'X (Twitter)',
  'Direct Phone Call'
];

export const SOCIAL_MEDIA_APPS = [
  'Instagram',
  'TikTok',
  'Facebook',
  'X (Twitter)',
  'Snapchat',
  'Threads'
] as const;

export const CAKE_FILLINGS: CakeFilling[] = [
  { id: 'fill_peanut_praline', name: 'Peanut Praline', price: 1500, description: 'Caramelized roasted peanut praline paste with delicate crunch.', bestPairingFlavors: ['Chocolate', 'Vanilla'] },
  { id: 'fill_dark_ganache', name: 'Dark Chocolate Whippable Ganache', price: 1500, description: 'Velvety dark whipped chocolate ganache with cocoa depth.', bestPairingFlavors: ['Vanilla', 'Cookies & Cream', 'Oreo', 'Chocolate'] },
  { id: 'fill_white_ganache', name: 'White Chocolate Whippable Ganache', price: 1500, description: 'Creamy ivory cocoa butter ganache infused with vanilla.', bestPairingFlavors: ['Red Velvet', 'Coconut', 'Carrot', 'Lemon'] },
  { id: 'fill_mocha', name: 'Mocha', price: 1500, description: 'Espresso coffee infused chocolate cream with cocoa notes.', bestPairingFlavors: ['Vanilla', 'Chocolate'] },
  { id: 'fill_brigadeiro', name: 'Brigadeiro', price: 1800, description: 'Traditional condensed milk fudge reduction with rich cocoa.', bestPairingFlavors: ['Vanilla', 'Chocolate', 'Carrot'] },
  { id: 'fill_caramel', name: 'Slow-Cooked Amber Caramel', price: 1500, description: 'Slow-cooked amber caramel with salted buttery notes.', bestPairingFlavors: ['Vanilla', 'Chocolate', 'Carrot', 'Coconut'] },
  { id: 'fill_choco_fudge_v1', name: 'Chocolate Fudge (Silk)', price: 1600, description: 'Classic silk chocolate fudge with deep cocoa richness.', bestPairingFlavors: ['Chocolate', 'Vanilla'] },
  { id: 'fill_choco_fudge_v2', name: 'Chocolate Fudge (Extra Dark)', price: 1600, description: 'Extra dark dense chocolate fudge ganache reduction.', bestPairingFlavors: ['Chocolate', 'Vanilla', 'Red Velvet'] },
  { id: 'fill_pastry_cream', name: 'Chocolate Pastry Cream', price: 1400, description: 'Silky smooth French crème pâtissière folded with melted chocolate.', bestPairingFlavors: ['Vanilla', 'Chocolate'] },
  { id: 'fill_classic_mousse', name: 'Classic Chocolate Mousse', price: 1600, description: 'Light, airy whipped chocolate mousse with tender finish.', bestPairingFlavors: ['Chocolate', 'Red Velvet'] },
  { id: 'fill_almond_mousse', name: 'Almond Mousse', price: 1800, description: 'Toasted almond praline whipped mousse with nutty undertones.', bestPairingFlavors: ['Carrot', 'Vanilla'] },
  { id: 'fill_white_mocha_mousse', name: 'White Chocolate Mocha Mousse', price: 1800, description: 'Blonde mocha and espresso whipped with white chocolate.', bestPairingFlavors: ['Red Velvet', 'Vanilla'] },
  { id: 'fill_coffee_mousse', name: 'Milk Chocolate Coffee Mousse', price: 1700, description: 'Creamy milk chocolate infused with barista roasted coffee.', bestPairingFlavors: ['Chocolate', 'Vanilla'] },
  { id: 'fill_lemon_curd', name: 'Tangy Lemon Curd', price: 1500, description: 'Zesty, tangy citrus lemon reduction curd.', bestPairingFlavors: ['Lemon', 'Orange', 'Vanilla'] },
  { id: 'fill_choco_creamux', name: 'Chocolate Creamux', price: 1800, description: 'Dense, glossy, ultra-velvety chocolate crémeux.', bestPairingFlavors: ['Chocolate', 'Cookies & Cream'] }
];

export const MARBLE_TWO_WAY_FLAVORS = [
  'Marble (Vanilla & Chocolate)',
  'Marble (Vanilla & Red Velvet)',
  'Marble (Red Velvet & Chocolate)'
];

export const MARBLE_THREE_WAY_FLAVOR = 'Marble (Red Velvet, Vanilla & Chocolate)';

export const MARBLE_FLAVORS = [...MARBLE_TWO_WAY_FLAVORS, MARBLE_THREE_WAY_FLAVOR];

export const CAKE_FLAVORS = [
  'Vanilla',
  'Red Velvet',
  'Chocolate',
  'Cookies & Cream',
  'Oreo',
  'Coconut',
  'Orange',
  'Lemon',
  'Carrot',
  ...MARBLE_FLAVORS
];

export const CUSTOM_CAKE_CATEGORY_OPTIONS: { id: CustomCakeCategoryId; label: string }[] = [
  { id: 'bento', label: 'Bento Cake' },
  { id: 'bento_combo', label: 'Bento Combo' },
  { id: 'layered', label: 'Layered Cake' },
  { id: 'tiered', label: 'Tiered Cake' }
];

export const CUSTOM_CAKE_SHAPE_OPTIONS: { id: CustomCakeShapeOptionId; label: string }[] = [
  { id: 'circle', label: 'Circle' },
  { id: 'square', label: 'Square' },
  { id: 'rectangle', label: 'Rectangle' },
  { id: 'heart', label: 'Heart' },
  { id: 'oval', label: 'Oval' },
  { id: 'custom', label: 'Custom Shape' }
];

export const DEFAULT_CUSTOM_CAKE_AVAILABILITY: CustomCakeAvailabilitySettings = {
  categories: {
    bento: true,
    bento_combo: true,
    layered: true,
    tiered: true
  },
  shapes: {
    circle: true,
    square: true,
    rectangle: true,
    heart: true,
    oval: true,
    custom: true
  },
  flavors: Object.fromEntries(CAKE_FLAVORS.map((flv) => [flv, true])),
  flavorPrices: Object.fromEntries(CAKE_FLAVORS.map((flv) => [flv, 0])),
  frostingAvailability: {
    'American Buttercream': true,
    'Whipped Cream': true
  },
  frostingPrices: {
    'American Buttercream': 0,
    'Whipped Cream': 0
  },
  frostingDescriptions: {
    'American Buttercream': 'Velvety standard buttercream with rich, smooth piping stability',
    'Whipped Cream': 'Light dairy whipped coat, airy and subtly sweet'
  }
};

export const FROSTING_OPTIONS = [
  'Whipped Cream',
  'American Buttercream'
];

export const BANANA_BREAD_FLAVORS = [
  { id: 'classic', name: 'Classic', pricePerLoaf: 1100, desc: 'Original moist caramelized ripe banana crumb' },
  { id: 'oreo', name: 'Oreo', pricePerLoaf: 1250, desc: 'Loaded with crushed Oreo cookies and chocolate drizzle' },
  { id: 'coconut', name: 'Coconut', pricePerLoaf: 1300, desc: 'Toasted coconut flakes & coconut milk infusion' },
  { id: 'white_choco', name: 'White choco.', pricePerLoaf: 1400, desc: 'Creamy white chocolate buttons melted into crumb' },
  { id: 'triple_choco', name: 'Triple choco.', pricePerLoaf: 1500, desc: 'Rich cocoa batter, dark chocolate chunks, milk drizzle' },
  { id: 'mixed_nuts', name: 'Mixed nuts', pricePerLoaf: 2200, desc: 'Roasted cashew and almond praline medley' }
];

export const CAKE_SLICE_FLAVORS = [
  { id: 'choco_slice', name: 'Chocolate Slice', price: 2800, desc: 'Moist chocolate sponge layered with whipped cream' },
  { id: 'red_velvet_slice', name: 'Red Velvet Slice', price: 2800, desc: 'Classic crimson cocoa sponge with silky whipped cream' },
  { id: 'cookies_cream_slice', name: 'Cookies n Cream Slice', price: 3000, desc: 'Oreo crumble folded into light whipped cream and sponge' }
];

export const CAKE_TUB_FLAVORS = [
  { id: 'choco_tub', name: 'Chocolate Tub', price: 3500, desc: 'Decadent chocolate sponge dessert tub with whipped cream' },
  { id: 'red_velvet_tub', name: 'Red Velvet Tub', price: 3500, desc: 'Red velvet sponge cubes with whipped cream layers' },
  { id: 'cookies_cream_tub', name: 'Cookies n Cream Tub', price: 3800, desc: 'Whipped cream dessert tub loaded with Oreo crunch' }
];

export const CAKE_LOAF_SIZES = [6, 7, 8] as const;

export const CAKE_LOAF_FLAVORS = [
  'Vanilla',
  'Chocolate',
  'Red Velvet',
  'Lemon',
  'Orange',
  'Coconut',
  'Oreo',
  'Cookies & Cream',
  'Carrot',
  ...MARBLE_FLAVORS,
  'Buttermilk'
];

export const getDefaultCakeLoafPrice = (size: number, flavor: string): number => {
  const baseBySize: Record<number, number> = {
    6: 6500,
    7: 8500,
    8: 10500
  };
  const base = baseBySize[size] ?? 6500;
  const surcharges: Record<string, number> = {
    Vanilla: 0,
    Buttermilk: 0,
    Lemon: 500,
    Orange: 500,
    Coconut: 1000,
    Chocolate: 1500,
    'Marble (Vanilla & Chocolate)': 1500,
    'Marble (Vanilla & Red Velvet)': 2000,
    'Marble (Red Velvet & Chocolate)': 2200,
    'Marble (Red Velvet, Vanilla & Chocolate)': 3000,
    'Red Velvet': 2000,
    Oreo: 2000,
    'Cookies & Cream': 2000,
    Carrot: 2500
  };
  return base + (surcharges[flavor] ?? 1500);
};

export const MINI_PIE_OPTIONS = [
  { id: 'meat_pie', name: 'Mini Meatpie', price: 600, desc: 'Flaky golden pastry filled with seasoned minced beef' },
  { id: 'chicken_pie', name: 'Mini Chicken Pie', price: 700, desc: 'Tender spiced chicken breast and potatoes in golden crust' }
];

export const PIE_PACKAGES = [
  {
    id: 'pie_meat',
    name: 'Artisan Mini Meatpie',
    type: 'meat',
    desc: 'Flaky golden pastry parcels generously filled with savory minced beef, potatoes, and aromatic herbs.',
    imageUrl: savoryPiesImg,
    options: [
      { packSize: 6, label: 'Pack of 6 Meatpies', price: 4000 },
      { packSize: 12, label: 'Pack of 12 Meatpies', price: 7500 }
    ]
  },
  {
    id: 'pie_chicken',
    name: 'Artisan Mini Chicken Pie',
    type: 'chicken',
    desc: 'Crispy butter crust stuffed with succulent spiced diced chicken breast, carrots, and potatoes.',
    imageUrl: savoryPiesImg,
    options: [
      { packSize: 6, label: 'Pack of 6 Chicken Pies', price: 4500 },
      { packSize: 12, label: 'Pack of 12 Chicken Pies', price: 8500 }
    ]
  },
  {
    id: 'pie_combo',
    name: 'Savory Pie Duo Combo (Pack of 10)',
    type: 'combo',
    desc: 'The best of both worlds: 5x Mini Chicken Pies + 5x Mini Meatpies in a celebratory box.',
    imageUrl: savoryPiesImg,
    options: [
      { packSize: 10, label: 'Combo Pack (5 Chicken + 5 Meat)', price: 6500 }
    ]
  }
];

export const SMALL_CHOPS_SIZES = [
  { id: 'mini', name: 'Mini Pack', price: 4500, desc: 'Crispy samosas, spring rolls & golden puff puff (Personal/Tasting)' },
  { id: 'midi', name: 'Midi Pack', price: 7500, desc: 'Assorted samosas, spring rolls, puff puff & gizzard (Party size)' },
  { id: 'tray', name: 'Celebration Tray', price: 16000, desc: 'Grand platter of samosas, spring rolls, gizzard & puff puff' }
];

export const PEPPERED_PROTEIN_ITEMS = [
  { id: 'chicken_wings', name: 'Chicken Wings', midiPrice: 6500, trayPrice: 14000, desc: 'Glazed in spicy scotch bonnet sauce' },
  { id: 'chicken_drumsticks', name: 'Chicken Drumsticks', midiPrice: 7000, trayPrice: 15000, desc: 'Juicy drumsticks tossed in pepper sauce' },
  { id: 'beef', name: 'Peppered Beef', midiPrice: 7500, trayPrice: 16000, desc: 'Tender slow-cooked beef chunks in rich pepper medley' },
  { id: 'turkey_wings', name: 'Turkey Wings', midiPrice: 8500, trayPrice: 18500, desc: 'Large meaty turkey wings slow-braised and tossed in pepper sauce' }
];

export const BUTTERCREAM_PALETTES = [
  { name: 'Warm Ivory', hex: '#FDFBF7' },
  { name: 'Midnight Noir', hex: '#2B272C' },
  { name: 'Blush Rose', hex: '#F7D6DC' },
  { name: 'Sage Garden', hex: '#D6E5D8' },
  { name: 'Warm Cocoa', hex: '#5B3A29' },
  { name: 'Lavender Mist', hex: '#E5DCF2' },
  { name: 'Butter Vanilla', hex: '#FFF8E7' },
  { name: 'Powder Blue', hex: '#D2E3F4' },
  { name: 'Rich Crimson', hex: '#8B263E' },
  { name: 'Golden Honey', hex: '#E2BF7D' }
];

export const ACRYLIC_BOX_SIZES = [
  'Bento 4" Mini Box',
  'Bento 5" Box',
  'Bento + Cupcakes Combo',
  'Round / Square 5"',
  'Round / Square 6"',
  'Round / Square 7"',
  'Round / Square 8"',
  'Round / Square 9"',
  'Round / Square 10"'
];

export const DEFAULT_ACRYLIC_BOX_PRICES: Record<string, number> = {
  'Bento 4" Mini Box': 2500,
  'Bento 5" Box': 3000,
  'Bento + Cupcakes Combo': 4000,
  'Round / Square 5"': 3000,
  'Round / Square 6"': 3800,
  'Round / Square 7"': 4500,
  'Round / Square 8"': 5500,
  'Round / Square 9"': 6500,
  'Round / Square 10"': 7500
};

export const INITIAL_MENU_ITEMS: MenuItem[] = [
  {
    id: 'item_mini_banana_bread',
    name: 'Mini Banana Bread',
    category: 'Banana Bread',
    tagline: 'Signature Oven Loaves',
    description: 'Moist, tender mini loaves. Mix flavours across packs or choose your signature favorite.',
    available: true,
    availability: true,
    stockOnHand: null,
    lowStockAlert: 5,
    packOptions: [4, 6, 12],
    flavorOptions: ['Classic', 'Oreo', 'Coconut', 'White choco.', 'Triple choco.', 'Mixed nuts'],
    flavorDescriptions: {
      classic: 'Original moist caramelized ripe banana crumb',
      oreo: 'Loaded with crushed Oreo cookies and chocolate drizzle',
      coconut: 'Toasted coconut flakes & coconut milk infusion',
      white_choco: 'Creamy white chocolate buttons melted into crumb',
      triple_choco: 'Rich cocoa batter, dark chocolate chunks, milk drizzle',
      mixed_nuts: 'Roasted cashew and almond praline medley'
    },
    optionAvailability: {
      classic: true,
      oreo: true,
      coconut: true,
      white_choco: true,
      triple_choco: true,
      mixed_nuts: true
    },
    priceMatrix: {
      classic: 1100,
      oreo: 1250,
      coconut: 1300,
      white_choco: 1400,
      triple_choco: 1500,
      mixed_nuts: 2200
    },
    imageUrl: heroCelebrationImg
  },
  {
    id: 'item_cupcakes',
    name: 'Cupcakes',
    category: 'Cupcakes',
    tagline: 'Pastry Studio',
    description: 'Choose Mini or Big size in Pack of 6 or 12. Pick up to 2 cake flavors included, or add a 3rd flavor (+₦2,000).',
    available: true,
    availability: true,
    stockOnHand: null,
    lowStockAlert: 10,
    sizeOptions: ['Mini Size', 'Big Size'],
    sizeAvailability: {
      'Mini Size': true,
      'Big Size': true
    },
    packOptions: [6, 12],
    flavorOptions: [
      'Vanilla',
      'Red Velvet',
      'Chocolate',
      'Cookies & Cream',
      'Oreo',
      'Coconut',
      'Orange',
      'Lemon',
      'Carrot',
      ...MARBLE_FLAVORS
    ],
    flavorDescriptions: {
      Vanilla: 'Featherlight vanilla bean sponge',
      'Red Velvet': 'Velvety crimson cocoa crumb',
      Chocolate: 'Rich double Dutch-cocoa crumb',
      'Cookies & Cream': 'Crushed chocolate wafer folded batter',
      Oreo: 'Baked Oreo base with cookie dust',
      Coconut: 'Toasted coconut milk sponge',
      Orange: 'Sun-kissed fresh orange zest',
      Lemon: 'Bright zesty citrus sponge',
      Carrot: 'Warmly spiced tender carrot crumb',
      'Marble (Vanilla & Chocolate)': 'Two-way swirled vanilla & dark cocoa batter',
      'Marble (Vanilla & Red Velvet)': 'Two-way swirled vanilla & crimson red velvet batter',
      'Marble (Red Velvet & Chocolate)': 'Two-way swirled red velvet & rich chocolate batter',
      'Marble (Red Velvet, Vanilla & Chocolate)': 'Three-way triple-swirl red velvet, vanilla & chocolate sponge'
    },
    optionAvailability: {
      Vanilla: true,
      'Red Velvet': true,
      Chocolate: true,
      'Cookies & Cream': true,
      Oreo: true,
      Coconut: true,
      Orange: true,
      Lemon: true,
      Carrot: true,
      'Marble (Vanilla & Chocolate)': true,
      'Marble (Vanilla & Red Velvet)': true,
      'Marble (Red Velvet & Chocolate)': true,
      'Marble (Red Velvet, Vanilla & Chocolate)': true,
      'frosting_American Buttercream': true,
      'frosting_Whipped Cream': true
    },
    basePrice: 4500,
    priceMatrix: {
      'Mini Size · 6': 4500,
      'Mini Size · 12': 8500,
      'Big Size · 6': 7500,
      'Big Size · 12': 14000,
      'third_flavor_fee': 2000,
      'frosting_American Buttercream': 0,
      'frosting_Whipped Cream': 0
    },
    imageUrl: cupcakeInspoImg
  },
  {
    id: 'item_cake_slices',
    name: 'Cake Slices',
    category: 'Cakes by the slice',
    tagline: 'Generous Cake Slices',
    description: 'Whipped cream is the frosting used. Mix and match individual cake slices in one place, total adds up.',
    available: true,
    availability: true,
    stockOnHand: 14,
    lowStockAlert: 5,
    basePrice: 2800,
    flavorOptions: ['Chocolate Slice', 'Red Velvet Slice', 'Cookies n Cream Slice'],
    flavorDescriptions: {
      choco_slice: 'Moist chocolate sponge layered with whipped cream',
      red_velvet_slice: 'Classic crimson cocoa sponge with silky whipped cream',
      cookies_cream_slice: 'Oreo crumble folded into light whipped cream and sponge'
    },
    optionAvailability: {
      choco_slice: true,
      red_velvet_slice: true,
      cookies_cream_slice: true
    },
    priceMatrix: {
      choco_slice: 2800,
      red_velvet_slice: 2800,
      cookies_cream_slice: 3000
    },
    imageUrl: customLayeredImg
  },
  {
    id: 'item_cake_tubs',
    name: 'Cake Tubs',
    category: 'Cakes by the slice',
    tagline: 'Dessert Tubs',
    description: 'Same flavors as cake slices with decadent whipped cream layers. Pick multiple tub flavors in one spot.',
    available: true,
    availability: true,
    stockOnHand: 18,
    lowStockAlert: 6,
    basePrice: 3500,
    flavorOptions: ['Chocolate Tub', 'Red Velvet Tub', 'Cookies n Cream Tub'],
    flavorDescriptions: {
      choco_tub: 'Decadent chocolate sponge dessert tub with whipped cream',
      red_velvet_tub: 'Red velvet sponge cubes with whipped cream layers',
      cookies_cream_tub: 'Whipped cream dessert tub loaded with Oreo crunch'
    },
    optionAvailability: {
      choco_tub: true,
      red_velvet_tub: true,
      cookies_cream_tub: true
    },
    priceMatrix: {
      choco_tub: 3500,
      red_velvet_tub: 3500,
      cookies_cream_tub: 3800
    },
    imageUrl: cupcakeInspoImg
  },
  {
    id: 'item_chin_chin',
    name: 'Chin Chin',
    category: 'Snacks',
    tagline: 'Handcrafted Snacks',
    description: 'Crunchy, buttery, lightly sweet traditional Nigerian chin chin. Available in convenient pack or gift bottle.',
    available: true,
    availability: true,
    stockOnHand: null,
    lowStockAlert: 5,
    sizeOptions: ['Pack', 'Bottle'],
    optionDescriptions: {
      Pack: 'Sealed snack pack for personal craving',
      Bottle: 'Airtight pantry jar with ribbon finish'
    },
    sizeAvailability: {
      'Pack': true,
      'Bottle': true
    },
    priceMatrix: {
      'Pack': 1500,
      'Bottle': 4000
    },
    imageUrl: savoryPiesImg
  },
  {
    id: 'item_mini_pies',
    name: 'Mini Pies',
    category: 'Snacks',
    tagline: 'Savory Golden Pastries',
    description: 'Order pure packs of 6 or 12 for Mini Meatpie or Mini Chicken Pie, or pick the Duo Combo (5 Chicken + 5 Meat = Pack of 10).',
    available: true,
    availability: true,
    stockOnHand: null,
    lowStockAlert: 5,
    sizeOptions: ['Meat Pie', 'Chicken Pie', 'Combo Pack (5 Chicken + 5 Meat)'],
    optionDescriptions: {
      meat: 'Flaky golden pastry parcels generously filled with savory minced beef, potatoes, and aromatic herbs.',
      chicken: 'Crispy butter crust stuffed with succulent spiced diced chicken breast, carrots, and potatoes.',
      combo: 'The best of both worlds: 5x Mini Chicken Pies + 5x Mini Meatpies in a celebratory box.'
    },
    packOptions: [6, 10, 12],
    optionAvailability: {
      meat_pie: true,
      chicken_pie: true,
      combo_10: true
    },
    priceMatrix: {
      'chicken_pie_6': 4500,
      'chicken_pie_12': 8500,
      'meat_pie_6': 4000,
      'meat_pie_12': 7500,
      'pie_combo_10': 6500
    },
    imageUrl: savoryPiesImg
  },
  {
    id: 'item_small_chops',
    name: 'Small Chops',
    category: 'Small Chops & Protein',
    tagline: 'Party Platters',
    description: 'Crispy samosas, golden spring rolls, sweet puff puff, and spiced gizzards. Pack sizes: Mini, Midi, Tray.',
    available: true,
    availability: true,
    stockOnHand: null,
    lowStockAlert: 4,
    sizeOptions: ['Mini Pack', 'Midi Pack', 'Celebration Tray'],
    optionDescriptions: {
      mini: 'Crispy samosas, spring rolls & golden puff puff (Personal/Tasting)',
      midi: 'Assorted samosas, spring rolls, puff puff & gizzard (Party size)',
      tray: 'Grand platter of samosas, spring rolls, gizzard & puff puff'
    },
    sizeAvailability: {
      'mini': true,
      'midi': true,
      'tray': true,
      'Mini Pack': true,
      'Midi Pack': true,
      'Celebration Tray': true
    },
    priceMatrix: {
      'Mini Pack': 4500,
      'Midi Pack': 7500,
      'Celebration Tray': 16000
    },
    imageUrl: savoryPiesImg
  },
  {
    id: 'item_peppered_protein',
    name: 'Peppered Protein',
    category: 'Small Chops & Protein',
    tagline: 'Savory Grill',
    description: 'Chicken wings, drumsticks, beef, turkey wings tossed in smoky scotch bonnet pepper reduction.',
    available: true,
    availability: true,
    stockOnHand: null,
    lowStockAlert: 4,
    sizeOptions: ['midi', 'tray'],
    optionDescriptions: {
      chicken_wings: 'Glazed in spicy scotch bonnet sauce',
      chicken_drumsticks: 'Juicy drumsticks tossed in pepper sauce',
      beef: 'Tender slow-cooked beef chunks in rich pepper medley',
      turkey_wings: 'Large meaty turkey wings slow-braised and tossed in pepper sauce'
    },
    sizeAvailability: {
      'midi': true,
      'tray': true
    },
    optionAvailability: {
      chicken_wings: true,
      chicken_drumsticks: true,
      beef: true,
      turkey_wings: true
    },
    priceMatrix: {
      'chicken_wings_midi': 6500,
      'chicken_wings_tray': 14000,
      'chicken_drumsticks_midi': 7000,
      'chicken_drumsticks_tray': 15000,
      'beef_midi': 7500,
      'beef_tray': 16000,
      'turkey_wings_midi': 8500,
      'turkey_wings_tray': 18500
    },
    imageUrl: savoryPiesImg
  },
  {
    id: 'item_plain_cakes',
    name: 'Plain Cakes',
    category: 'Plain Cakes',
    tagline: "Decorator's Unfrosted Canvas",
    description: 'Select one flavor, shape, and size (5"–14") per plain cake, plus up to 1 optional filling per cake flavor. Add up to 6 different or identical cakes per batch. No frosting.',
    available: true,
    availability: true,
    stockOnHand: null,
    lowStockAlert: 5,
    shapeOptions: ['Circle', 'Square'],
    inchesOptions: [5, 6, 7, 8, 9, 10, 12, 14],
    sizeAvailability: {
      '5': true,
      '6': true,
      '7': true,
      '8': true,
      '9': true,
      '10': true,
      '12': true,
      '14': true
    },
    flavorOptions: [
      'Vanilla',
      'Red Velvet',
      'Chocolate',
      'Cookies & Cream',
      'Oreo',
      'Coconut',
      'Orange',
      'Lemon',
      'Carrot',
      ...MARBLE_FLAVORS
    ],
    flavorDescriptions: {
      Vanilla: 'Featherlight Bourbon vanilla bean sponge',
      'Red Velvet': 'Tender cocoa-kissed crimson buttermilk sponge',
      Chocolate: 'Rich Dutch-process dark cocoa crumb',
      'Cookies & Cream': 'Vanilla sponge folded with crushed chocolate wafers',
      Oreo: 'Fluffy sponge studded with Oreo biscuit crunch',
      Coconut: 'Toasted coconut flakes & creamy coconut infusion',
      Orange: 'Bright sun-ripened orange zest & citrus sponge',
      Lemon: 'Freshly zested Amalfi lemon sponge',
      Carrot: 'Warmly spiced tender cinnamon carrot sponge',
      'Marble (Vanilla & Chocolate)': 'Two-way hand-marbled vanilla & rich chocolate sponge',
      'Marble (Vanilla & Red Velvet)': 'Two-way hand-marbled vanilla & crimson red velvet sponge',
      'Marble (Red Velvet & Chocolate)': 'Two-way hand-marbled red velvet & dark cocoa sponge',
      'Marble (Red Velvet, Vanilla & Chocolate)': 'Three-way marbled red velvet, vanilla & chocolate sponge'
    },
    optionAvailability: {
      Vanilla: true,
      'Red Velvet': true,
      Chocolate: true,
      'Cookies & Cream': true,
      Oreo: true,
      Coconut: true,
      Orange: true,
      Lemon: true,
      Carrot: true,
      'Marble (Vanilla & Chocolate)': true,
      'Marble (Vanilla & Red Velvet)': true,
      'Marble (Red Velvet & Chocolate)': true,
      'Marble (Red Velvet, Vanilla & Chocolate)': true
    },
    priceMatrix: {
      'Circle · 5 · Vanilla': 6500,
      'Circle · 6 · Vanilla': 8000,
      'Circle · 7 · Vanilla': 10500,
      'Circle · 8 · Vanilla': 12000,
      'Circle · 8 · Lemon': 13000,
      'Circle · 8 · Carrot': 15000,
      'Circle · 8 · Chocolate': 14000,
      'Circle · 8 · Red Velvet': 14500,
      'Circle · 8 · Marble (Vanilla & Chocolate)': 14500,
      'Circle · 8 · Marble (Vanilla & Red Velvet)': 15000,
      'Circle · 8 · Marble (Red Velvet & Chocolate)': 15500,
      'Circle · 8 · Marble (Red Velvet, Vanilla & Chocolate)': 16500,
      'Circle · 9 · Vanilla': 13500,
      'Circle · 9 · Red Velvet': 16000,
      'Circle · 9 · Chocolate': 15500,
      'Circle · 9 · Cookies & Cream': 16000,
      'Circle · 9 · Oreo': 16000,
      'Circle · 9 · Coconut': 15000,
      'Circle · 9 · Marble (Vanilla & Chocolate)': 16000,
      'Circle · 9 · Marble (Vanilla & Red Velvet)': 16500,
      'Circle · 9 · Marble (Red Velvet & Chocolate)': 17000,
      'Circle · 9 · Marble (Red Velvet, Vanilla & Chocolate)': 18000,
      'Circle · 10 · Vanilla': 16500,
      'Circle · 10 · Red Velvet': 19000,
      'Circle · 12 · Vanilla': 22500,
      'Circle · 14 · Vanilla': 30000,
      'Square · 8 · Vanilla': 13500,
      'Square · 9 · Vanilla': 15000,
      'Square · 10 · Vanilla': 18000
    },
    imageUrl: customLayeredImg
  },
  {
    id: 'item_cake_loaf',
    name: 'Cake Loaf',
    category: 'Cake Loaves',
    tagline: 'Artisan Sliced & Whole Tea Loaves',
    description: 'Tender bakery-style cake loaves baked to order in Sizes 6", 7", and 8". Pick your size and preferred or custom flavor to see live pricing.',
    available: true,
    availability: true,
    stockOnHand: null,
    lowStockAlert: 5,
    sizeOptions: ['Size 6"', 'Size 7"', 'Size 8"'],
    inchesOptions: [6, 7, 8],
    sizeAvailability: {
      '6': true,
      '7': true,
      '8': true
    },
    flavorOptions: CAKE_LOAF_FLAVORS,
    flavorDescriptions: {
      Vanilla: 'Velvety Madagascar vanilla bean pound loaf',
      Chocolate: 'Moist dark Dutch-cocoa fudge cake loaf',
      'Red Velvet': 'Rich crimson buttermilk velvet loaf',
      Lemon: 'Zesty Amalfi lemon loaf with bright citrus glaze crumb',
      Orange: 'Warm sun-ripened orange zest golden cake loaf',
      Coconut: 'Fragrant toasted coconut milk butter loaf',
      Oreo: 'Creamy vanilla batter folded with crushed Oreo biscuits',
      'Cookies & Cream': 'Buttery sponge marbled with dark cookie crumbs',
      Carrot: 'Spiced tender cinnamon carrot loaf',
      'Marble (Vanilla & Chocolate)': 'Two-way hand-swirled vanilla bean and dark chocolate tea loaf',
      'Marble (Vanilla & Red Velvet)': 'Two-way hand-swirled vanilla and crimson red velvet loaf',
      'Marble (Red Velvet & Chocolate)': 'Two-way hand-swirled red velvet and rich cocoa fudge loaf',
      'Marble (Red Velvet, Vanilla & Chocolate)': 'Three-way signature triple-swirl red velvet, vanilla & chocolate loaf',
      Buttermilk: 'Classic southern-style golden buttermilk loaf'
    },
    optionAvailability: {
      Vanilla: true,
      Chocolate: true,
      'Red Velvet': true,
      Lemon: true,
      Orange: true,
      Coconut: true,
      Oreo: true,
      'Cookies & Cream': true,
      Carrot: true,
      'Marble (Vanilla & Chocolate)': true,
      'Marble (Vanilla & Red Velvet)': true,
      'Marble (Red Velvet & Chocolate)': true,
      'Marble (Red Velvet, Vanilla & Chocolate)': true,
      Buttermilk: true
    },
    basePrice: 6500,
    priceMatrix: Object.fromEntries(
      CAKE_LOAF_SIZES.flatMap((sz) =>
        CAKE_LOAF_FLAVORS.map((fl) => [`${sz} · ${fl}`, getDefaultCakeLoafPrice(sz, fl)])
      )
    ),
    imageUrl: heroCelebrationImg
  }
];

export const INITIAL_ORDERS: Order[] = [];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq_lead_times',
    category: 'Lead Times & Notice',
    question: 'How much notice do you need for orders?',
    answer: 'Custom celebration cakes require at least 48 hours’ notice, with a 24-hour Priority Express option available for select dates. Baked goods — including banana bread, cupcakes, mini pies, chin chin, and small chops — are strictly pre-order only; orders open Monday through Wednesday for fresh Thursday to Saturday studio pickup or delivery.'
  },
  {
    id: 'faq_preorder_schedule',
    category: 'Pre-order Schedule',
    question: 'When can I order baked goods and finger foods?',
    answer: 'Baked goods and finger food pre-orders are open Monday through Wednesday for fresh oven baking, with finished orders dispatched for delivery or studio pickup on Thursday, Friday, and Saturday evenings.'
  },
  {
    id: 'faq_custom_quotes',
    category: 'Custom Cake Quotes & Workflow',
    question: 'Why are custom cake prices quoted on a specification rather than charged upfront?',
    answer: 'Every bespoke celebration cake is a work of culinary art with unique structural requirements, artisanal fillings, hand-piped lettering, and luxury finishes. Upon placing your request (₦0 upfront), Chef Mima drafts an official itemized Specification Proposal in your order thread. You can review, negotiate, or agree with 1-click.'
  },
  {
    id: 'faq_payments',
    category: 'Payments & Installments',
    question: 'How do I pay, and can I split payment for a custom cake?',
    answer: 'Yes! Once your specification is agreed upon, you can choose 100% Full Payment or a Flexible Milestone Plan (60% down payment deposit upon invoice, and the remaining 40% balance before your delivery date). For Joint Orders (baked goods + custom cake together), you must pay the complete 100% amount for all baked goods alongside 60% for the custom cake (or 100% full for both), with the 40% balance applying only to the custom cake. Payments are made via instant bank transfer and you upload your receipt on the order tracker.'
  },
  {
    id: 'faq_delivery',
    category: 'Delivery & Logistics',
    question: 'How does delivery work?',
    answer: 'We dispatch via climate-aware temperature-safe courier services across our active studio delivery areas, or you can choose Bakery Studio Pickup. The courier fee depends on your destination and is either added to your invoice or settled directly with the courier upon arrival.'
  },
  {
    id: 'faq_tracking',
    category: 'Tracking & Communication',
    question: 'How do I track my order and message the baker?',
    answer: 'Use the Order ID you received upon placing your order (e.g. ORD-XXXX or MIMA-XXXX) on the Track Order page. You will see your live progress stepper, official specification PDF, payment confirmation, and a real-time messaging thread directly with Chef Mima.'
  },
  {
    id: 'faq_allergens',
    category: 'Allergens & Kitchen Standards',
    question: 'Do your treats contain allergens?',
    answer: 'Our artisan kitchen handles wheat/gluten, dairy milk, eggs, peanuts, and tree nuts (cashews, almonds). We take cross-contamination very seriously. Please specify any dietary restrictions or severe allergies in your special notes when placing an order.'
  }
];

export const CLIENT_REVIEWS: {
  author: string;
  location: string;
  date: string;
  title: string;
  rating: number;
  quote: string;
}[] = [];

export const INITIAL_REVIEWS: ReviewItem[] = [];
