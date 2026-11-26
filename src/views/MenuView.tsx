import React, { useState, useEffect } from 'react';
import { useBakery, getPlainCakePrice as calculatePlainPrice, getCakeLoafPrice as calculateCakeLoafPrice } from '../context/BakeryContext';
import { CardSkeleton } from '../components/SkeletonLoader';
import { MenuItem } from '../types';
import {
  BANANA_BREAD_FLAVORS,
  CAKE_SLICE_FLAVORS,
  CAKE_TUB_FLAVORS,
  CAKE_LOAF_SIZES,
  CAKE_LOAF_FLAVORS,
  PIE_PACKAGES,
  SMALL_CHOPS_SIZES,
  PEPPERED_PROTEIN_ITEMS,
  CAKE_FLAVORS,
  FROSTING_OPTIONS,
  REAL_COLOR_OPTIONS
} from '../data/initialData';
import cupcakeInspoImg from '../assets/images/cupcake_inspo_swirl_1794568159873.jpg';
import {
  ShoppingBag,
  Plus,
  Minus,
  Check,
  CheckCircle2,
  Filter,
  AlertTriangle,
  Layers,
  Trash2,
  XCircle,
  Sparkles,
  Upload,
  Info,
  X,
  Calendar,
  Star
} from 'lucide-react';
import {
  getBakedGoodsMaxedOutMessage,
  getBakedGoodsWindowStatus,
  getTodayOrderCounts
} from '../utils/orderGuards';
import { parseColorPalette, sanitizeColorString } from '../utils/colorParser';
import { compressInspoImages } from '../utils/imageUpload';
import { flavorMatchesBestPairing } from '../utils/cakeRules';
import {
  CatalogPhotoLightbox,
  CatalogPhotoThumb,
  EnlargedCatalogPhoto
} from '../components/CatalogPhotoThumb';
import {
  getFillingMediaKey,
  getMenuOptionMediaKey,
  getMenuProductMediaKey
} from '../utils/catalogMedia';
import { CakeFlavorOptionCard } from '../components/CakeFlavorOptionCard';

interface MenuViewProps {
  setCurrentTab: (tab: string) => void;
}

export const MenuView: React.FC<MenuViewProps> = ({ setCurrentTab }) => {
  const {
    menuItems,
    cakeFillings,
    customCakeAvailability,
    orders,
    blockedSlots,
    bookingLimits,
    addToCart,
    cart,
    cartTotal,
    isBakeryOpen,
    isFirestoreLoading,
    studioTaglines,
    catalogMedia,
    notify
  } = useBakery();
  const [enlargedPhoto, setEnlargedPhoto] = useState<EnlargedCatalogPhoto | null>(null);
  const bakedGoodsWindow = getBakedGoodsWindowStatus();
  const todayCounts = React.useMemo(
    () => getTodayOrderCounts(orders, blockedSlots, new Date(), bookingLimits),
    [orders, blockedSlots, bookingLimits]
  );
  const isBakedIntakeBlocked = todayCounts.isBakedGoodsIntakeBlocked;
  const isBasketDisabled = !isBakeryOpen || bakedGoodsWindow.isBlocked || isBakedIntakeBlocked;
  const bakedFilledMessage = getBakedGoodsMaxedOutMessage();
  const isWedOrLater = new Date().getDay() >= 3 && new Date().getDay() <= 6;
  const filledButtonLabel = isWedOrLater
    ? 'Cart Filled · Pre-Order Next Week'
    : 'Cart Filled · Pre-Order Tomorrow';
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const getItem = (id: string): MenuItem | undefined => menuItems.find((m) => m.id === id);

  const isProductAvailable = (item?: MenuItem): boolean => {
    if (!item) return true;
    return item.available && item.availability !== false;
  };

  const showToast = (
    msg: string,
    type: 'success' | 'info' | 'warning' = 'success',
    showBasketLink: boolean = false
  ) => {
    notify(msg, type, showBasketLink ? { label: 'View Basket', tab: 'cart' } : undefined);
  };

  const matchesSearch = (keywords: string): boolean => {
    if (!searchQuery.trim()) return true;
    return keywords.toLowerCase().includes(searchQuery.trim().toLowerCase());
  };

  // 1. MINI BANANA BREAD STATE
  const bbItem = getItem('item_mini_banana_bread');
  const isBbAvailable = isProductAvailable(bbItem);

  const bbAliasId = (fl: string): string => {
    const aliases: Record<string, string> = {
      'classic': 'classic',
      'oreo': 'oreo',
      'coconut': 'coconut',
      'white choco.': 'white_choco',
      'white chocolate': 'white_choco',
      'triple choco.': 'triple_choco',
      'triple chocolate': 'triple_choco',
      'mixed nuts': 'mixed_nuts'
    };
    return aliases[fl.toLowerCase()] || fl.toLowerCase().replace(/[^a-z0-9]/g, '_');
  };

  const liveBananaBreadFlavors = (
    bbItem?.flavorOptions
      ? bbItem.flavorOptions.map((fl) => {
          const id = bbAliasId(fl);
          const seed = BANANA_BREAD_FLAVORS.find((b) => b.id === id || b.name.toLowerCase() === fl.toLowerCase());
          const pricePerLoaf =
            bbItem.priceMatrix?.[id] ?? bbItem.priceMatrix?.[fl] ?? seed?.pricePerLoaf ?? 1500;
          return {
            id,
            name: fl,
            pricePerLoaf,
            desc:
              bbItem.flavorDescriptions?.[fl] ??
              bbItem.flavorDescriptions?.[id] ??
              seed?.desc ??
              'Freshly baked artisan mini banana bread loaf'
          };
        })
      : BANANA_BREAD_FLAVORS.map((b) => ({
          ...b,
          pricePerLoaf: bbItem?.priceMatrix?.[b.id] ?? b.pricePerLoaf,
          desc:
            bbItem?.flavorDescriptions?.[b.name] ??
            bbItem?.flavorDescriptions?.[b.id] ??
            b.desc
        }))
  );

  const [bbPackSize, setBbPackSize] = useState<number | null>(null);
  const [bbCounts, setBbCounts] = useState<Record<string, number>>({});

  const validBbIds = new Set(liveBananaBreadFlavors.map((f) => f.id));
  const totalBb = Object.entries(bbCounts)
    .filter(([id]) => validBbIds.has(id))
    .reduce((a, [, b]) => a + b, 0);
  const isBbComplete = bbPackSize !== null && totalBb === bbPackSize;
  const bbPrice = Object.entries(bbCounts).reduce((sum, [id, count]) => {
    const item = liveBananaBreadFlavors.find((f) => f.id === id);
    if (!item) return sum;
    return sum + item.pricePerLoaf * count;
  }, 0);

  const isBbFlavorAvailable = (flavorId: string, flavorName: string) => {
    if (!isBbAvailable) return false;
    if (bbItem?.optionAvailability?.[flavorId] === false) return false;
    if (bbItem?.optionAvailability?.[flavorName] === false) return false;
    return true;
  };

  const handleBbChange = (id: string, delta: number) => {
    if (bbPackSize === null) {
      showToast('Please select a pack size (4, 6, or 12) first.', 'info');
      return;
    }
    const cur = bbCounts[id] || 0;
    const next = cur + delta;
    if (next < 0) return;
    if (delta > 0 && totalBb >= bbPackSize) return;
    setBbCounts((prev) => ({ ...prev, [id]: next }));
  };

  const handleAddBananaBread = () => {
    if (isBasketDisabled) {
      showToast(
        !isBakeryOpen ? 'Bakery is currently closed.' : isBakedIntakeBlocked ? bakedFilledMessage : bakedGoodsWindow.reason,
        'warning'
      );
      return;
    }
    if (!isBbAvailable) {
      showToast('Mini Banana Bread is currently unavailable / out of stock.', 'warning');
      return;
    }
    if (!bbPackSize || !isBbComplete) {
      showToast(
        bbPackSize ? `Please select exactly ${bbPackSize} mini loaves for this pack.` : 'Please select a pack size first.',
        'warning'
      );
      return;
    }
    const details = Object.entries(bbCounts)
      .filter(([id, c]) => c > 0 && validBbIds.has(id))
      .map(([id, c]) => {
        const item = liveBananaBreadFlavors.find((f) => f.id === id);
        return `${c}x ${item?.name}`;
      })
      .join(', ');

    addToCart({
      type: 'menu_item',
      name: 'Mini Banana Bread',
      category: 'Banana Bread',
      details: `Pack of ${bbPackSize} (${details})`,
      quantity: 1,
      unitPrice: bbPrice
    });
    showToast(`Added Mini Banana Bread (Pack of ${bbPackSize}) to basket!`, 'success', true);
  };

  // 2. GOURMET CUPCAKES STATE (Max 3 flavors: up to 2 included, 3rd flavor +₦2,000, optional filling extra)
  const cupcakeItem = getItem('item_cupcakes');
  const isCupcakesAvailable = isProductAvailable(cupcakeItem);
  const liveCupcakeFlavors = cupcakeItem?.flavorOptions ?? CAKE_FLAVORS;

  const [cupcakeSize, setCupcakeSize] = useState<'Mini Size' | 'Big Size' | null>(null);
  const [cupcakePack, setCupcakePack] = useState<number | null>(null);
  const [selectedCupcakeFlavorsRaw, setSelectedCupcakeFlavors] = useState<string[]>([]);
  const selectedCupcakeFlavors = selectedCupcakeFlavorsRaw.filter((fl) => liveCupcakeFlavors.includes(fl));
  const [cupcakeFillings, setCupcakeFillings] = useState<string[]>([]);
  const [cupcakeFrosting, setCupcakeFrosting] = useState<string>('');
  const [cupcakeColorTheme, setCupcakeColorTheme] = useState<string>('');
  const [cupcakeInspoUploads, setCupcakeInspoUploads] = useState<string[]>([]);
  const [cupcakeExtraNotes, setCupcakeExtraNotes] = useState<string>('');

  const maxCupcakeFillings = selectedCupcakeFlavors.length >= 3 ? 2 : 1;
  const activeCupcakeFillings = cupcakeFillings.slice(0, maxCupcakeFillings);

  const isCupcakeSizeAvailable = (size: string) => {
    if (!isCupcakesAvailable) return false;
    return cupcakeItem?.sizeAvailability?.[size] !== false;
  };

  const isCupcakeFlavorAvailable = (fl: string) => {
    if (!isCupcakesAvailable) return false;
    return cupcakeItem?.optionAvailability?.[fl] !== false;
  };

  const isCupcakeFrostingAvailable = (fr: string) => {
    if (!isCupcakesAvailable) return false;
    return (
      customCakeAvailability.frostingAvailability?.[fr] !== false &&
      cupcakeItem?.optionAvailability?.[`frosting_${fr}`] !== false &&
      cupcakeItem?.optionAvailability?.[fr] !== false
    );
  };

  useEffect(() => {
    if (cupcakeFrosting && !isCupcakeFrostingAvailable(cupcakeFrosting)) {
      setCupcakeFrosting('');
    }
  }, [cupcakeFrosting, isCupcakesAvailable, cupcakeItem?.optionAvailability, customCakeAvailability.frostingAvailability]);

  const toggleCupcakeFlavor = (fl: string) => {
    if (selectedCupcakeFlavors.includes(fl)) {
      const nextFlavors = selectedCupcakeFlavors.filter((f) => f !== fl);
      setSelectedCupcakeFlavors(nextFlavors);
      const nextMaxFillings = nextFlavors.length >= 3 ? 2 : 1;
      setCupcakeFillings((prev) => prev.slice(0, nextMaxFillings));
    } else {
      if (selectedCupcakeFlavors.length >= 3) {
        showToast(
          `Maximum of 3 cupcake flavors per pack (up to 2 included, 3rd adds +₦${thirdFlavorFeeSetting.toLocaleString()}).`,
          'warning'
        );
        return;
      }
      setSelectedCupcakeFlavors([...selectedCupcakeFlavors, fl]);
    }
  };

  const toggleCupcakeFilling = (fId: string) => {
    const fObj = cakeFillings.find((f) => f.id === fId);
    if (fObj?.available === false) return;
    if (activeCupcakeFillings.includes(fId)) {
      setCupcakeFillings(activeCupcakeFillings.filter((id) => id !== fId));
    } else {
      if (activeCupcakeFillings.length >= maxCupcakeFillings) {
        showToast(
          selectedCupcakeFlavors.length >= 3
            ? 'You can pick up to 2 fillings for 3 cupcake flavors.'
            : `1–2 cupcake flavors allow 1 filling pick. Pick a 3rd flavor to unlock 2 fillings.`,
          'warning'
        );
        return;
      }
      setCupcakeFillings([...activeCupcakeFillings, fId]);
    }
  };

  const getCupcakeBasePrice = () => {
    if (!cupcakeSize || !cupcakePack) return 0;
    if (cupcakeSize === 'Mini Size') {
      return cupcakePack === 12
        ? (cupcakeItem?.priceMatrix?.['Mini Size · 12'] ?? 8500)
        : (cupcakeItem?.priceMatrix?.['Mini Size · 6'] ?? cupcakeItem?.priceMatrix?.['Mini Size'] ?? 4500);
    }
    return cupcakePack === 12
      ? (cupcakeItem?.priceMatrix?.['Big Size · 12'] ?? 14000)
      : (cupcakeItem?.priceMatrix?.['Big Size · 6'] ?? cupcakeItem?.priceMatrix?.['Big Size'] ?? 7500);
  };

  const thirdFlavorFeeSetting = Math.max(0, cupcakeItem?.priceMatrix?.['third_flavor_fee'] ?? 2000);
  const cupcakeThirdFlavorFee = selectedCupcakeFlavors.length === 3 ? thirdFlavorFeeSetting : 0;
  const selectedCupcakeFillingObjs = activeCupcakeFillings
    .map((id) => cakeFillings.find((f) => f.id === id))
    .filter((f): f is NonNullable<typeof f> => Boolean(f));
  const cupcakeFillingCost = selectedCupcakeFillingObjs.reduce(
    (sum, f) => sum + Math.round((f.price || 1500) * ((cupcakePack || 6) / 6)),
    0
  );
  const getCupcakeFrostingFee = (fr: string): number =>
    fr
      ? (cupcakeItem?.priceMatrix?.[`frosting_${fr}`] ??
          customCakeAvailability.frostingPrices?.[fr] ??
          0)
      : 0;

  const cupcakeFrostingFee = cupcakeFrosting ? getCupcakeFrostingFee(cupcakeFrosting) : 0;

  const isCupcakeSelectionComplete =
    cupcakeSize !== null &&
    cupcakePack !== null &&
    selectedCupcakeFlavors.length > 0 &&
    cupcakeFrosting !== '' &&
    isCupcakeFrostingAvailable(cupcakeFrosting);
  const cupcakeTotalPrice =
    cupcakeSize && cupcakePack
      ? getCupcakeBasePrice() +
        cupcakeThirdFlavorFee +
        cupcakeFillingCost +
        cupcakeFrostingFee
      : 0;

  const handleCupcakeInspoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const next = await compressInspoImages(files, cupcakeInspoUploads, 5);
    setCupcakeInspoUploads(next);
    e.target.value = '';
  };

  const handleAddCupcakes = () => {
    if (isBasketDisabled) {
      showToast(
        !isBakeryOpen ? 'Bakery is currently closed.' : isBakedIntakeBlocked ? bakedFilledMessage : bakedGoodsWindow.reason,
        'warning'
      );
      return;
    }
    if (!isCupcakesAvailable) {
      showToast('Gourmet Cupcakes are currently unavailable / out of stock.', 'warning');
      return;
    }
    if (!cupcakeSize || !cupcakePack) {
      showToast('Please select both Cupcake Size (Mini/Big) and Pack Size (6/12).', 'warning');
      return;
    }
    if (!isCupcakeSizeAvailable(cupcakeSize)) {
      showToast(`${cupcakeSize} is currently out of stock.`, 'warning');
      return;
    }
    if (selectedCupcakeFlavors.length === 0) {
      showToast('Please select at least 1 cupcake flavor.', 'warning');
      return;
    }
    if (!cupcakeFrosting) {
      showToast('Please choose your preferred cupcake frosting (American Buttercream or Whipped Cream).', 'warning');
      return;
    }
    if (!isCupcakeFrostingAvailable(cupcakeFrosting)) {
      showToast(`${cupcakeFrosting} frosting is currently marked Not available.`, 'warning');
      return;
    }

    const fillName =
      selectedCupcakeFillingObjs.length === 0
        ? 'Unfilled'
        : `${selectedCupcakeFillingObjs.map((f) => f.name).join(' + ')} (+₦${cupcakeFillingCost.toLocaleString()})`;
    const cleanCupcakeColorTheme = sanitizeColorString(cupcakeColorTheme);
    const colorThemeNote = cleanCupcakeColorTheme ? ` · Color Theme: ${cleanCupcakeColorTheme}` : '';
    const extraFeeNote = cupcakeExtraNotes.trim() ? ` · Extra Custom Requests: "${cupcakeExtraNotes.trim()}" (extra fees confirmed by baker)` : '';
    const details = `${cupcakeSize} · Pack of ${cupcakePack} · Flavors (${selectedCupcakeFlavors.length}): ${selectedCupcakeFlavors.join(', ')}${cupcakeThirdFlavorFee > 0 ? ` (Includes +₦${cupcakeThirdFlavorFee.toLocaleString()} 3rd flavor fee)` : ''} · Fillings (${selectedCupcakeFillingObjs.length}/${maxCupcakeFillings}): ${fillName} · Frosting: ${cupcakeFrosting}${cupcakeFrostingFee > 0 ? ` (+₦${cupcakeFrostingFee.toLocaleString()})` : ''}${colorThemeNote}${extraFeeNote}`;

    const fillingFactor = cupcakePack >= 12 ? Math.round(cupcakePack / 6) : 1;
    const fillingMeta = selectedCupcakeFillingObjs.map((f) => {
      const unitAmt = f.price || 1500;
      const totalAmt = Math.round(unitAmt * ((cupcakePack || 6) / 6));
      return {
        name: f.name,
        quantity: fillingFactor,
        unitAmount: unitAmt,
        totalAmount: totalAmt
      };
    });

    const cupcakeExtras: { name: string; amount?: number; note?: string }[] = [];
    if (cupcakeFrostingFee > 0) {
      cupcakeExtras.push({ name: `Frosting (${cupcakeFrosting})`, amount: cupcakeFrostingFee });
    }
    if (cupcakeExtraNotes.trim()) {
      cupcakeExtras.push({ name: 'Custom Request Note', note: cupcakeExtraNotes.trim() });
    }

    addToCart({
      type: 'menu_item',
      name: 'Gourmet Cupcakes',
      category: 'Cupcakes',
      details,
      quantity: 1,
      unitPrice: cupcakeTotalPrice,
      inspoImageUrl: cupcakeInspoUploads[0] || undefined,
      inspoImageUrls: cupcakeInspoUploads.length > 0 ? cupcakeInspoUploads : undefined,
      invoiceMeta: {
        baseDescription: `${cupcakeSize} – Pack of ${cupcakePack}`,
        baseUnitAmount: getCupcakeBasePrice(),
        flavors: selectedCupcakeFlavors.map((fl, idx) => ({
          name: fl,
          extraAmount: 0,
          isThirdFlavor: idx === 2 && cupcakeThirdFlavorFee > 0
        })),
        thirdFlavorFee: cupcakeThirdFlavorFee,
        fillings: fillingMeta,
        extras: cupcakeExtras,
        frosting: cupcakeFrosting,
        colorTheme: cleanCupcakeColorTheme || undefined
      }
    });
    showToast(`Added Gourmet Cupcakes (${cupcakeSize} · Pack of ${cupcakePack}) to basket!`, 'success', true);
  };

  // 3. CAKE SLICES STATE
  const slicesItem = getItem('item_cake_slices');
  const isSlicesAvailable = isProductAvailable(slicesItem);

  const sliceAliasId = (fl: string): string => {
    const aliases: Record<string, string> = {
      'chocolate slice': 'choco_slice',
      'red velvet slice': 'red_velvet_slice',
      'cookies n cream slice': 'cookies_cream_slice'
    };
    return aliases[fl.toLowerCase()] || fl.toLowerCase().replace(/[^a-z0-9]/g, '_');
  };

  const liveSliceFlavors = (
    slicesItem?.flavorOptions
      ? slicesItem.flavorOptions.map((fl) => {
          const id = sliceAliasId(fl);
          const seed = CAKE_SLICE_FLAVORS.find((s) => s.id === id || s.name.toLowerCase() === fl.toLowerCase());
          const price = slicesItem.priceMatrix?.[id] ?? slicesItem.priceMatrix?.[fl] ?? seed?.price ?? 2800;
          return {
            id,
            name: fl,
            price,
            desc:
              slicesItem.flavorDescriptions?.[fl] ??
              slicesItem.flavorDescriptions?.[id] ??
              seed?.desc ??
              'Moist layered sponge slice with silky whipped cream'
          };
        })
      : CAKE_SLICE_FLAVORS.map((s) => ({
          ...s,
          price: slicesItem?.priceMatrix?.[s.id] ?? s.price,
          desc:
            slicesItem?.flavorDescriptions?.[s.name] ??
            slicesItem?.flavorDescriptions?.[s.id] ??
            s.desc
        }))
  );

  const [sliceCounts, setSliceCounts] = useState<Record<string, number>>({});

  const isSliceFlavorAvailable = (id: string, name: string) => {
    if (!isSlicesAvailable) return false;
    if (slicesItem?.optionAvailability?.[id] === false) return false;
    if (slicesItem?.optionAvailability?.[name] === false) return false;
    return true;
  };

  const validSliceIds = new Set(liveSliceFlavors.map((s) => s.id));
  const totalSlices = Object.entries(sliceCounts)
    .filter(([id]) => validSliceIds.has(id))
    .reduce((a, [, b]) => a + b, 0);
  const totalSlicesPrice = Object.entries(sliceCounts).reduce((sum, [id, count]) => {
    const item = liveSliceFlavors.find((s) => s.id === id);
    if (!item) return sum;
    return sum + item.price * count;
  }, 0);

  const handleSliceChange = (id: string, delta: number) => {
    const cur = sliceCounts[id] || 0;
    const next = cur + delta;
    if (next < 0) return;
    setSliceCounts((prev) => ({ ...prev, [id]: next }));
  };

  const handleAddCakeSlices = () => {
    if (isBasketDisabled) {
      showToast(
        !isBakeryOpen ? 'Bakery is currently closed.' : isBakedIntakeBlocked ? bakedFilledMessage : bakedGoodsWindow.reason,
        'warning'
      );
      return;
    }
    if (!isSlicesAvailable) {
      showToast('Cake Slices are currently unavailable / out of stock.', 'warning');
      return;
    }
    if (totalSlices === 0) {
      showToast('Please select at least 1 cake slice.', 'warning');
      return;
    }
    const breakdown = Object.entries(sliceCounts)
      .filter(([id, c]) => c > 0 && validSliceIds.has(id))
      .map(([id, c]) => {
        const item = liveSliceFlavors.find((s) => s.id === id);
        return `${c}x ${item?.name}`;
      })
      .join(', ');

    addToCart({
      type: 'menu_item',
      name: 'Mixed Cake Slices',
      category: 'Cakes by the slice',
      details: `${totalSlices} slice(s): ${breakdown} · Frosting: Whipped Cream`,
      quantity: 1,
      unitPrice: totalSlicesPrice
    });
    showToast(`Added ${totalSlices} Cake Slice(s) to basket!`, 'success', true);
  };

  // 4. CAKE TUBS STATE
  const tubsItem = getItem('item_cake_tubs');
  const isTubsAvailable = isProductAvailable(tubsItem);

  const tubAliasId = (fl: string): string => {
    const aliases: Record<string, string> = {
      'chocolate tub': 'choco_tub',
      'red velvet tub': 'red_velvet_tub',
      'cookies n cream tub': 'cookies_cream_tub'
    };
    return aliases[fl.toLowerCase()] || fl.toLowerCase().replace(/[^a-z0-9]/g, '_');
  };

  const liveTubFlavors = (
    tubsItem?.flavorOptions
      ? tubsItem.flavorOptions.map((fl) => {
          const id = tubAliasId(fl);
          const seed = CAKE_TUB_FLAVORS.find((t) => t.id === id || t.name.toLowerCase() === fl.toLowerCase());
          const price = tubsItem.priceMatrix?.[id] ?? tubsItem.priceMatrix?.[fl] ?? seed?.price ?? 3500;
          return {
            id,
            name: fl,
            price,
            desc:
              tubsItem.flavorDescriptions?.[fl] ??
              tubsItem.flavorDescriptions?.[id] ??
              seed?.desc ??
              'Decadent sponge dessert tub layered with whipped cream'
          };
        })
      : CAKE_TUB_FLAVORS.map((t) => ({
          ...t,
          price: tubsItem?.priceMatrix?.[t.id] ?? t.price,
          desc:
            tubsItem?.flavorDescriptions?.[t.name] ??
            tubsItem?.flavorDescriptions?.[t.id] ??
            t.desc
        }))
  );

  const [tubCounts, setTubCounts] = useState<Record<string, number>>({});

  const isTubFlavorAvailable = (id: string, name: string) => {
    if (!isTubsAvailable) return false;
    if (tubsItem?.optionAvailability?.[id] === false) return false;
    if (tubsItem?.optionAvailability?.[name] === false) return false;
    return true;
  };

  const validTubIds = new Set(liveTubFlavors.map((t) => t.id));
  const totalTubs = Object.entries(tubCounts)
    .filter(([id]) => validTubIds.has(id))
    .reduce((a, [, b]) => a + b, 0);
  const totalTubsPrice = Object.entries(tubCounts).reduce((sum, [id, count]) => {
    const item = liveTubFlavors.find((t) => t.id === id);
    if (!item) return sum;
    return sum + item.price * count;
  }, 0);

  const handleTubChange = (id: string, delta: number) => {
    const cur = tubCounts[id] || 0;
    const next = cur + delta;
    if (next < 0) return;
    setTubCounts((prev) => ({ ...prev, [id]: next }));
  };

  const handleAddCakeTubs = () => {
    if (isBasketDisabled) {
      showToast(
        !isBakeryOpen ? 'Bakery is currently closed.' : isBakedIntakeBlocked ? bakedFilledMessage : bakedGoodsWindow.reason,
        'warning'
      );
      return;
    }
    if (!isTubsAvailable) {
      showToast('Cake Tubs are currently unavailable / out of stock.', 'warning');
      return;
    }
    if (totalTubs === 0) {
      showToast('Please select at least 1 cake tub.', 'warning');
      return;
    }
    const breakdown = Object.entries(tubCounts)
      .filter(([id, c]) => c > 0 && validTubIds.has(id))
      .map(([id, c]) => {
        const item = liveTubFlavors.find((t) => t.id === id);
        return `${c}x ${item?.name}`;
      })
      .join(', ');

    addToCart({
      type: 'menu_item',
      name: 'Artisan Cake Tubs',
      category: 'Cakes by the slice',
      details: `${totalTubs} dessert tub(s): ${breakdown} · Frosting: Whipped Cream`,
      quantity: 1,
      unitPrice: totalTubsPrice
    });
    showToast(`Added ${totalTubs} Cake Tub(s) to basket!`, 'success', true);
  };

  // 5. CHIN CHIN STATE
  const chinChinItem = getItem('item_chin_chin');
  const isChinChinAvailable = isProductAvailable(chinChinItem);

  const isChinChinPackAvailable = isChinChinAvailable && chinChinItem?.sizeAvailability?.['Pack'] !== false;
  const isChinChinBottleAvailable = isChinChinAvailable && chinChinItem?.sizeAvailability?.['Bottle'] !== false;

  const packUnitPrice = chinChinItem?.priceMatrix?.['Pack'] ?? 1500;
  const bottleUnitPrice = chinChinItem?.priceMatrix?.['Bottle'] ?? 4000;

  const [chinChinPackCount, setChinChinPackCount] = useState<number>(0);
  const [chinChinBottleCount, setChinChinBottleCount] = useState<number>(0);
  const chinChinTotal = chinChinPackCount * packUnitPrice + chinChinBottleCount * bottleUnitPrice;

  const handleAddChinChin = () => {
    if (isBasketDisabled) {
      showToast(
        !isBakeryOpen ? 'Bakery is currently closed.' : isBakedIntakeBlocked ? bakedFilledMessage : bakedGoodsWindow.reason,
        'warning'
      );
      return;
    }
    if (!isChinChinAvailable) {
      showToast('Chin Chin is currently unavailable / out of stock.', 'warning');
      return;
    }
    if (chinChinPackCount === 0 && chinChinBottleCount === 0) {
      showToast('Please select at least 1 sachet or bottle of chin chin.', 'warning');
      return;
    }

    if (chinChinPackCount > 0) {
      addToCart({
        type: 'menu_item',
        name: 'Crunchy Artisan Chin Chin (Sachet)',
        category: 'Snacks',
        details: 'Sealed snack sachet pack',
        quantity: chinChinPackCount,
        unitPrice: packUnitPrice
      });
    }

    if (chinChinBottleCount > 0) {
      addToCart({
        type: 'menu_item',
        name: 'Crunchy Artisan Chin Chin (Bottle)',
        category: 'Snacks',
        details: 'Airtight gift pantry bottle',
        quantity: chinChinBottleCount,
        unitPrice: bottleUnitPrice
      });
    }
    showToast('Added Chin Chin to basket!', 'success', true);
  };

  // 6. MINI PIES STATE (Distinct Meatpie 6/12, Chicken Pie 6/12, and Duo Combo 10)
  const piesItem = getItem('item_mini_pies');
  const isPiesAvailable = isProductAvailable(piesItem);

  const isPieTypeAvailable = (type: string) => {
    if (!isPiesAvailable) return false;
    if (type === 'meat') {
      return piesItem?.optionAvailability?.['meat_pie'] !== false && piesItem?.optionAvailability?.['Mini Meatpie'] !== false;
    }
    if (type === 'chicken') {
      return piesItem?.optionAvailability?.['chicken_pie'] !== false && piesItem?.optionAvailability?.['Mini Chicken Pie'] !== false;
    }
    if (type === 'combo') {
      return (
        piesItem?.optionAvailability?.['combo_10'] !== false &&
        piesItem?.optionAvailability?.['meat_pie'] !== false &&
        piesItem?.optionAvailability?.['chicken_pie'] !== false
      );
    }
    return true;
  };

  const getPieOptionPrice = (type: string, packSize: number, fallbackPrice: number): number => {
    if (!piesItem?.priceMatrix) return fallbackPrice;
    if (type === 'meat') {
      return packSize === 12
        ? (piesItem.priceMatrix['meat_pie_12'] ?? fallbackPrice)
        : (piesItem.priceMatrix['meat_pie_6'] ?? fallbackPrice);
    }
    if (type === 'chicken') {
      return packSize === 12
        ? (piesItem.priceMatrix['chicken_pie_12'] ?? fallbackPrice)
        : (piesItem.priceMatrix['chicken_pie_6'] ?? fallbackPrice);
    }
    return piesItem.priceMatrix['pie_combo_10'] ?? fallbackPrice;
  };

  const handleAddPiePackage = (pkgName: string, label: string, packSize: number, price: number, type: string) => {
    if (isBasketDisabled) {
      showToast(
        !isBakeryOpen ? 'Bakery is currently closed.' : isBakedIntakeBlocked ? bakedFilledMessage : bakedGoodsWindow.reason,
        'warning'
      );
      return;
    }
    if (!isPiesAvailable || !isPieTypeAvailable(type)) {
      showToast(`${pkgName} is currently unavailable / out of stock.`, 'warning');
      return;
    }
    addToCart({
      type: 'menu_item',
      name: pkgName,
      category: 'Snacks',
      details: `${label} · Pack of ${packSize}`,
      quantity: 1,
      unitPrice: price
    });
    showToast(`Added ${label} to basket!`, 'success', true);
  };

  // 7. SMALL CHOPS STATE
  const smallChopsItem = getItem('item_small_chops');
  const isSmallChopsAvailable = isProductAvailable(smallChopsItem);

  const [smallChopsCounts, setSmallChopsCounts] = useState<Record<string, number>>({});

  const isSmallChopsSizeAvailable = (id: string, name: string) => {
    if (!isSmallChopsAvailable) return false;
    if (smallChopsItem?.sizeAvailability?.[id] === false) return false;
    if (smallChopsItem?.sizeAvailability?.[name] === false) return false;
    return true;
  };

  const totalSmallChopsCount = Object.values(smallChopsCounts).reduce((a, b) => a + b, 0);
  const totalSmallChopsPrice = Object.entries(smallChopsCounts).reduce((sum, [id, count]) => {
    const item = SMALL_CHOPS_SIZES.find((s) => s.id === id);
    const livePrice = item ? (smallChopsItem?.priceMatrix?.[item.name] ?? item.price) : 0;
    return sum + livePrice * count;
  }, 0);

  const handleSmallChopsChange = (id: string, delta: number) => {
    const cur = smallChopsCounts[id] || 0;
    const next = cur + delta;
    if (next < 0) return;
    setSmallChopsCounts((prev) => ({ ...prev, [id]: next }));
  };

  const handleAddSmallChops = () => {
    if (isBasketDisabled) {
      showToast(
        !isBakeryOpen ? 'Bakery is currently closed.' : isBakedIntakeBlocked ? bakedFilledMessage : bakedGoodsWindow.reason,
        'warning'
      );
      return;
    }
    if (!isSmallChopsAvailable) {
      showToast('Small Chops Platters are currently unavailable / out of stock.', 'warning');
      return;
    }
    if (totalSmallChopsCount === 0) {
      showToast('Please select at least 1 small chops platter.', 'warning');
      return;
    }
    const breakdown = Object.entries(smallChopsCounts)
      .filter(([, c]) => c > 0)
      .map(([id, c]) => {
        const item = SMALL_CHOPS_SIZES.find((s) => s.id === id);
        return `${c}x ${item?.name}`;
      })
      .join(', ');

    addToCart({
      type: 'menu_item',
      name: 'Artisan Small Chops Platters',
      category: 'Small Chops & Protein',
      details: breakdown,
      quantity: 1,
      unitPrice: totalSmallChopsPrice
    });
    showToast('Added Small Chops to basket!', 'success', true);
  };

  // 8. PEPPERED PROTEIN STATE
  const proteinItem = getItem('item_peppered_protein');
  const isProteinAvailable = isProductAvailable(proteinItem);

  const isProteinSizeAvailable = (sz: string) => {
    if (!isProteinAvailable) return false;
    return proteinItem?.sizeAvailability?.[sz] !== false;
  };

  const [proteinSize, setProteinSize] = useState<'midi' | 'tray' | null>(null);
  const [proteinCounts, setProteinCounts] = useState<Record<string, number>>({});

  const isProteinItemAvailable = (id: string, name: string) => {
    if (!isProteinAvailable) return false;
    if (proteinItem?.optionAvailability?.[id] === false) return false;
    if (proteinItem?.optionAvailability?.[name] === false) return false;
    return true;
  };

  const getProteinLivePrice = (id: string, sz: 'midi' | 'tray', fallback: number): number =>
    proteinItem?.priceMatrix?.[`${id}_${sz}`] ?? fallback;

  const totalProteins = Object.values(proteinCounts).reduce((a, b) => a + b, 0);
  const totalProteinPrice =
    proteinSize === null
      ? 0
      : Object.entries(proteinCounts).reduce((sum, [id, count]) => {
          const item = PEPPERED_PROTEIN_ITEMS.find((p) => p.id === id);
          if (!item) return sum;
          const fallback = proteinSize === 'midi' ? item.midiPrice : item.trayPrice;
          const price = getProteinLivePrice(item.id, proteinSize, fallback);
          return sum + price * count;
        }, 0);

  const handleProteinChange = (id: string, delta: number) => {
    if (!proteinSize) {
      showToast('Please pick MIDI or TRAY portion size first.', 'info');
      return;
    }
    const cur = proteinCounts[id] || 0;
    const next = cur + delta;
    if (next < 0) return;
    setProteinCounts((prev) => ({ ...prev, [id]: next }));
  };

  const handleAddProtein = () => {
    if (isBasketDisabled) {
      showToast(
        !isBakeryOpen ? 'Bakery is currently closed.' : isBakedIntakeBlocked ? bakedFilledMessage : bakedGoodsWindow.reason,
        'warning'
      );
      return;
    }
    if (!isProteinAvailable) {
      showToast('Peppered Protein Selection is currently unavailable / out of stock.', 'warning');
      return;
    }
    if (!proteinSize) {
      showToast('Please select a portion size (MIDI or TRAY) first.', 'warning');
      return;
    }
    if (!isProteinSizeAvailable(proteinSize)) {
      showToast(`${proteinSize.toUpperCase()} portion size is currently out of stock.`, 'warning');
      return;
    }
    if (totalProteins === 0) {
      showToast('Please select at least 1 peppered protein order.', 'warning');
      return;
    }
    const breakdown = Object.entries(proteinCounts)
      .filter(([, c]) => c > 0)
      .map(([id, c]) => {
        const item = PEPPERED_PROTEIN_ITEMS.find((p) => p.id === id);
        return `${c}x ${item?.name} (${proteinSize.toUpperCase()})`;
      })
      .join(', ');

    addToCart({
      type: 'menu_item',
      name: 'Peppered Protein Selection',
      category: 'Small Chops & Protein',
      details: `${proteinSize.toUpperCase()} Portions: ${breakdown}`,
      quantity: 1,
      unitPrice: totalProteinPrice
    });
    showToast('Added Peppered Protein to basket!', 'success', true);
  };

  // 9. PLAIN CAKES MULTI-ORDER BUILDER (Strictly ONE flavor per cake, up to 6 cakes per batch, zero pre-picks)
  const plainCakesItem = getItem('item_plain_cakes');
  const isPlainCakesAvailable = isProductAvailable(plainCakesItem);
  const livePlainFlavors = plainCakesItem?.flavorOptions ?? CAKE_FLAVORS;

  interface BuiltPlainCake {
    id: string;
    shape: 'Circle' | 'Square';
    inches: number;
    flavor: string;
    fillings: string[];
    price: number;
  }

  const [plainShape, setPlainShape] = useState<'Circle' | 'Square' | null>(null);
  const [plainInches, setPlainInches] = useState<number | null>(null);
  const [plainFlavorRaw, setPlainFlavor] = useState<string>('');
  const plainFlavor = livePlainFlavors.includes(plainFlavorRaw) ? plainFlavorRaw : '';
  const [plainFillings, setPlainFillings] = useState<string[]>([]);
  const [builtPlainCakes, setBuiltPlainCakes] = useState<BuiltPlainCake[]>([]);

  // Custom added product flavor selection state
  const [customFlavorSelections, setCustomFlavorSelections] = useState<Record<string, string>>({});

  const isPlainFlavorAvailable = (fl: string) => {
    if (!isPlainCakesAvailable) return false;
    return plainCakesItem?.optionAvailability?.[fl] !== false;
  };

  const isInchAvailable = (inch: number) => {
    if (!isPlainCakesAvailable) return false;
    return plainCakesItem?.sizeAvailability?.[String(inch)] !== false;
  };

  const togglePlainFilling = (fId: string) => {
    const fObj = cakeFillings.find((x) => x.id === fId);
    if (fObj?.available === false) return;
    if (plainFillings.includes(fId)) {
      setPlainFillings([]);
    } else {
      setPlainFillings([fId]);
    }
  };

  const getPlainCakeLivePrice = (inches: number, flavor: string, shape: 'Circle' | 'Square'): number => {
    const matrixKey = `${shape} · ${inches} · ${flavor}`;
    if (plainCakesItem?.priceMatrix?.[matrixKey] !== undefined) {
      return plainCakesItem.priceMatrix[matrixKey];
    }
    const base8Key = `Circle · 8 · ${flavor}`;
    if (plainCakesItem?.priceMatrix?.[base8Key] !== undefined) {
      const diff = calculatePlainPrice(inches, 'Vanilla', shape) - calculatePlainPrice(8, 'Vanilla', 'Circle');
      return Math.max(0, plainCakesItem.priceMatrix[base8Key] + diff);
    }
    return calculatePlainPrice(inches, flavor || 'Vanilla', shape);
  };

  const isPlainCakeCurrentComplete = plainShape !== null && plainInches !== null && plainFlavor !== '';
  const calculateCurrentPlainCakePrice = () => {
    if (!plainShape || !plainInches || !plainFlavor) return 0;
    const base = getPlainCakeLivePrice(plainInches, plainFlavor, plainShape);
    const fillingsFee = plainFillings.reduce((sum, id) => {
      const fObj = cakeFillings.find((x) => x.id === id);
      return sum + (fObj?.price || 1500);
    }, 0);
    return base + fillingsFee;
  };

  const currentPlainCakePrice = calculateCurrentPlainCakePrice();

  const handleAddCurrentPlainCakeToBatch = () => {
    if (!isPlainCakesAvailable) {
      showToast('Plain Cakes are currently unavailable / out of stock.', 'warning');
      return;
    }
    if (!plainShape || !plainInches || !plainFlavor) {
      showToast('Please choose Shape, Size (Inches), and Cake Flavor first.', 'warning');
      return;
    }
    if (!isPlainFlavorAvailable(plainFlavor)) {
      showToast(`${plainFlavor} flavor is currently out of stock.`, 'warning');
      return;
    }
    if (!isInchAvailable(plainInches)) {
      showToast(`${plainInches}" size is currently out of stock.`, 'warning');
      return;
    }
    if (builtPlainCakes.length >= 6) {
      showToast('Maximum 6 plain cakes per batch. Add current batch to basket or remove one.', 'warning');
      return;
    }
    const newCake: BuiltPlainCake = {
      id: 'plain_' + Date.now(),
      shape: plainShape,
      inches: plainInches,
      flavor: plainFlavor,
      fillings: [...plainFillings],
      price: currentPlainCakePrice
    };
    setBuiltPlainCakes([...builtPlainCakes, newCake]);
    showToast(`Added ${plainShape} ${plainInches}" (${plainFlavor}) cake to batch!`);
  };

  const handleRemoveBuiltPlainCake = (id: string) => {
    setBuiltPlainCakes(builtPlainCakes.filter((c) => c.id !== id));
  };

  const handleCheckoutAllPlainCakes = () => {
    if (isBasketDisabled) {
      showToast(
        !isBakeryOpen ? 'Bakery is currently closed.' : isBakedIntakeBlocked ? bakedFilledMessage : bakedGoodsWindow.reason,
        'warning'
      );
      return;
    }
    if (!isPlainCakesAvailable) {
      showToast('Plain Cakes are currently unavailable / out of stock.', 'warning');
      return;
    }
    if (builtPlainCakes.length === 0) {
      if (!plainShape || !plainInches || !plainFlavor) {
        showToast('Please choose Shape, Size (Inches), and Cake Flavor first.', 'warning');
        return;
      }
      if (!isPlainFlavorAvailable(plainFlavor)) {
        showToast(`${plainFlavor} flavor is currently out of stock.`, 'warning');
        return;
      }
      if (!isInchAvailable(plainInches)) {
        showToast(`${plainInches}" size is currently out of stock.`, 'warning');
        return;
      }
      const fillingNames = plainFillings
        .slice(0, 1)
        .map((fId) => cakeFillings.find((x) => x.id === fId)?.name)
        .filter(Boolean)
        .join(', ');

      addToCart({
        type: 'menu_item',
        name: 'Plain Cake (Unfrosted)',
        category: 'Plain Cakes',
        details: `${plainShape} · ${plainInches}" · Flavor: ${plainFlavor} · Filling: ${fillingNames || 'None'} (No frosting)`,
        quantity: 1,
        unitPrice: currentPlainCakePrice
      });
      showToast(`Added Plain Cake (${plainShape} ${plainInches}" · ${plainFlavor}) to basket!`, 'success', true);
      return;
    }

    builtPlainCakes.forEach((c) => {
      const fillingNames = c.fillings
        .slice(0, 1)
        .map((fId) => cakeFillings.find((x) => x.id === fId)?.name)
        .filter(Boolean)
        .join(', ');

      addToCart({
        type: 'menu_item',
        name: 'Plain Cake (Unfrosted)',
        category: 'Plain Cakes',
        details: `${c.shape} · ${c.inches}" · Flavor: ${c.flavor} · Filling: ${fillingNames || 'None'} (No frosting)`,
        quantity: 1,
        unitPrice: c.price
      });
    });

    showToast(`Added ${builtPlainCakes.length} Plain Cake(s) to basket!`, 'success', true);
    setBuiltPlainCakes([]);
  };

  // 10. CAKE LOAF BUILDER (Sizes 6", 7", 8" + Flavor & Custom Flavor Live Price / Not Available)
  const cakeLoafItem = getItem('item_cake_loaf');
  const isCakeLoafProductAvailable = isProductAvailable(cakeLoafItem);
  const liveCakeLoafSizes = (
    cakeLoafItem?.inchesOptions && cakeLoafItem.inchesOptions.length > 0
      ? cakeLoafItem.inchesOptions
      : [...CAKE_LOAF_SIZES]
  );
  const liveCakeLoafFlavors = cakeLoafItem?.flavorOptions || CAKE_LOAF_FLAVORS;

  const [cakeLoafSize, setCakeLoafSize] = useState<number | null>(6);
  const [cakeLoafFlavorChoice, setCakeLoafFlavorChoice] = useState<string>('');
  const [cakeLoafCustomFlavor, setCakeLoafCustomFlavor] = useState<string>('');
  const [cakeLoafQty, setCakeLoafQty] = useState<number>(1);

  const isCakeLoafSizeAvailable = (sz: number): boolean => {
    if (!isCakeLoafProductAvailable) return false;
    return (
      cakeLoafItem?.sizeAvailability?.[String(sz)] !== false &&
      cakeLoafItem?.sizeAvailability?.[`Size ${sz}"`] !== false
    );
  };

  const findMatchedCakeLoafFlavor = (rawName: string): string | null => {
    const clean = rawName.trim().toLowerCase();
    if (!clean) return null;
    const direct = liveCakeLoafFlavors.find((f) => f.trim().toLowerCase() === clean);
    return direct || null;
  };

  const isCakeLoafFlavorOptionAvailable = (flavorName: string): boolean => {
    if (!isCakeLoafProductAvailable) return false;
    const slug = flavorName.toLowerCase().replace(/[^a-z0-9]/g, '_');
    return (
      cakeLoafItem?.optionAvailability?.[flavorName] !== false &&
      cakeLoafItem?.optionAvailability?.[slug] !== false
    );
  };

  const getCakeLoafUnitPriceForSize = (sz: number, matchedFlavor: string): number => {
    const comboKey = `${sz} · ${matchedFlavor}`;
    if (cakeLoafItem?.priceMatrix?.[comboKey] !== undefined) {
      return cakeLoafItem.priceMatrix[comboKey];
    }
    const base6Key = `6 · ${matchedFlavor}`;
    if (cakeLoafItem?.priceMatrix?.[base6Key] !== undefined) {
      const diff = calculateCakeLoafPrice(sz, 'Vanilla') - calculateCakeLoafPrice(6, 'Vanilla');
      return Math.max(0, cakeLoafItem.priceMatrix[base6Key] + diff);
    }
    return calculateCakeLoafPrice(sz, matchedFlavor);
  };

  const resolveCakeLoafCombo = (sz: number | null, rawFlavor: string) => {
    const trimmed = rawFlavor.trim();
    if (!trimmed) {
      return {
        hasFlavor: false,
        displayFlavor: '',
        matchedFlavor: null as string | null,
        available: false,
        price: 0
      };
    }
    const matched = findMatchedCakeLoafFlavor(trimmed);
    if (!matched) {
      return {
        hasFlavor: true,
        displayFlavor: trimmed,
        matchedFlavor: null as string | null,
        available: false,
        price: 0
      };
    }
    if (!isCakeLoafProductAvailable || !isCakeLoafFlavorOptionAvailable(matched)) {
      return {
        hasFlavor: true,
        displayFlavor: matched,
        matchedFlavor: matched,
        available: false,
        price: 0
      };
    }
    if (sz === null) {
      const anySizeAvailable = liveCakeLoafSizes.some((s) => {
        const comboKey = `${s} · ${matched}`;
        const comboAvail = cakeLoafItem?.optionAvailability?.[comboKey] !== false;
        return isCakeLoafSizeAvailable(s) && comboAvail && getCakeLoafUnitPriceForSize(s, matched) > 0;
      });
      return {
        hasFlavor: true,
        displayFlavor: matched,
        matchedFlavor: matched,
        available: anySizeAvailable,
        price: 0
      };
    }
    const comboKey = `${sz} · ${matched}`;
    const comboAvail = cakeLoafItem?.optionAvailability?.[comboKey] !== false;
    const sizeAvail = isCakeLoafSizeAvailable(sz);
    const price = getCakeLoafUnitPriceForSize(sz, matched);
    const available = sizeAvail && comboAvail && price > 0;
    return {
      hasFlavor: true,
      displayFlavor: matched,
      matchedFlavor: matched,
      available,
      price
    };
  };

  const activeCakeLoafFlavorInput =
    cakeLoafFlavorChoice === '__CUSTOM__' ? cakeLoafCustomFlavor : cakeLoafFlavorChoice;
  const cakeLoafSelection = resolveCakeLoafCombo(cakeLoafSize, activeCakeLoafFlavorInput);

  const handleAddCakeLoaf = () => {
    if (isBasketDisabled) {
      showToast(
        !isBakeryOpen ? 'Bakery is currently closed.' : isBakedIntakeBlocked ? bakedFilledMessage : bakedGoodsWindow.reason,
        'warning'
      );
      return;
    }
    if (!cakeLoafSize) {
      showToast('Please select a Cake Loaf size (Size 6, 7, or 8).', 'warning');
      return;
    }
    if (!cakeLoafSelection.hasFlavor) {
      showToast('Please pick a flavor or enter a custom flavor.', 'warning');
      return;
    }
    if (!cakeLoafSelection.available) {
      showToast(
        `${cakeLoafSelection.displayFlavor} (Size ${cakeLoafSize}") is currently Not available.`,
        'warning'
      );
      return;
    }
    addToCart({
      type: 'menu_item',
      name: 'Cake Loaf',
      category: 'Cake Loaves',
      details: `Size ${cakeLoafSize}" · Flavor: ${cakeLoafSelection.displayFlavor}${
        cakeLoafFlavorChoice === '__CUSTOM__' ? ' (Custom Selection)' : ''
      }`,
      quantity: cakeLoafQty,
      unitPrice: cakeLoafSelection.price
    });
    showToast(
      `Added ${cakeLoafQty}× Cake Loaf (Size ${cakeLoafSize}" · ${cakeLoafSelection.displayFlavor}) to basket!`,
      'success',
      true
    );
  };

  const customCats = Array.from(
    new Set(menuItems.filter((m) => m.id.startsWith('item_custom_')).map((m) => m.category))
  );
  const categories = Array.from(
    new Set([
      'All',
      'Banana Bread',
      'Cupcakes',
      'Cakes by the slice',
      'Snacks',
      'Small Chops & Protein',
      'Plain Cakes',
      'Cake Loaves',
      ...customCats
    ])
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      {/* Header Banner */}
      <div className="text-center max-w-3xl mx-auto space-y-3">
        <span className="text-xs uppercase tracking-[0.25em] font-mono text-[#4D0E13] font-semibold bg-[#F6EFEA] px-3.5 py-1 rounded-full border border-[#C8A49F]">
          Pre-Orders: Mon–Wed · Delivery: Thu – Sat Evening
        </span>
        <h1 className="text-4xl sm:text-6xl font-serif font-bold text-[#2D161A]">
          Bakehouse Treats &amp; Finger Foods
        </h1>
        <p className="text-sm sm:text-base text-[#735659] leading-relaxed">
          Fresh oven pre-orders open Monday–Wednesday for Thursday–Saturday evening delivery with limited daily slots.
        </p>
      </div>

      {/* Bakery Closed / Baked Goods Auto-Block Alert Banners */}
      {!isBakeryOpen && (
        <div className="rounded-2xl bg-[#F6EFEA] border border-[#C8A49F] p-4 text-[#34080C] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-xs sm:text-sm">
            <AlertTriangle className="w-5 h-5 text-[#4D0E13] shrink-0" />
            <div>
              <strong>Bakery is currently closed for new orders.</strong>
              <p className="text-xs text-[#735659]">
                You are welcome to browse our flavors and prices. Online ordering and checkout will resume during regular baking hours.
              </p>
            </div>
          </div>
        </div>
      )}

      {isBakeryOpen && (isBakedIntakeBlocked || bakedGoodsWindow.isBlocked) && (
        <div className="rounded-3xl bg-[#34080C] text-white p-6 border-2 border-[#C8A49F] shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 text-xs sm:text-sm">
            <Calendar className="w-6 h-6 text-[#C8A49F] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#C8A49F] block">
                {isBakedIntakeBlocked
                  ? 'Limited Pre-Order Slots Filled'
                  : `${bakedGoodsWindow.currentDay} · Bakehouse Schedule Notice`}
              </span>
              <strong className="text-base sm:text-lg font-serif text-[#F6EFEA] block">
                {isBakedIntakeBlocked ? bakedFilledMessage : bakedGoodsWindow.reason}
              </strong>
              <p className="text-xs text-[#EEE4DA]/85 leading-relaxed">
                {isWedOrLater
                  ? 'Selection and cart additions for baked goods are paused until next week when fresh pre-order slots reopen. Need a celebration cake? Check our Custom Cake Studio!'
                  : 'Selection and cart additions for baked goods are paused until tomorrow when fresh slots reopen. Need a celebration cake? Check our Custom Cake Studio!'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCurrentTab('cake-studio')}
            className="rounded-xl bg-[#EEE4DA] hover:bg-white text-[#34080C] px-4 py-2.5 text-xs font-bold transition shrink-0"
          >
            Design a Custom Cake
          </button>
        </div>
      )}

      {/* Category Tabs & Search Bar */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 overflow-x-auto w-full pb-2 no-scrollbar">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  setSelectedCategory(cat);
                  setIsLoading(true);
                  setTimeout(() => setIsLoading(false), 200);
                }}
                className={`whitespace-nowrap px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition ${
                  selectedCategory === cat
                    ? 'bg-[#4D0E13] text-white shadow-sm'
                    : 'bg-white border border-[#D8C4AC] text-[#52393B] hover:bg-[#F6EFEA]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72 shrink-0">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search treats..."
              className="w-full rounded-xl border border-[#D8C4AC] bg-white pl-9 pr-4 py-2 text-xs sm:text-sm text-[#2D161A] placeholder-[#9D8580] focus:border-[#4D0E13] focus:outline-none"
            />
            <Filter className="w-4 h-4 text-[#9D8580] absolute left-3 top-2.5" />
          </div>
        </div>
      </div>

      {isLoading || isFirestoreLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 py-6">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : (
        <div
          aria-disabled={isBasketDisabled}
          className={`space-y-12 transition ${
            isBasketDisabled ? 'pointer-events-none opacity-55 select-none' : ''
          }`}
        >
          {/* 1. MINI BANANA BREAD */}
          {(selectedCategory === 'All' || selectedCategory === 'Banana Bread') &&
            matchesSearch('mini banana bread oreo triple choco white coconut mixed nuts') && (
            <div
              className={`rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-10 shadow-xs space-y-6 relative ${
                !isBbAvailable ? 'bg-gray-50/80 border-gray-300' : ''
              }`}
            >
              {!isBbAvailable && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs text-red-800">
                  <span className="flex items-center gap-2 font-bold">
                    <XCircle className="w-4 h-4 text-red-600" />
                    Currently Unavailable / Out of Stock
                  </span>
                  <span className="text-[11px] text-red-600 font-medium">Baking paused by studio</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#D8C4AC] pb-6">
                <div>
                  <div className="flex items-center gap-2 mb-1 min-w-0">
                    <span className="text-[11px] uppercase tracking-wider font-mono text-[#4D0E13] font-semibold block max-w-full overflow-x-auto whitespace-nowrap no-scrollbar">
                      {bbItem?.tagline || 'Signature Oven Loaves'}
                    </span>
                    {!isBbAvailable && (
                      <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded text-[10px] font-bold shrink-0">
                        Unavailable
                      </span>
                    )}
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D161A]">
                    Mini Banana Bread Pack Builder
                  </h2>
                  <p className="text-xs sm:text-sm text-[#735659] mt-1 max-h-16 overflow-y-auto pr-1">
                    {bbItem?.description ||
                      'Moist, tender mini loaves. Mix flavours across packs or choose your favorite. Total adds up dynamically.'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#4D0E13]">Pack Size:</span>
                  {[4, 6, 12].map((size) => (
                    <button
                      key={size}
                      disabled={!isBbAvailable}
                      onClick={() => {
                        setBbPackSize(size);
                        setBbCounts({});
                      }}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition disabled:opacity-50 ${
                        bbPackSize === size
                          ? 'bg-[#4D0E13] text-white shadow-xs'
                          : 'bg-[#EEE4DA] text-[#52393B] border border-[#D8C4AC] hover:bg-[#F6EFEA]'
                      }`}
                    >
                      Pack of {size}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between bg-[#EEE4DA] rounded-2xl p-4 border border-[#D8C4AC]">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#4D0E13]">
                    Pick Flavors &amp; Quantities
                  </p>
                  <p className="text-sm font-bold text-[#2D161A]">
                    {bbPackSize === null ? (
                      <span className="text-[#735659]">Select a pack size above (4, 6, or 12) to begin</span>
                    ) : (
                      <>
                        Selected: <span className="font-mono text-[#4D0E13] tabular-nums">{totalBb}</span> / {bbPackSize} Loaves
                      </>
                    )}
                  </p>
                </div>

                {bbPackSize === null ? (
                  <span className="inline-flex items-center rounded-lg bg-[#F6EFEA] text-[#4D0E13] border border-[#C8A49F] px-3 py-1 text-xs font-semibold">
                    0 Pre-picked · Choose Pack
                  </span>
                ) : isBbComplete ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 px-3 py-1 text-xs font-bold">
                    <Check className="w-4 h-4" /> Pack Complete
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F6EFEA] text-[#4D0E13] border border-[#C8A49F] px-3 py-1 text-xs font-semibold">
                    Select {bbPackSize - totalBb} more {bbPackSize - totalBb === 1 ? 'loaf' : 'loaves'}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {liveBananaBreadFlavors.map((f) => {
                  const count = bbCounts[f.id] || 0;
                  const flavorAvail = isBbFlavorAvailable(f.id, f.name);
                  const liveLoafPrice = f.pricePerLoaf;
                  const bbImg = catalogMedia[getMenuOptionMediaKey('item_mini_banana_bread', f.name)];

                  return (
                    <div
                      key={f.id}
                      className={`rounded-2xl border p-4 transition flex items-center justify-between gap-2.5 shadow-2xs ${
                        !flavorAvail
                          ? 'bg-gray-50 border-gray-200 opacity-60'
                          : 'border-[#D8C4AC] bg-[#EEE4DA]/60 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {bbImg && (
                          <CatalogPhotoThumb
                            src={bbImg}
                            alt={f.name}
                            sizeClassName="w-10 h-10 mt-0.5"
                            onEnlarge={() =>
                              setEnlargedPhoto({
                                url: bbImg,
                                title: `${f.name} Banana Bread`,
                                subtitle: f.desc
                              })
                            }
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h4 className="font-serif font-bold text-base text-[#2D161A] truncate">{f.name}</h4>
                            {!flavorAvail && (
                              <span className="text-[10px] font-bold uppercase bg-red-100 text-red-700 px-1.5 py-0.2 rounded border border-red-200 shrink-0">
                                Unavailable
                              </span>
                            )}
                          </div>
                          <p className="font-mono text-xs text-[#4D0E13] font-semibold tabular-nums">
                            ₦{liveLoafPrice.toLocaleString()} each
                          </p>
                          <p className="text-[11px] text-[#735659] mt-0.5 max-h-12 overflow-y-auto pr-1">{f.desc}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 rounded-xl bg-white border border-[#D8C4AC] p-1">
                        <button
                          onClick={() => handleBbChange(f.id, -1)}
                          disabled={count === 0 || !flavorAvail}
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-[#52393B] hover:bg-[#F6EFEA] disabled:opacity-30"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center font-mono font-bold text-sm text-[#2D161A] tabular-nums">
                          {flavorAvail ? count : 0}
                        </span>
                        <button
                          onClick={() => handleBbChange(f.id, 1)}
                          disabled={bbPackSize === null || totalBb >= bbPackSize || !flavorAvail}
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-[#52393B] hover:bg-[#F6EFEA] disabled:opacity-30"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-[#D8C4AC] pt-6">
                <div>
                  <span className="text-xs text-[#735659]">Pack Calculated Total:</span>
                  <div className="text-2xl font-serif font-bold text-[#4D0E13] tabular-nums">
                    ₦{bbPrice.toLocaleString()}
                  </div>
                </div>

                <button
                  onClick={handleAddBananaBread}
                  disabled={!isBbComplete || !isBbAvailable || isBasketDisabled}
                  className="w-full sm:w-auto rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] disabled:bg-gray-300 text-white px-8 py-3 text-sm font-semibold transition flex items-center justify-center gap-2 shadow-sm"
                >
                  <ShoppingBag className="w-4 h-4" />
                  {!isBakeryOpen
                    ? 'Bakery Closed'
                    : isBakedIntakeBlocked || bakedGoodsWindow.isBlocked
                    ? filledButtonLabel
                    : !isBbAvailable
                    ? 'Currently Unavailable'
                    : 'Add Banana Bread Pack to Basket'}
                </button>
              </div>
            </div>
          )}

          {/* 2. GOURMET CUPCAKES (Max 3 flavors: up to 2 included, 3rd +₦2,000, optional filling extra, Inspo Picture + Extra Fee Notice) */}
          {(selectedCategory === 'All' || selectedCategory === 'Cupcakes') &&
            matchesSearch('cupcakes mini big buttercream whipped cream filling inspo') && (
            <div
              className={`rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-10 shadow-xs space-y-6 ${
                !isCupcakesAvailable ? 'bg-gray-50/80 border-gray-300' : ''
              }`}
            >
              {!isCupcakesAvailable && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs text-red-800">
                  <span className="flex items-center gap-2 font-bold">
                    <XCircle className="w-4 h-4 text-red-600" />
                    Cupcakes Currently Unavailable / Out of Stock
                  </span>
                  <span className="text-[11px] text-red-600 font-medium">Baking paused by studio</span>
                </div>
              )}

              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#D8C4AC] pb-6">
                <div>
                  <div className="flex items-center gap-2 mb-1 min-w-0">
                    <span className="text-[11px] uppercase tracking-wider font-mono text-[#4D0E13] font-semibold block max-w-full overflow-x-auto whitespace-nowrap no-scrollbar">
                      {cupcakeItem?.tagline || 'Pastry Studio'}
                    </span>
                    {!isCupcakesAvailable && (
                      <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded text-[10px] font-bold shrink-0">
                        Unavailable
                      </span>
                    )}
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D161A]">
                    Gourmet Cupcakes
                  </h2>
                  <p className="text-xs sm:text-sm text-[#735659] mt-1 max-h-16 overflow-y-auto pr-1">
                    {cupcakeItem?.description ||
                      'Choose Mini or Big size in Pack of 6 or 12. Pick up to 2 cake flavors included, or add a 3rd flavor (+₦2,000).'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(['Mini Size', 'Big Size'] as const).map((s) => {
                    const sizeAvail = isCupcakeSizeAvailable(s);
                    return (
                      <button
                        key={s}
                        disabled={!sizeAvail}
                        onClick={() => setCupcakeSize(s)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                          !sizeAvail
                            ? 'bg-gray-100 text-gray-400 line-through cursor-not-allowed border border-gray-200'
                            : cupcakeSize === s
                            ? 'bg-[#4D0E13] text-white shadow-xs'
                            : 'bg-[#EEE4DA] text-[#52393B] border border-[#D8C4AC] hover:bg-[#F6EFEA]'
                        }`}
                      >
                        {s} {!sizeAvail ? '(Out of Stock)' : ''}
                      </button>
                    );
                  })}

                  {[6, 12].map((p) => (
                    <button
                      key={p}
                      disabled={!isCupcakesAvailable}
                      onClick={() => setCupcakePack(p)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition disabled:opacity-50 ${
                        cupcakePack === p
                          ? 'bg-[#34080C] text-white shadow-xs'
                          : 'bg-[#EEE4DA] text-[#52393B] border border-[#D8C4AC] hover:bg-[#F6EFEA]'
                      }`}
                    >
                      Pack of {p}
                    </button>
                  ))}
                </div>
              </div>

              {/* Inspo Picture + Extra Fee Notice Row */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left: Studio Cupcake Inspo Picture & Client Inspo Upload */}
                <div className="lg:col-span-5 rounded-2xl border border-[#E6D2CE] bg-[#F6EFEA]/60 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#4D0E13]">
                      Cupcake Piped Inspo
                    </span>
                    <span className="text-[11px] font-semibold text-[#4D0E13] tabular-nums">
                      {cupcakeSize && cupcakePack
                        ? `Base: ₦${getCupcakeBasePrice().toLocaleString()}`
                        : 'Select size & pack'}
                    </span>
                  </div>
                  <div className="rounded-xl overflow-hidden border border-[#C8A49F] aspect-[4/3] bg-white">
                    <img
                      src={cupcakeInspoUploads[0] || cupcakeInspoImg}
                      alt="Gourmet piped cupcakes inspiration"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {cupcakeInspoUploads.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {cupcakeInspoUploads.map((src, idx) => (
                        <div key={idx} className="relative group">
                          <img
                            src={src}
                            alt={`Cupcake inspo ${idx + 1}`}
                            className="w-12 h-12 rounded-lg object-cover border border-[#C8A49F]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setCupcakeInspoUploads((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#4D0E13] text-white flex items-center justify-center text-[10px] shadow"
                            title="Remove photo"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="rounded-xl bg-white border border-[#C8A49F] p-3 text-xs text-[#34080C] flex items-start gap-2">
                    <Info className="w-4 h-4 text-[#4D0E13] shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      <strong>Notice:</strong> Anything extra (custom acrylic toppers or lettering, pearl accents, fondant plaques, fake flowers, or intricate piping) attracts an additional fee.
                    </p>
                  </div>

                  {/* Optional Multi Inspo Upload & Extra Note */}
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center gap-2">
                      <label
                        className={`flex-1 rounded-xl border border-dashed border-[#4D0E13]/50 bg-white px-3 py-2 text-center font-semibold text-[#4D0E13] transition flex items-center justify-center gap-1.5 ${
                          cupcakeInspoUploads.length >= 5
                            ? 'opacity-50 cursor-not-allowed'
                            : 'cursor-pointer hover:bg-[#F6EFEA]'
                        }`}
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {cupcakeInspoUploads.length > 0
                            ? `Add Inspo Photos (${cupcakeInspoUploads.length}/5)`
                            : 'Attach Custom Inspo Pictures (Up to 5)'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          disabled={cupcakeInspoUploads.length >= 5}
                          onChange={handleCupcakeInspoChange}
                          className="hidden"
                        />
                      </label>
                      {cupcakeInspoUploads.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setCupcakeInspoUploads([])}
                          className="p-2 rounded-xl border border-[#D8C4AC] bg-white text-[#4D0E13] hover:bg-[#F6EFEA]"
                          title="Clear all uploaded inspo images"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={cupcakeExtraNotes}
                      onChange={(e) => setCupcakeExtraNotes(e.target.value)}
                      placeholder="Optional extra toppers / piping note (attracts additional fee)"
                      className="w-full rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs text-[#2D161A] placeholder-[#9D8580] focus:border-[#4D0E13] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Right: Flavor Selector (Max 3), Core Filling & Frosting */}
                <div className="lg:col-span-7 space-y-5">
                  {/* Cupcake Flavours Card (2-column rounded pill-boxes, active #4A0E17) */}
                  <div className="rounded-2xl border border-[#D8C4AC] bg-[#FBF7F2] p-4 sm:p-5 space-y-4">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-xs font-mono font-bold tracking-wider uppercase text-[#4A0E17]">
                          CUPCAKE FLAVOURS (UP TO 3 MAX)
                        </h4>
                        <span
                          className={`inline-block rounded-full px-3 py-1 text-[11px] font-bold tabular-nums ${
                            selectedCupcakeFlavors.length === 3
                              ? 'bg-[#4A0E17] text-white border border-[#4A0E17]'
                              : 'bg-white border border-[#C8A49F] text-[#4A0E17]'
                          }`}
                        >
                          {selectedCupcakeFlavors.length}/3 Flavours
                          {cupcakeThirdFlavorFee > 0 ? ` (+₦${cupcakeThirdFlavorFee.toLocaleString()})` : ' (Included)'}
                        </span>
                      </div>
                      <p className="text-xs text-[#735659] leading-relaxed">
                        1–2 flavours included in pack price ·{' '}
                        <strong className="text-[#4A0E17]">
                          3rd flavour adds +₦{thirdFlavorFeeSetting.toLocaleString()} fee
                        </strong>
                        .
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      {liveCupcakeFlavors.map((fl) => {
                        const selIndex = selectedCupcakeFlavors.indexOf(fl);
                        const isSel = selIndex >= 0;
                        const flAvail = isCupcakeFlavorAvailable(fl);
                        const isThirdSlot = isSel ? selIndex === 2 : selectedCupcakeFlavors.length === 2;
                        const displayFee = isThirdSlot ? thirdFlavorFeeSetting : 0;
                        const flTagline =
                          cupcakeItem?.flavorDescriptions?.[fl] ||
                          studioTaglines.customCakeFlavorTaglines[fl];
                        const flImg = catalogMedia[getMenuOptionMediaKey('item_cupcakes', fl)];
                        return (
                          <CakeFlavorOptionCard
                            key={fl}
                            flavor={fl}
                            tagline={flTagline}
                            priceLabel={
                              displayFee > 0
                                ? `+₦${displayFee.toLocaleString()} (3rd flavour)`
                                : undefined
                            }
                            selected={isSel}
                            available={flAvail}
                            imageUrl={flImg}
                            onSelect={() => toggleCupcakeFlavor(fl)}
                            onEnlargeImage={() =>
                              flImg &&
                              setEnlargedPhoto({
                                url: flImg,
                                title: `Cupcakes · ${fl}`,
                                subtitle: flTagline
                              })
                            }
                          />
                        );
                      })}
                    </div>

                    {/* Active Flavours Summary */}
                    <div className="rounded-2xl border border-[#D8C4AC] bg-[#EEE4DA]/70 p-3.5 text-xs space-y-0.5">
                      <p className="text-[#2D161A]">
                        <strong className="font-bold">Active Flavours on Cupcakes:</strong>{' '}
                        <span>
                          {selectedCupcakeFlavors.length > 0
                            ? selectedCupcakeFlavors.join(' • ')
                            : 'None selected yet — tap flavour(s) above'}
                        </span>
                      </p>
                      <p className="text-[#735659]">
                        ({selectedCupcakeFlavors.length} {selectedCupcakeFlavors.length === 1 ? 'flavour' : 'flavours'} selected)
                      </p>
                    </div>
                  </div>

                  {/* Fillings (1–2 flavours -> max 1 pick, 3 flavours -> max 2 picks) & Frostings */}
                  <div className="space-y-4 pt-1">
                    <div className="rounded-2xl border border-[#D8C4AC] bg-[#FBF7F2] p-4 sm:p-5 space-y-3.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[#4A0E17]">
                            Optional Core Fillings (1–2 Flavours: Max 1 Pick · 3 Flavours: Max 2 Picks)
                          </h4>
                          <p className="text-[11px] text-[#735659] mt-0.5">
                            Each selected filling adds its pack-scaled fee ({cupcakePack === 12 ? '12-pack = 2× 6-pack fee' : '6-pack rate'}). Leave empty or select No Filling for Unfilled (₦0).
                          </p>
                        </div>
                        <span className="inline-block rounded-full bg-white border border-[#C8A49F] px-3 py-1 text-[11px] font-bold text-[#4A0E17] tabular-nums shrink-0">
                          {activeCupcakeFillings.length}/{maxCupcakeFillings} Pick{maxCupcakeFillings > 1 ? 's' : ''}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 text-xs">
                        {/* ✓ No Filling pill option inline in the 2-column grid */}
                        <button
                          type="button"
                          disabled={!isCupcakesAvailable}
                          onClick={() => setCupcakeFillings([])}
                          className={`min-h-[56px] px-3.5 py-2.5 rounded-3xl border transition flex flex-col items-center justify-center text-center ${
                            activeCupcakeFillings.length === 0
                              ? 'bg-[#4A0E17] text-white border-[#4A0E17] font-semibold shadow-sm'
                              : 'bg-white text-[#2D161A] border-[#D8C4AC] font-medium hover:bg-[#F6EFEA]'
                          }`}
                        >
                          <span className="text-xs leading-tight">✓ No Filling</span>
                          <span
                            className={`text-[10px] font-mono mt-0.5 ${
                              activeCupcakeFillings.length === 0 ? 'text-white/80' : 'text-[#735659]'
                            }`}
                          >
                            Sponge only · ₦0
                          </span>
                        </button>

                        {cakeFillings.map((f) => {
                          const packMultiplier = (cupcakePack || 6) / 6;
                          const extraCost = Math.round(f.price * packMultiplier);
                          const isFilAvail = f.available !== false;
                          const isSel = activeCupcakeFillings.includes(f.id) && isFilAvail;
                          const isBestPair =
                            isFilAvail &&
                            flavorMatchesBestPairing(selectedCupcakeFlavors, f.bestPairingFlavors);
                          const filImg = catalogMedia[getFillingMediaKey(f.id)];
                          return (
                            <button
                              key={f.id}
                              type="button"
                              disabled={!isCupcakesAvailable || !isFilAvail}
                              onClick={() => toggleCupcakeFilling(f.id)}
                              className={`min-h-[60px] px-3 py-2.5 rounded-3xl border transition flex items-center gap-2.5 text-left ${
                                !isFilAvail
                                  ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed opacity-60'
                                  : isSel
                                  ? 'bg-[#4A0E17] text-white border-[#4A0E17] font-semibold shadow-sm'
                                  : isBestPair
                                  ? 'bg-white text-[#2D161A] border-[#B98E89] font-medium hover:bg-[#F6EFEA]'
                                  : 'bg-white text-[#2D161A] border-[#D8C4AC] font-medium hover:bg-[#F6EFEA]'
                              }`}
                            >
                              {filImg && (
                                <CatalogPhotoThumb
                                  src={filImg}
                                  alt={f.name}
                                  sizeClassName="w-8 h-8"
                                  insideInteractiveControl
                                  onEnlarge={() =>
                                    setEnlargedPhoto({
                                      url: filImg,
                                      title: f.name,
                                      subtitle: f.description
                                    })
                                  }
                                />
                              )}
                              <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                                <span className="text-xs leading-snug line-clamp-2 flex items-center gap-1">
                                  {isSel && <Check className="w-3 h-3 shrink-0" />}
                                  <span>{f.name}</span>
                                </span>
                                <span
                                  className={`text-[10px] font-mono tabular-nums ${
                                    !isFilAvail
                                      ? 'text-red-600 font-semibold'
                                      : isSel
                                      ? 'text-white/90'
                                      : 'text-[#4A0E17] font-bold'
                                  }`}
                                >
                                  {!isFilAvail ? 'Out' : `+₦${extraCost.toLocaleString()}`}
                                </span>
                                {isBestPair && (
                                  <span
                                    className={`inline-flex items-center gap-1 text-[9px] font-medium leading-none mt-0.5 ${
                                      isSel ? 'text-[#F3D7D0]' : 'text-[#8E2A37]'
                                    }`}
                                  >
                                    <Star className="w-2.5 h-2.5 fill-current shrink-0" />
                                    Best Pairing
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {cupcakeFillingCost > 0 && (
                        <p className="text-[11px] text-[#4A0E17] font-semibold tabular-nums">
                          Total filling surcharge ({activeCupcakeFillings.length} pick{activeCupcakeFillings.length > 1 ? 's' : ''} · pack of {cupcakePack}): +₦{cupcakeFillingCost.toLocaleString()}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-[#4D0E13] block">
                        Frosting Choice (Strictly American Buttercream or Whipped Cream):
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {FROSTING_OPTIONS.map((fr) => {
                          const frAvail = isCupcakeFrostingAvailable(fr);
                          const frFee = getCupcakeFrostingFee(fr);
                          const frDesc =
                            customCakeAvailability.frostingDescriptions?.[fr] ||
                            (fr === 'American Buttercream'
                              ? 'Rich, smooth piped finish'
                              : 'Light, airy dairy whipped finish');
                          const isSelected = cupcakeFrosting === fr && frAvail;
                          return (
                            <button
                              key={fr}
                              type="button"
                              disabled={!frAvail}
                              onClick={() => setCupcakeFrosting(fr)}
                              className={`rounded-xl border p-3 text-left transition flex items-center justify-between gap-2 ${
                                !frAvail
                                  ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed'
                                  : isSelected
                                  ? 'border-2 border-[#4D0E13] bg-[#F6EFEA] text-[#34080C] font-bold shadow-xs'
                                  : 'border-[#D8C4AC] bg-white text-[#2D161A] hover:bg-[#EEE4DA]'
                              }`}
                            >
                              <div className="min-w-0">
                                <span className={`text-xs font-semibold block ${!frAvail ? 'line-through' : ''}`}>
                                  {fr}
                                </span>
                                <span className="text-[10px] text-[#735659] block">
                                  {!frAvail ? 'Not available right now' : frDesc}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {!frAvail ? (
                                  <span className="rounded bg-red-100 text-red-700 px-1.5 py-0.5 text-[9px] font-bold">
                                    Not available
                                  </span>
                                ) : (
                                  <>
                                    <span className="rounded bg-[#EEE4DA] border border-[#D8C4AC] px-1.5 py-0.5 text-[10px] font-mono font-bold text-[#4D0E13] tabular-nums">
                                      {frFee > 0 ? `+₦${frFee.toLocaleString()}` : 'Included'}
                                    </span>
                                    {isSelected && <Check className="w-4 h-4 text-[#4D0E13]" />}
                                  </>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-[#4D0E13] block">
                        Cupcake Color Theme / Palette (Optional — Type any color at all):
                      </label>
                      <input
                        type="text"
                        disabled={!isCupcakesAvailable}
                        value={cupcakeColorTheme}
                        onChange={(e) => setCupcakeColorTheme(e.target.value)}
                        placeholder="Write any colors (e.g. gray, deep blue, blush pink, champagne)..."
                        className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs text-[#2D161A] disabled:opacity-50 focus:border-[#4D0E13] focus:outline-none"
                      />
                      {cupcakeColorTheme.trim() && (
                        <div className="flex flex-wrap gap-1.5">
                          {parseColorPalette(cupcakeColorTheme).map((tok, i) => (
                            <span
                              key={`${tok.label}_${i}`}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#F6EFEA] border border-[#C8A49F] px-2 py-0.5 text-[11px] font-semibold text-[#2D161A]"
                            >
                              <svg viewBox="0 0 14 14" className="w-3 h-3 shrink-0" aria-hidden="true">
                                <circle cx="7" cy="7" r="6" fill={tok.hex} stroke="#D8C4AC" strokeWidth="1.2" />
                              </svg>
                              <span>{tok.label}</span>
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        {REAL_COLOR_OPTIONS.map((c) => {
                          const plainLabel = c.name
                            .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '')
                            .replace(/\s+/g, ' ')
                            .trim();
                          const cleanName = plainLabel.toLowerCase();
                          const active = cupcakeColorTheme.toLowerCase().includes(cleanName);
                          return (
                            <button
                              key={c.name}
                              type="button"
                              disabled={!isCupcakesAvailable}
                              onClick={() => {
                                setCupcakeColorTheme((prev) => {
                                  const clean = sanitizeColorString(prev);
                                  if (!clean) return plainLabel;
                                  if (clean.toLowerCase().includes(cleanName)) {
                                    return clean
                                      .split(',')
                                      .map((p) => p.trim())
                                      .filter((p) => p && !p.toLowerCase().includes(cleanName))
                                      .join(', ');
                                  }
                                  return `${clean}, ${plainLabel}`;
                                });
                              }}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                                active
                                  ? 'border-[#4D0E13] bg-[#F6EFEA] text-[#4D0E13] font-bold'
                                  : 'border-[#D8C4AC] bg-white text-[#52393B] hover:bg-[#EEE4DA]'
                              }`}
                            >
                              <svg viewBox="0 0 14 14" className="w-3 h-3 shrink-0" aria-hidden="true">
                                <circle cx="7" cy="7" r="6" fill={c.hex} stroke="#D8C4AC" strokeWidth="1.2" />
                              </svg>
                              <span>{plainLabel}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-[#D8C4AC] pt-6">
                <div>
                  <span className="text-xs text-[#735659]">
                    {cupcakeSize && cupcakePack ? (
                      <>
                        Cupcake Pack Total ({cupcakeSize} · Pack of {cupcakePack} · Base ₦{getCupcakeBasePrice().toLocaleString()}
                        {cupcakeThirdFlavorFee > 0 ? ` · +₦${cupcakeThirdFlavorFee.toLocaleString()} 3rd flavor` : ''}
                        {cupcakeFillingCost > 0 ? ` · +₦${cupcakeFillingCost.toLocaleString()} filling` : ''}
                        {cupcakeFrostingFee > 0 ? ` · +₦${cupcakeFrostingFee.toLocaleString()} frosting` : ''}):
                      </>
                    ) : (
                      'Select cupcake size, pack, flavor(s), and frosting to calculate total:'
                    )}
                  </span>
                  <div className="text-2xl font-serif font-bold text-[#4D0E13] tabular-nums">
                    ₦{cupcakeTotalPrice.toLocaleString()}
                  </div>
                </div>

                <button
                  onClick={handleAddCupcakes}
                  disabled={
                    isBasketDisabled ||
                    !isCupcakesAvailable ||
                    !isCupcakeSelectionComplete ||
                    (cupcakeSize ? !isCupcakeSizeAvailable(cupcakeSize) : true)
                  }
                  className="w-full sm:w-auto rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] disabled:bg-gray-300 text-white px-8 py-3 text-sm font-semibold transition flex items-center justify-center gap-2 shadow-sm"
                >
                  <ShoppingBag className="w-4 h-4" />
                  {!isBakeryOpen
                    ? 'Bakery Closed'
                    : isBakedIntakeBlocked || bakedGoodsWindow.isBlocked
                    ? filledButtonLabel
                    : !isCupcakesAvailable
                    ? 'Currently Unavailable'
                    : 'Add Cupcakes to Basket'}
                </button>
              </div>
            </div>
          )}

          {/* 3. CAKE SLICES */}
          {(selectedCategory === 'All' || selectedCategory === 'Cakes by the slice') &&
            matchesSearch('cake slices mixed chocolate red velvet cookies cream whipped cream') && (
            <div
              className={`rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-10 shadow-xs space-y-6 ${
                !isSlicesAvailable ? 'bg-gray-50/80 border-gray-300' : ''
              }`}
            >
              {!isSlicesAvailable && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs text-red-800">
                  <span className="flex items-center gap-2 font-bold">
                    <XCircle className="w-4 h-4 text-red-600" />
                    Cake Slices Currently Unavailable / Out of Stock
                  </span>
                  <span className="text-[11px] text-red-600 font-medium">Baking paused by studio</span>
                </div>
              )}

              <div className="border-b border-[#D8C4AC] pb-6 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1 min-w-0">
                    <span className="text-[11px] uppercase tracking-wider font-mono text-[#4D0E13] font-semibold block max-w-full overflow-x-auto whitespace-nowrap no-scrollbar">
                      {slicesItem?.tagline || 'Generous Cake Slices'}
                    </span>
                    {!isSlicesAvailable && (
                      <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded text-[10px] font-bold shrink-0">
                        Unavailable
                      </span>
                    )}
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D161A]">
                    Mixed Cake Slices Builder
                  </h2>
                  <p className="text-xs sm:text-sm text-[#735659] mt-1 max-h-16 overflow-y-auto pr-1">
                    {slicesItem?.description ||
                      'Whipped cream is the frosting used. Mix and match individual cake slices in one place, total adds up.'}
                  </p>
                </div>
                {catalogMedia[getMenuProductMediaKey('item_cake_slices')] && (
                  <CatalogPhotoThumb
                    src={catalogMedia[getMenuProductMediaKey('item_cake_slices')]}
                    alt="Mixed Cake Slices"
                    sizeClassName="w-12 h-12"
                    onEnlarge={() =>
                      setEnlargedPhoto({
                        url: catalogMedia[getMenuProductMediaKey('item_cake_slices')],
                        title: 'Mixed Cake Slices',
                        subtitle: slicesItem?.tagline || 'Generous Cake Slices'
                      })
                    }
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {liveSliceFlavors.map((s) => {
                  const count = sliceCounts[s.id] || 0;
                  const sliceAvail = isSliceFlavorAvailable(s.id, s.name);
                  const livePrice = s.price;
                  const sliceImg = catalogMedia[getMenuOptionMediaKey('item_cake_slices', s.name)];

                  return (
                    <div
                      key={s.id}
                      className={`rounded-2xl border p-4 flex items-center justify-between gap-2.5 shadow-2xs ${
                        !sliceAvail
                          ? 'bg-gray-50 border-gray-200 opacity-60'
                          : 'border-[#D8C4AC] bg-[#EEE4DA]/60'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {sliceImg && (
                          <CatalogPhotoThumb
                            src={sliceImg}
                            alt={s.name}
                            sizeClassName="w-10 h-10 mt-0.5"
                            onEnlarge={() =>
                              setEnlargedPhoto({
                                url: sliceImg,
                                title: `${s.name} Slice`,
                                subtitle: s.desc
                              })
                            }
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h4 className="font-serif font-bold text-base text-[#2D161A] truncate">{s.name}</h4>
                            {!sliceAvail && (
                              <span className="text-[10px] font-bold uppercase bg-red-100 text-red-700 px-1.5 py-0.2 rounded border border-red-200 shrink-0">
                                Unavailable
                              </span>
                            )}
                          </div>
                          <p className="font-mono text-xs text-[#4D0E13] font-semibold tabular-nums">
                            ₦{livePrice.toLocaleString()} each
                          </p>
                          <p className="text-[11px] text-[#735659] mt-0.5">{s.desc}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 rounded-xl bg-white border border-[#D8C4AC] p-1">
                        <button
                          onClick={() => handleSliceChange(s.id, -1)}
                          disabled={count === 0 || !sliceAvail}
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-[#52393B] hover:bg-[#F6EFEA] disabled:opacity-30"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center font-mono font-bold text-sm text-[#2D161A] tabular-nums">
                          {sliceAvail ? count : 0}
                        </span>
                        <button
                          onClick={() => handleSliceChange(s.id, 1)}
                          disabled={!sliceAvail}
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-[#52393B] hover:bg-[#F6EFEA] disabled:opacity-30"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-[#D8C4AC] pt-6">
                <div>
                  <span className="text-xs text-[#735659]">
                    Selected Slices ({totalSlices} items):
                  </span>
                  <div className="text-2xl font-serif font-bold text-[#4D0E13] tabular-nums">
                    ₦{totalSlicesPrice.toLocaleString()}
                  </div>
                </div>

                <button
                  onClick={handleAddCakeSlices}
                  disabled={totalSlices === 0 || !isSlicesAvailable || isBasketDisabled}
                  className="w-full sm:w-auto rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] disabled:bg-gray-300 text-white px-8 py-3 text-sm font-semibold transition flex items-center justify-center gap-2 shadow-sm"
                >
                  <ShoppingBag className="w-4 h-4" />
                  {!isBakeryOpen
                    ? 'Bakery Closed'
                    : isBakedIntakeBlocked || bakedGoodsWindow.isBlocked
                    ? filledButtonLabel
                    : !isSlicesAvailable
                    ? 'Currently Unavailable'
                    : 'Add Cake Slices to Basket'}
                </button>
              </div>
            </div>
          )}

          {/* 4. CAKE TUBS */}
          {(selectedCategory === 'All' || selectedCategory === 'Cakes by the slice') &&
            matchesSearch('cake tubs dessert cups whipped cream chocolate red velvet cookies') && (
            <div
              className={`rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-10 shadow-xs space-y-6 ${
                !isTubsAvailable ? 'bg-gray-50/80 border-gray-300' : ''
              }`}
            >
              {!isTubsAvailable && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs text-red-800">
                  <span className="flex items-center gap-2 font-bold">
                    <XCircle className="w-4 h-4 text-red-600" />
                    Cake Tubs Currently Unavailable / Out of Stock
                  </span>
                  <span className="text-[11px] text-red-600 font-medium">Baking paused by studio</span>
                </div>
              )}

              <div className="border-b border-[#D8C4AC] pb-6 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1 min-w-0">
                    <span className="text-[11px] uppercase tracking-wider font-mono text-[#4D0E13] font-semibold block max-w-full overflow-x-auto whitespace-nowrap no-scrollbar">
                      {tubsItem?.tagline || 'Dessert Tubs'}
                    </span>
                    {!isTubsAvailable && (
                      <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded text-[10px] font-bold shrink-0">
                        Unavailable
                      </span>
                    )}
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D161A]">
                    Artisan Cake Tubs
                  </h2>
                  <p className="text-xs sm:text-sm text-[#735659] mt-1 max-h-16 overflow-y-auto pr-1">
                    {tubsItem?.description ||
                      'Same flavors as cake slices with decadent whipped cream layers. Pick multiple tub flavors in one spot.'}
                  </p>
                </div>
                {catalogMedia[getMenuProductMediaKey('item_cake_tubs')] && (
                  <CatalogPhotoThumb
                    src={catalogMedia[getMenuProductMediaKey('item_cake_tubs')]}
                    alt="Artisan Cake Tubs"
                    sizeClassName="w-12 h-12"
                    onEnlarge={() =>
                      setEnlargedPhoto({
                        url: catalogMedia[getMenuProductMediaKey('item_cake_tubs')],
                        title: 'Artisan Cake Tubs',
                        subtitle: tubsItem?.tagline || 'Dessert Tubs'
                      })
                    }
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {liveTubFlavors.map((t) => {
                  const count = tubCounts[t.id] || 0;
                  const tubAvail = isTubFlavorAvailable(t.id, t.name);
                  const livePrice = t.price;
                  const tubImg = catalogMedia[getMenuOptionMediaKey('item_cake_tubs', t.name)];

                  return (
                    <div
                      key={t.id}
                      className={`rounded-2xl border p-4 flex items-center justify-between gap-2.5 shadow-2xs ${
                        !tubAvail
                          ? 'bg-gray-50 border-gray-200 opacity-60'
                          : 'border-[#D8C4AC] bg-[#EEE4DA]/60'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {tubImg && (
                          <CatalogPhotoThumb
                            src={tubImg}
                            alt={t.name}
                            sizeClassName="w-10 h-10 mt-0.5"
                            onEnlarge={() =>
                              setEnlargedPhoto({
                                url: tubImg,
                                title: `${t.name} Cake Tub`,
                                subtitle: t.desc
                              })
                            }
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h4 className="font-serif font-bold text-base text-[#2D161A] truncate">{t.name}</h4>
                            {!tubAvail && (
                              <span className="text-[10px] font-bold uppercase bg-red-100 text-red-700 px-1.5 py-0.2 rounded border border-red-200 shrink-0">
                                Unavailable
                              </span>
                            )}
                          </div>
                          <p className="font-mono text-xs text-[#4D0E13] font-semibold tabular-nums">
                            ₦{livePrice.toLocaleString()} each
                          </p>
                          <p className="text-[11px] text-[#735659] mt-0.5">{t.desc}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 rounded-xl bg-white border border-[#D8C4AC] p-1">
                        <button
                          onClick={() => handleTubChange(t.id, -1)}
                          disabled={count === 0 || !tubAvail}
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-[#52393B] hover:bg-[#F6EFEA] disabled:opacity-30"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center font-mono font-bold text-sm text-[#2D161A] tabular-nums">
                          {tubAvail ? count : 0}
                        </span>
                        <button
                          onClick={() => handleTubChange(t.id, 1)}
                          disabled={!tubAvail}
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-[#52393B] hover:bg-[#F6EFEA] disabled:opacity-30"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-[#D8C4AC] pt-6">
                <div>
                  <span className="text-xs text-[#735659]">
                    Selected Tubs ({totalTubs} tubs):
                  </span>
                  <div className="text-2xl font-serif font-bold text-[#4D0E13] tabular-nums">
                    ₦{totalTubsPrice.toLocaleString()}
                  </div>
                </div>

                <button
                  onClick={handleAddCakeTubs}
                  disabled={totalTubs === 0 || !isTubsAvailable || isBasketDisabled}
                  className="w-full sm:w-auto rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] disabled:bg-gray-300 text-white px-8 py-3 text-sm font-semibold transition flex items-center justify-center gap-2 shadow-sm"
                >
                  <ShoppingBag className="w-4 h-4" />
                  {!isBakeryOpen
                    ? 'Bakery Closed'
                    : isBakedIntakeBlocked || bakedGoodsWindow.isBlocked
                    ? filledButtonLabel
                    : !isTubsAvailable
                    ? 'Currently Unavailable'
                    : 'Add Cake Tubs to Basket'}
                </button>
              </div>
            </div>
          )}

          {/* 5. CHIN CHIN */}
          {(selectedCategory === 'All' || selectedCategory === 'Snacks') &&
            matchesSearch('chin chin pack bottle crunchy snacks') && (
            <div
              className={`rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-10 shadow-xs space-y-6 ${
                !isChinChinAvailable ? 'bg-gray-50/80 border-gray-300' : ''
              }`}
            >
              {!isChinChinAvailable && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs text-red-800">
                  <span className="flex items-center gap-2 font-bold">
                    <XCircle className="w-4 h-4 text-red-600" />
                    Chin Chin Currently Unavailable / Out of Stock
                  </span>
                  <span className="text-[11px] text-red-600 font-medium">Baking paused by studio</span>
                </div>
              )}

              <div className="border-b border-[#D8C4AC] pb-6">
                <div className="flex items-center gap-2 mb-1 min-w-0">
                  <span className="text-[11px] uppercase tracking-wider font-mono text-[#4D0E13] font-semibold block max-w-full overflow-x-auto whitespace-nowrap no-scrollbar">
                    {chinChinItem?.tagline || 'Handcrafted Snacks'}
                  </span>
                  {!isChinChinAvailable && (
                    <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded text-[10px] font-bold shrink-0">
                      Unavailable
                    </span>
                  )}
                </div>
                <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D161A]">
                  Artisan Chin Chin
                </h2>
                <p className="text-xs sm:text-sm text-[#735659] mt-1 max-h-16 overflow-y-auto pr-1">
                  {chinChinItem?.description ||
                    'Crunchy, buttery, lightly sweet traditional Nigerian chin chin. Available in convenient pack or gift bottle.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div
                  className={`rounded-2xl border p-4 flex items-center justify-between gap-2.5 ${
                    !isChinChinPackAvailable
                      ? 'bg-gray-50 border-gray-200 opacity-60'
                      : 'border-[#D8C4AC] bg-[#EEE4DA]/60'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {catalogMedia[getMenuOptionMediaKey('item_chin_chin', 'Pack')] && (
                      <CatalogPhotoThumb
                        src={catalogMedia[getMenuOptionMediaKey('item_chin_chin', 'Pack')]}
                        alt="Chin Chin Sachet"
                        sizeClassName="w-10 h-10 mt-0.5"
                        onEnlarge={() =>
                          setEnlargedPhoto({
                            url: catalogMedia[getMenuOptionMediaKey('item_chin_chin', 'Pack')],
                            title: 'Chin Chin Sachet (Pack)',
                            subtitle: chinChinItem?.optionDescriptions?.['Pack'] || 'Sealed snack sachet'
                          })
                        }
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h4 className="font-serif font-bold text-base text-[#2D161A]">Chin Chin Sachet</h4>
                        {!isChinChinPackAvailable && (
                          <span className="text-[10px] font-bold uppercase bg-red-100 text-red-700 px-1.5 py-0.2 rounded border border-red-200">
                            Unavailable
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-xs text-[#4D0E13] font-semibold tabular-nums">
                        ₦{packUnitPrice.toLocaleString()} each
                      </p>
                      <p className="text-[11px] text-[#735659] mt-0.5">
                        {chinChinItem?.optionDescriptions?.['Pack'] || 'Sealed snack sachet for personal craving'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 rounded-xl bg-white border border-[#D8C4AC] p-1">
                    <button
                      onClick={() => setChinChinPackCount(Math.max(0, chinChinPackCount - 1))}
                      disabled={chinChinPackCount === 0 || !isChinChinPackAvailable}
                      className="w-7 h-7 flex items-center justify-center rounded-lg text-[#52393B] hover:bg-[#F6EFEA] disabled:opacity-30"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center font-mono font-bold text-sm text-[#2D161A] tabular-nums">
                      {isChinChinPackAvailable ? chinChinPackCount : 0}
                    </span>
                    <button
                      onClick={() => setChinChinPackCount(chinChinPackCount + 1)}
                      disabled={!isChinChinPackAvailable}
                      className="w-7 h-7 flex items-center justify-center rounded-lg text-[#52393B] hover:bg-[#F6EFEA] disabled:opacity-30"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div
                  className={`rounded-2xl border p-4 flex items-center justify-between gap-2.5 ${
                    !isChinChinBottleAvailable
                      ? 'bg-gray-50 border-gray-200 opacity-60'
                      : 'border-[#D8C4AC] bg-[#EEE4DA]/60'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {catalogMedia[getMenuOptionMediaKey('item_chin_chin', 'Bottle')] && (
                      <CatalogPhotoThumb
                        src={catalogMedia[getMenuOptionMediaKey('item_chin_chin', 'Bottle')]}
                        alt="Chin Chin Bottle"
                        sizeClassName="w-10 h-10 mt-0.5"
                        onEnlarge={() =>
                          setEnlargedPhoto({
                            url: catalogMedia[getMenuOptionMediaKey('item_chin_chin', 'Bottle')],
                            title: 'Chin Chin Bottle',
                            subtitle: chinChinItem?.optionDescriptions?.['Bottle'] || 'Airtight pantry jar'
                          })
                        }
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h4 className="font-serif font-bold text-base text-[#2D161A]">Chin Chin Bottle</h4>
                        {!isChinChinBottleAvailable && (
                          <span className="text-[10px] font-bold uppercase bg-red-100 text-red-700 px-1.5 py-0.2 rounded border border-red-200">
                            Unavailable
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-xs text-[#4D0E13] font-semibold tabular-nums">
                        ₦{bottleUnitPrice.toLocaleString()} each
                      </p>
                      <p className="text-[11px] text-[#735659] mt-0.5">
                        {chinChinItem?.optionDescriptions?.['Bottle'] || 'Airtight pantry jar with ribbon finish'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 rounded-xl bg-white border border-[#D8C4AC] p-1">
                    <button
                      onClick={() => setChinChinBottleCount(Math.max(0, chinChinBottleCount - 1))}
                      disabled={chinChinBottleCount === 0 || !isChinChinBottleAvailable}
                      className="w-7 h-7 flex items-center justify-center rounded-lg text-[#52393B] hover:bg-[#F6EFEA] disabled:opacity-30"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center font-mono font-bold text-sm text-[#2D161A] tabular-nums">
                      {isChinChinBottleAvailable ? chinChinBottleCount : 0}
                    </span>
                    <button
                      onClick={() => setChinChinBottleCount(chinChinBottleCount + 1)}
                      disabled={!isChinChinBottleAvailable}
                      className="w-7 h-7 flex items-center justify-center rounded-lg text-[#52393B] hover:bg-[#F6EFEA] disabled:opacity-30"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-[#D8C4AC] pt-6">
                <div>
                  <span className="text-xs text-[#735659]">Chin Chin Total:</span>
                  <div className="text-2xl font-serif font-bold text-[#4D0E13] tabular-nums">
                    ₦{chinChinTotal.toLocaleString()}
                  </div>
                </div>

                <button
                  onClick={handleAddChinChin}
                  disabled={chinChinTotal === 0 || !isChinChinAvailable || isBasketDisabled}
                  className="w-full sm:w-auto rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] disabled:bg-gray-300 text-white px-8 py-3 text-sm font-semibold transition flex items-center justify-center gap-2 shadow-sm"
                >
                  <ShoppingBag className="w-4 h-4" />
                  {!isBakeryOpen
                    ? 'Bakery Closed'
                    : isBakedIntakeBlocked || bakedGoodsWindow.isBlocked
                    ? filledButtonLabel
                    : !isChinChinAvailable
                    ? 'Currently Unavailable'
                    : 'Add Chin Chin to Basket'}
                </button>
              </div>
            </div>
          )}

          {/* 6. MINI PIES (Distinct Meatpie 6/12, Chicken Pie 6/12, Duo Combo Pack of 10 = 5 Chicken + 5 Meat) */}
          {(selectedCategory === 'All' || selectedCategory === 'Snacks') &&
            matchesSearch('mini pies meatpie chicken pie combo pack') && (
            <div
              className={`rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-10 shadow-xs space-y-6 ${
                !isPiesAvailable ? 'bg-gray-50/80 border-gray-300' : ''
              }`}
            >
              {!isPiesAvailable && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs text-red-800">
                  <span className="flex items-center gap-2 font-bold">
                    <XCircle className="w-4 h-4 text-red-600" />
                    Mini Savory Pies Currently Unavailable / Out of Stock
                  </span>
                  <span className="text-[11px] text-red-600 font-medium">Baking paused by studio</span>
                </div>
              )}

              <div className="border-b border-[#D8C4AC] pb-6">
                <div className="flex items-center gap-2 mb-1 min-w-0">
                  <span className="text-[11px] uppercase tracking-wider font-mono text-[#4D0E13] font-semibold block max-w-full overflow-x-auto whitespace-nowrap no-scrollbar">
                    {piesItem?.tagline || 'Savory Golden Pastries'}
                  </span>
                  {!isPiesAvailable && (
                    <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded text-[10px] font-bold shrink-0">
                      Unavailable
                    </span>
                  )}
                </div>
                <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D161A]">
                  Mini Pies — Meatpie, Chicken Pie & Duo Combo
                </h2>
                <p className="text-xs sm:text-sm text-[#735659] mt-1 max-h-16 overflow-y-auto pr-1">
                  {piesItem?.description ||
                    'Order pure packs of 6 or 12 for Mini Meatpie or Mini Chicken Pie, or pick the Duo Combo (5 Chicken + 5 Meat = Pack of 10).'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {PIE_PACKAGES.map((pkg) => {
                  const typeAvail = isPieTypeAvailable(pkg.type);
                  const customPieImg = catalogMedia[getMenuOptionMediaKey('item_mini_pies', pkg.type)];
                  const resolvedPieImg = customPieImg || pkg.imageUrl;
                  return (
                    <div
                      key={pkg.id}
                      className={`rounded-2xl border overflow-hidden flex flex-col justify-between transition ${
                        !typeAvail
                          ? 'bg-gray-50 border-gray-200 opacity-65'
                          : 'border-[#D8C4AC] bg-[#EEE4DA]/60'
                      }`}
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setEnlargedPhoto({
                              url: resolvedPieImg,
                              title: pkg.name,
                              subtitle: piesItem?.optionDescriptions?.[pkg.type] || pkg.desc
                            })
                          }
                          title={`Tap to enlarge ${pkg.name}`}
                          className="aspect-[16/10] w-full overflow-hidden bg-[#D8C4AC] relative block cursor-zoom-in group"
                        >
                          <img
                            src={resolvedPieImg}
                            alt={pkg.name}
                            className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                          />
                          {pkg.type === 'combo' && (
                            <span className="absolute top-3 left-3 rounded-lg bg-[#4D0E13] text-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider shadow-xs">
                              5 Chicken + 5 Meat
                            </span>
                          )}
                          {!typeAvail && (
                            <span className="absolute top-3 right-3 rounded bg-red-600 text-white px-2 py-0.5 text-[10px] font-bold uppercase">
                              Unavailable
                            </span>
                          )}
                        </button>
                        <div className="p-4 space-y-1.5">
                          <h3 className="font-serif font-bold text-lg text-[#2D161A]">{pkg.name}</h3>
                          <p className="text-xs text-[#735659] leading-relaxed">
                            {piesItem?.optionDescriptions?.[pkg.type] || pkg.desc}
                          </p>
                        </div>
                      </div>

                      <div className="p-4 pt-0 space-y-2.5">
                        {pkg.options.map((opt) => {
                          const livePrice = getPieOptionPrice(pkg.type, opt.packSize, opt.price);
                          return (
                            <div
                              key={opt.label}
                              className="flex items-center justify-between gap-2 rounded-xl bg-white border border-[#D8C4AC] p-2.5"
                            >
                              <div>
                                <span className="text-xs font-bold text-[#2D161A] block">{opt.label}</span>
                                <span className="font-mono text-xs font-bold text-[#4D0E13] tabular-nums">
                                  ₦{livePrice.toLocaleString()}
                                </span>
                              </div>
                              <button
                                type="button"
                                disabled={!typeAvail || isBasketDisabled}
                                onClick={() =>
                                  handleAddPiePackage(pkg.name, opt.label, opt.packSize, livePrice, pkg.type)
                                }
                                className="rounded-lg bg-[#4D0E13] hover:bg-[#3D0A0F] disabled:bg-gray-300 text-white px-3 py-1.5 text-xs font-semibold transition flex items-center gap-1 shrink-0"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                {!isBakeryOpen ? 'Closed' : bakedGoodsWindow.isBlocked ? 'Delivery Day' : 'Add'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 7. SMALL CHOPS */}
          {(selectedCategory === 'All' || selectedCategory === 'Small Chops & Protein') &&
            matchesSearch('small chops platters mini midi tray samosa spring roll puff') && (
            <div
              className={`rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-10 shadow-xs space-y-6 ${
                !isSmallChopsAvailable ? 'bg-gray-50/80 border-gray-300' : ''
              }`}
            >
              {!isSmallChopsAvailable && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs text-red-800">
                  <span className="flex items-center gap-2 font-bold">
                    <XCircle className="w-4 h-4 text-red-600" />
                    Small Chops Platters Currently Unavailable / Out of Stock
                  </span>
                  <span className="text-[11px] text-red-600 font-medium">Baking paused by studio</span>
                </div>
              )}

              <div className="border-b border-[#D8C4AC] pb-6">
                <div className="flex items-center gap-2 mb-1 min-w-0">
                  <span className="text-[11px] uppercase tracking-wider font-mono text-[#4D0E13] font-semibold block max-w-full overflow-x-auto whitespace-nowrap no-scrollbar">
                    {smallChopsItem?.tagline || 'Party Platters'}
                  </span>
                  {!isSmallChopsAvailable && (
                    <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded text-[10px] font-bold shrink-0">
                      Unavailable
                    </span>
                  )}
                </div>
                <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D161A]">
                  Small Chops Platters
                </h2>
                <p className="text-xs sm:text-sm text-[#735659] mt-1 max-h-16 overflow-y-auto pr-1">
                  {smallChopsItem?.description ||
                    'Crispy samosas, golden spring rolls, sweet puff puff, and spiced gizzards. Pack sizes: Mini, Midi, Tray (Prices open to change by owner).'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {SMALL_CHOPS_SIZES.map((sc) => {
                  const count = smallChopsCounts[sc.id] || 0;
                  const sizeAvail = isSmallChopsSizeAvailable(sc.id, sc.name);
                  const livePrice = smallChopsItem?.priceMatrix?.[sc.name] ?? sc.price;
                  const scDesc =
                    smallChopsItem?.optionDescriptions?.[sc.id] ||
                    smallChopsItem?.optionDescriptions?.[sc.name] ||
                    sc.desc;
                  const scImg = catalogMedia[getMenuOptionMediaKey('item_small_chops', sc.id)];

                  return (
                    <div
                      key={sc.id}
                      className={`rounded-2xl border p-4 flex items-center justify-between gap-2.5 shadow-2xs ${
                        !sizeAvail
                          ? 'bg-gray-50 border-gray-200 opacity-60'
                          : 'border-[#D8C4AC] bg-[#EEE4DA]/60'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {scImg && (
                          <CatalogPhotoThumb
                            src={scImg}
                            alt={sc.name}
                            sizeClassName="w-10 h-10 mt-0.5"
                            onEnlarge={() =>
                              setEnlargedPhoto({
                                url: scImg,
                                title: sc.name,
                                subtitle: scDesc
                              })
                            }
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h4 className="font-serif font-bold text-base text-[#2D161A] truncate">{sc.name}</h4>
                            {!sizeAvail && (
                              <span className="text-[10px] font-bold uppercase bg-red-100 text-red-700 px-1.5 py-0.2 rounded border border-red-200 shrink-0">
                                Unavailable
                              </span>
                            )}
                          </div>
                          <p className="font-mono text-xs text-[#4D0E13] font-semibold tabular-nums">
                            ₦{livePrice.toLocaleString()}
                          </p>
                          <p className="text-[11px] text-[#735659] mt-0.5">{scDesc}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 rounded-xl bg-white border border-[#D8C4AC] p-1">
                        <button
                          onClick={() => handleSmallChopsChange(sc.id, -1)}
                          disabled={count === 0 || !sizeAvail}
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-[#52393B] hover:bg-[#F6EFEA] disabled:opacity-30"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center font-mono font-bold text-sm text-[#2D161A] tabular-nums">
                          {sizeAvail ? count : 0}
                        </span>
                        <button
                          onClick={() => handleSmallChopsChange(sc.id, 1)}
                          disabled={!sizeAvail}
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-[#52393B] hover:bg-[#F6EFEA] disabled:opacity-30"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-[#D8C4AC] pt-6">
                <div>
                  <span className="text-xs text-[#735659]">
                    Selected Platters ({totalSmallChopsCount}):
                  </span>
                  <div className="text-2xl font-serif font-bold text-[#4D0E13] tabular-nums">
                    ₦{totalSmallChopsPrice.toLocaleString()}
                  </div>
                </div>

                <button
                  onClick={handleAddSmallChops}
                  disabled={totalSmallChopsCount === 0 || !isSmallChopsAvailable || isBasketDisabled}
                  className="w-full sm:w-auto rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] disabled:bg-gray-300 text-white px-8 py-3 text-sm font-semibold transition flex items-center justify-center gap-2 shadow-sm"
                >
                  <ShoppingBag className="w-4 h-4" />
                  {!isBakeryOpen
                    ? 'Bakery Closed'
                    : isBakedIntakeBlocked || bakedGoodsWindow.isBlocked
                    ? filledButtonLabel
                    : !isSmallChopsAvailable
                    ? 'Currently Unavailable'
                    : 'Add Small Chops to Basket'}
                </button>
              </div>
            </div>
          )}

          {/* 8. PEPPERED PROTEIN */}
          {(selectedCategory === 'All' || selectedCategory === 'Small Chops & Protein') &&
            matchesSearch('peppered protein chicken wings drumsticks beef turkey') && (
            <div
              className={`rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-10 shadow-xs space-y-6 ${
                !isProteinAvailable ? 'bg-gray-50/80 border-gray-300' : ''
              }`}
            >
              {!isProteinAvailable && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs text-red-800">
                  <span className="flex items-center gap-2 font-bold">
                    <XCircle className="w-4 h-4 text-red-600" />
                    Peppered Protein Selection Currently Unavailable / Out of Stock
                  </span>
                  <span className="text-[11px] text-red-600 font-medium">Grill paused by studio</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#D8C4AC] pb-6">
                <div>
                  <div className="flex items-center gap-2 mb-1 min-w-0">
                    <span className="text-[11px] uppercase tracking-wider font-mono text-[#4D0E13] font-semibold block max-w-full overflow-x-auto whitespace-nowrap no-scrollbar">
                      {proteinItem?.tagline || 'Savory Grill'}
                    </span>
                    {!isProteinAvailable && (
                      <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded text-[10px] font-bold shrink-0">
                        Unavailable
                      </span>
                    )}
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D161A]">
                    Peppered Protein Selection
                  </h2>
                  <p className="text-xs sm:text-sm text-[#735659] mt-1 max-h-16 overflow-y-auto pr-1">
                    {proteinItem?.description ||
                      'Chicken wings, drumsticks, beef, turkey wings tossed in smoky scotch bonnet pepper reduction.'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#4D0E13]">Portion Size:</span>
                  {(['midi', 'tray'] as const).map((sz) => {
                    const szAvail = isProteinSizeAvailable(sz);
                    return (
                      <button
                        key={sz}
                        disabled={!szAvail}
                        onClick={() => setProteinSize(sz)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase transition ${
                          !szAvail
                            ? 'bg-gray-100 text-gray-400 line-through cursor-not-allowed border border-gray-200'
                            : proteinSize === sz
                            ? 'bg-[#4D0E13] text-white shadow-xs'
                            : 'bg-[#EEE4DA] text-[#52393B] border border-[#D8C4AC] hover:bg-[#F6EFEA]'
                        }`}
                      >
                        {sz} Portions {!szAvail ? '(Out of Stock)' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {PEPPERED_PROTEIN_ITEMS.map((item) => {
                  const count = proteinCounts[item.id] || 0;
                  const fallback = proteinSize === 'tray' ? item.trayPrice : item.midiPrice;
                  const price = getProteinLivePrice(item.id, proteinSize || 'midi', fallback);
                  const itemAvail = isProteinItemAvailable(item.id, item.name);
                  const protDesc =
                    proteinItem?.optionDescriptions?.[item.id] ||
                    proteinItem?.optionDescriptions?.[item.name] ||
                    item.desc;
                  const protImg = catalogMedia[getMenuOptionMediaKey('item_peppered_protein', item.id)];

                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-4 flex items-center justify-between gap-2.5 shadow-2xs ${
                        !itemAvail
                          ? 'bg-gray-50 border-gray-200 opacity-60'
                          : 'border-[#D8C4AC] bg-[#EEE4DA]/60'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {protImg && (
                          <CatalogPhotoThumb
                            src={protImg}
                            alt={item.name}
                            sizeClassName="w-10 h-10 mt-0.5"
                            onEnlarge={() =>
                              setEnlargedPhoto({
                                url: protImg,
                                title: item.name,
                                subtitle: protDesc
                              })
                            }
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h4 className="font-serif font-bold text-base text-[#2D161A] truncate">{item.name}</h4>
                            {!itemAvail && (
                              <span className="text-[10px] font-bold uppercase bg-red-100 text-red-700 px-1.5 py-0.2 rounded border border-red-200 shrink-0">
                                Unavailable
                              </span>
                            )}
                          </div>
                          <p className="font-mono text-xs text-[#4D0E13] font-semibold tabular-nums">
                            {proteinSize
                              ? `₦${price.toLocaleString()} (${proteinSize.toUpperCase()})`
                              : `From ₦${item.midiPrice.toLocaleString()} · Pick size`}
                          </p>
                          <p className="text-[11px] text-[#735659] mt-0.5">{protDesc}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 rounded-xl bg-white border border-[#D8C4AC] p-1">
                        <button
                          onClick={() => handleProteinChange(item.id, -1)}
                          disabled={count === 0 || !itemAvail || !proteinSize}
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-[#52393B] hover:bg-[#F6EFEA] disabled:opacity-30"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center font-mono font-bold text-sm text-[#2D161A] tabular-nums">
                          {itemAvail ? count : 0}
                        </span>
                        <button
                          onClick={() => handleProteinChange(item.id, 1)}
                          disabled={!itemAvail || !proteinSize}
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-[#52393B] hover:bg-[#F6EFEA] disabled:opacity-30"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-[#D8C4AC] pt-6">
                <div>
                  <span className="text-xs text-[#735659]">
                    {proteinSize
                      ? `Protein Total (${totalProteins} items · ${proteinSize.toUpperCase()}):`
                      : 'Select MIDI or TRAY portion size above to calculate total:'}
                  </span>
                  <div className="text-2xl font-serif font-bold text-[#4D0E13] tabular-nums">
                    ₦{totalProteinPrice.toLocaleString()}
                  </div>
                </div>

                <button
                  onClick={handleAddProtein}
                  disabled={!proteinSize || totalProteins === 0 || !isProteinAvailable || isBasketDisabled}
                  className="w-full sm:w-auto rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] disabled:bg-gray-300 text-white px-8 py-3 text-sm font-semibold transition flex items-center justify-center gap-2 shadow-sm"
                >
                  <ShoppingBag className="w-4 h-4" />
                  {!isBakeryOpen
                    ? 'Bakery Closed'
                    : isBakedIntakeBlocked || bakedGoodsWindow.isBlocked
                    ? filledButtonLabel
                    : !isProteinAvailable
                    ? 'Currently Unavailable'
                    : 'Add Peppered Protein to Basket'}
                </button>
              </div>
            </div>
          )}

          {/* 9. PLAIN CAKES MULTI-ORDER BUILDER (1 Flavor per Cake · Up to 6 Cakes per Batch · Best Paired Fillings) */}
          {(selectedCategory === 'All' || selectedCategory === 'Plain Cakes') &&
            matchesSearch('plain cakes unfrosted sponge circle square vanilla red velvet chocolate') && (
            <div
              className={`rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-10 shadow-xs space-y-6 ${
                !isPlainCakesAvailable ? 'bg-gray-50/80 border-gray-300' : ''
              }`}
            >
              {!isPlainCakesAvailable && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs text-red-800">
                  <span className="flex items-center gap-2 font-bold">
                    <XCircle className="w-4 h-4 text-red-600" />
                    Plain Cakes Currently Unavailable / Out of Stock
                  </span>
                  <span className="text-[11px] text-red-600 font-medium">Baking paused by studio</span>
                </div>
              )}

              <div className="border-b border-[#D8C4AC] pb-6">
                <div className="flex items-center gap-2 mb-1 min-w-0">
                  <span className="text-[11px] uppercase tracking-wider font-mono text-[#4D0E13] font-semibold block max-w-full overflow-x-auto whitespace-nowrap no-scrollbar">
                    {plainCakesItem?.tagline || "Decorator's Unfrosted Canvas"}
                  </span>
                  {!isPlainCakesAvailable && (
                    <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded text-[10px] font-bold shrink-0">
                      Unavailable
                    </span>
                  )}
                </div>
                <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D161A]">
                  Plain Cakes Batch Builder
                </h2>
                <p className="text-xs sm:text-sm text-[#735659] mt-1 max-h-16 overflow-y-auto pr-1">
                  {plainCakesItem?.description ||
                    'Select one flavor, shape, and size (5"–14") per plain cake, plus optional filling. Add up to 6 different or identical cakes per batch. No frosting.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="font-semibold text-[#4D0E13] block mb-1">Shape:</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Circle', 'Square'] as const).map((s) => (
                      <button
                        key={s}
                        disabled={!isPlainCakesAvailable}
                        onClick={() => setPlainShape(s)}
                        className={`py-2.5 rounded-xl border text-center font-bold transition disabled:opacity-50 ${
                          plainShape === s
                            ? 'bg-[#4D0E13] text-white border-[#4D0E13]'
                            : 'bg-white border-[#D8C4AC] text-[#52393B] hover:bg-[#F6EFEA]'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-[#4D0E13] block mb-1">Size (Inches):</label>
                  <select
                    disabled={!isPlainCakesAvailable}
                    value={plainInches ?? ''}
                    onChange={(e) => setPlainInches(e.target.value ? parseInt(e.target.value, 10) : null)}
                    className="w-full rounded-xl border border-[#D8C4AC] bg-white p-2.5 text-xs font-bold text-[#2D161A] disabled:opacity-50 focus:border-[#4D0E13] focus:outline-none"
                  >
                    <option value="">-- Choose Size --</option>
                    {[5, 6, 7, 8, 9, 10, 12, 14].map((inch) => {
                      const inchAvail = isInchAvailable(inch);
                      return (
                        <option key={inch} value={inch} disabled={!inchAvail}>
                          {inch} Inches {!inchAvail ? '(Unavailable - Out of Stock)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Plain Cake Flavours Box (Restored 2-column centered layout) */}
              <div className="rounded-2xl border border-[#D8C4AC] bg-[#FBF7F2] p-4 sm:p-5 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-mono font-bold tracking-wider uppercase text-[#4A0E17]">
                    CAKE FLAVOUR (SINGLE FLAVOUR PER CAKE)
                  </h4>
                  <span className="inline-block rounded-full bg-white border border-[#C8A49F] px-3 py-1 text-[11px] font-bold text-[#4A0E17]">
                    {plainFlavor || 'None selected'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {livePlainFlavors.map((fl) => {
                    const isSel = plainFlavor === fl;
                    const flAvail = isPlainFlavorAvailable(fl);
                    const flImg = catalogMedia[getMenuOptionMediaKey('item_plain_cakes', fl)];
                    const flTagline =
                      plainCakesItem?.flavorDescriptions?.[fl] ||
                      studioTaglines.customCakeFlavorTaglines[fl];
                    const liveFlPrice =
                      plainShape && plainInches
                        ? `₦${getPlainCakeLivePrice(plainInches, fl, plainShape).toLocaleString()}`
                        : undefined;
                    return (
                      <CakeFlavorOptionCard
                        key={fl}
                        flavor={fl}
                        tagline={flTagline}
                        priceLabel={liveFlPrice}
                        selected={isSel}
                        available={flAvail}
                        unavailableLabel="Out of stock"
                        imageUrl={flImg}
                        onSelect={() => setPlainFlavor(fl)}
                        onEnlargeImage={() =>
                          flImg &&
                          setEnlargedPhoto({
                            url: flImg,
                            title: `Plain Cake · ${fl}`,
                            subtitle: flTagline
                          })
                        }
                      />
                    );
                  })}
                </div>
              </div>

              {/* Optional Fillings — Cake Studio 2-Column Pill-Box Design */}
              <div className="rounded-2xl border border-[#D8C4AC] bg-[#FBF7F2] p-4 sm:p-5 space-y-3.5 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[#4A0E17]">
                      Optional Filling (Max 1 per cake flavor)
                    </h4>
                    <p className="text-[11px] text-[#735659] mt-0.5">
                      {plainFlavor ? (
                        <>
                          You can pick 1 filling for <strong className="text-[#4A0E17]">{plainFlavor}</strong> (best pairings are marked). Leave empty or select No Filling for Sponge only (₦0).
                        </>
                      ) : (
                        'You can pick 1 filling per cake flavour. Pick a flavour above to see best pairings, or select No Filling for Sponge only (₦0).'
                      )}
                    </p>
                  </div>
                  <span className="inline-block rounded-full bg-white border border-[#C8A49F] px-3 py-1 text-[11px] font-bold text-[#4A0E17] tabular-nums shrink-0">
                    {plainFillings.length === 0 ? 'Unfilled (₦0)' : '1 of 1 selected'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  {/* ✓ No Filling pill option inline in the 2-column grid */}
                  <button
                    type="button"
                    disabled={!isPlainCakesAvailable}
                    onClick={() => setPlainFillings([])}
                    className={`min-h-[56px] px-3.5 py-2.5 rounded-3xl border transition flex flex-col items-center justify-center text-center disabled:opacity-50 ${
                      plainFillings.length === 0
                        ? 'bg-[#4A0E17] text-white border-[#4A0E17] font-semibold shadow-sm'
                        : 'bg-white text-[#2D161A] border-[#D8C4AC] font-medium hover:bg-[#F6EFEA]'
                    }`}
                  >
                    <span className="text-xs leading-tight">✓ No Filling</span>
                    <span
                      className={`text-[10px] font-mono mt-0.5 ${
                        plainFillings.length === 0 ? 'text-white/80' : 'text-[#735659]'
                      }`}
                    >
                      Sponge only · ₦0
                    </span>
                  </button>

                  {cakeFillings.map((fil) => {
                    const isFilAvail = fil.available !== false;
                    const isSel = plainFillings.includes(fil.id) && isFilAvail;
                    const isBestPair =
                      isFilAvail &&
                      Boolean(plainFlavor) &&
                      flavorMatchesBestPairing([plainFlavor], fil.bestPairingFlavors);
                    const filImg = catalogMedia[getFillingMediaKey(fil.id)];
                    return (
                      <button
                        key={fil.id}
                        type="button"
                        disabled={!isPlainCakesAvailable || !isFilAvail}
                        onClick={() => togglePlainFilling(fil.id)}
                        className={`min-h-[60px] px-3 py-2.5 rounded-3xl border transition flex items-center gap-2.5 text-left disabled:opacity-50 ${
                          !isFilAvail
                            ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed opacity-60'
                            : isSel
                            ? 'bg-[#4A0E17] text-white border-[#4A0E17] font-semibold shadow-sm'
                            : isBestPair
                            ? 'bg-white text-[#2D161A] border-[#B98E89] font-medium hover:bg-[#F6EFEA]'
                            : 'bg-white text-[#2D161A] border-[#D8C4AC] font-medium hover:bg-[#F6EFEA]'
                        }`}
                      >
                        {filImg && (
                          <CatalogPhotoThumb
                            src={filImg}
                            alt={fil.name}
                            sizeClassName="w-8 h-8"
                            insideInteractiveControl
                            onEnlarge={() =>
                              setEnlargedPhoto({
                                url: filImg,
                                title: fil.name,
                                subtitle: fil.description
                              })
                            }
                          />
                        )}
                        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                          <span className="text-xs leading-snug line-clamp-2 flex items-center gap-1">
                            {isSel && <Check className="w-3 h-3 shrink-0" />}
                            <span>{fil.name}</span>
                          </span>
                          <span
                            className={`text-[10px] font-mono tabular-nums ${
                              !isFilAvail
                                ? 'text-red-600 font-semibold'
                                : isSel
                                ? 'text-white/90'
                                : 'text-[#4A0E17] font-bold'
                            }`}
                          >
                            {!isFilAvail ? 'Out of stock' : `+₦${fil.price.toLocaleString()}`}
                          </span>
                          {isBestPair && (
                            <span
                              className={`inline-flex items-center gap-1 text-[9px] font-medium leading-none mt-0.5 ${
                                isSel ? 'text-[#F3D7D0]' : 'text-[#8E2A37]'
                              }`}
                            >
                              <Star className="w-2.5 h-2.5 fill-current shrink-0" />
                              Best Pairing
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#EEE4DA] border border-[#D8C4AC] flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <span className="text-xs text-[#4D0E13] font-semibold block">
                    Current Single Cake Configuration:
                  </span>
                  <p className="font-serif font-bold text-base text-[#2D161A]">
                    {isPlainCakeCurrentComplete
                      ? `${plainShape} · ${plainInches}" · ${plainFlavor}`
                      : 'Select Shape, Size & Flavor above to configure'}
                  </p>
                  <span className="font-mono text-sm font-bold text-[#4D0E13] tabular-nums">
                    ₦{currentPlainCakePrice.toLocaleString()} (No frosting)
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleAddCurrentPlainCakeToBatch}
                  disabled={
                    !isPlainCakesAvailable ||
                    !isPlainCakeCurrentComplete ||
                    (plainInches !== null && !isInchAvailable(plainInches)) ||
                    builtPlainCakes.length >= 6 ||
                    isBasketDisabled
                  }
                  className="rounded-xl border border-[#4D0E13] bg-white hover:bg-[#F6EFEA] text-[#4D0E13] px-5 py-2.5 text-xs font-bold transition flex items-center gap-1.5 shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Plus className="w-4 h-4 text-[#4D0E13]" />
                  Add Cake to Batch ({builtPlainCakes.length}/6)
                </button>
              </div>

              {builtPlainCakes.length > 0 && (
                <div className="rounded-2xl border border-[#C8A49F] bg-[#F6EFEA]/60 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#4D0E13] flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-[#4D0E13]" />
                      Built Plain Cakes Batch ({builtPlainCakes.length}/6)
                    </h4>
                  </div>

                  <div className="space-y-2">
                    {builtPlainCakes.map((c, idx) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between p-3 rounded-xl bg-white border border-[#C8A49F] text-xs"
                      >
                        <div>
                          <strong>Cake #{idx + 1}:</strong> {c.shape} · {c.inches}&quot; · Flavor: {c.flavor} · Filling:{' '}
                          {c.fillings.length > 0
                            ? cakeFillings.find((x) => x.id === c.fillings[0])?.name || '1 selected'
                            : 'None'}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-bold text-[#4D0E13] tabular-nums">
                            ₦{c.price.toLocaleString()}
                          </span>
                          <button
                            onClick={() => handleRemoveBuiltPlainCake(c.id)}
                            className="text-red-600 hover:text-red-700 p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-[#D8C4AC] pt-6">
                <div>
                  <span className="text-xs text-[#735659]">
                    {builtPlainCakes.length > 0
                      ? `Batch Total (${builtPlainCakes.length} plain cakes):`
                      : 'Unfrosted Cake Price:'}
                  </span>
                  <div className="text-2xl font-serif font-bold text-[#4D0E13] tabular-nums">
                    ₦
                    {(
                      builtPlainCakes.reduce((s, c) => s + c.price, 0) || currentPlainCakePrice
                    ).toLocaleString()}
                  </div>
                </div>

                <button
                  onClick={handleCheckoutAllPlainCakes}
                  disabled={
                    isBasketDisabled ||
                    !isPlainCakesAvailable ||
                    (builtPlainCakes.length === 0 &&
                      (!isPlainCakeCurrentComplete || (plainInches !== null && !isInchAvailable(plainInches))))
                  }
                  className="w-full sm:w-auto rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] disabled:bg-gray-300 text-white px-8 py-3 text-sm font-semibold transition flex items-center justify-center gap-2 shadow-sm"
                >
                  <ShoppingBag className="w-4 h-4" />
                  {!isBakeryOpen
                    ? 'Bakery Closed'
                    : isBakedIntakeBlocked || bakedGoodsWindow.isBlocked
                    ? filledButtonLabel
                    : !isPlainCakesAvailable
                    ? 'Currently Unavailable'
                    : builtPlainCakes.length > 0
                    ? `Add All ${builtPlainCakes.length} Plain Cakes to Basket`
                    : 'Add Plain Cake to Basket'}
                </button>
              </div>
            </div>
          )}
          {/* 9B. CAKE LOAF BUILDER (Sizes 6", 7", 8" + Flavor & Custom Flavor Pricing) */}
          {(selectedCategory === 'All' || selectedCategory === 'Cake Loaves') &&
            matchesSearch('cake loaf loaves size 6 7 8 custom flavor vanilla chocolate red velvet lemon orange coconut oreo carrot marble buttermilk') && (
            <div
              className={`rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-10 shadow-xs space-y-6 ${
                !isCakeLoafProductAvailable ? 'bg-gray-50/80 border-gray-300' : ''
              }`}
            >
              {!isCakeLoafProductAvailable && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-xs text-red-800">
                  <span className="flex items-center gap-2 font-bold">
                    <XCircle className="w-4 h-4 text-red-600" />
                    Cake Loaf Currently Not available
                  </span>
                  <span className="text-[11px] text-red-600 font-medium">Baking paused by studio</span>
                </div>
              )}

              <div className="border-b border-[#D8C4AC] pb-6">
                <div className="flex items-center gap-2 mb-1 min-w-0">
                  <span className="text-[11px] uppercase tracking-wider font-mono text-[#4D0E13] font-semibold block max-w-full overflow-x-auto whitespace-nowrap no-scrollbar">
                    {cakeLoafItem?.tagline || 'Artisan Sliced & Whole Tea Loaves'}
                  </span>
                  {!isCakeLoafProductAvailable && (
                    <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded text-[10px] font-bold shrink-0">
                      Not available
                    </span>
                  )}
                </div>
                <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D161A]">
                  Cake Loaf (Sizes 6&quot;, 7&quot;, 8&quot;)
                </h2>
                <p className="text-xs sm:text-sm text-[#735659] mt-1 max-h-16 overflow-y-auto pr-1">
                  {cakeLoafItem?.description ||
                    'Tender bakery-style cake loaves baked to order in Sizes 6", 7", and 8". Pick your size and preferred or custom flavor to see live pricing.'}
                </p>
              </div>

              <div className="space-y-5 text-xs">
                {/* Size Selection (6, 7, 8) */}
                <div className="space-y-2">
                  <label className="font-semibold text-[#4D0E13] block">
                    1. Choose Loaf Size (6, 7, or 8):
                  </label>
                  <div className="grid grid-cols-3 gap-2 max-w-xl">
                    {liveCakeLoafSizes.map((sz) => {
                      const szAvail = isCakeLoafSizeAvailable(sz);
                      const isSel = cakeLoafSize === sz;
                      const previewPrice =
                        cakeLoafSelection.matchedFlavor && szAvail
                          ? getCakeLoafUnitPriceForSize(sz, cakeLoafSelection.matchedFlavor)
                          : null;
                      const comboAvail = cakeLoafSelection.matchedFlavor
                        ? cakeLoafItem?.optionAvailability?.[`${sz} · ${cakeLoafSelection.matchedFlavor}`] !== false
                        : true;
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setCakeLoafSize(sz)}
                          className={`p-3 rounded-xl border text-center transition flex flex-col items-center gap-0.5 ${
                            isSel
                              ? 'bg-[#4D0E13] text-white border-[#4D0E13] shadow-xs'
                              : !szAvail
                              ? 'bg-gray-100 border-gray-200 text-gray-500 hover:bg-gray-200/70'
                              : 'bg-white border-[#D8C4AC] text-[#2D161A] hover:bg-[#F6EFEA]'
                          }`}
                        >
                          <span className="font-serif font-bold text-sm">Size {sz}&quot;</span>
                          <span
                            className={`text-[10px] font-mono tabular-nums ${
                              isSel ? 'text-[#EEE4DA]' : !szAvail || !comboAvail ? 'text-red-600 font-semibold' : 'text-[#735659]'
                            }`}
                          >
                            {!szAvail || !comboAvail
                              ? 'Not available'
                              : previewPrice
                              ? `₦${previewPrice.toLocaleString()}`
                              : `${sz} Inch Loaf`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Flavor & Custom Flavor Selection (Restored 2-column box design) */}
                <div className="rounded-2xl border border-[#D8C4AC] bg-[#FBF7F2] p-4 sm:p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-mono font-bold tracking-wider uppercase text-[#4A0E17]">
                      2. CAKE LOAF FLAVOURS (PRICE UPDATES INSTANTLY)
                    </h4>
                    <span className="inline-block rounded-full bg-white border border-[#C8A49F] px-3 py-1 text-[11px] font-bold text-[#4A0E17]">
                      {cakeLoafSelection.hasFlavor ? cakeLoafSelection.displayFlavor : 'None selected'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {liveCakeLoafFlavors.map((fl) => {
                      const isSel = cakeLoafFlavorChoice === fl;
                      const flAvail = isCakeLoafFlavorOptionAvailable(fl);
                      const comboAvail =
                        cakeLoafSize !== null
                          ? cakeLoafItem?.optionAvailability?.[`${cakeLoafSize} · ${fl}`] !== false
                          : true;
                      const isRowAvail = flAvail && comboAvail;
                      const flImg = catalogMedia[getMenuOptionMediaKey('item_cake_loaf', fl)];
                      const flTagline =
                        cakeLoafItem?.flavorDescriptions?.[fl] ||
                        studioTaglines.customCakeFlavorTaglines[fl];
                      const loafSizePrice =
                        cakeLoafSize !== null && isRowAvail
                          ? `₦${getCakeLoafUnitPriceForSize(cakeLoafSize, fl).toLocaleString()}`
                          : undefined;
                      return (
                        <CakeFlavorOptionCard
                          key={fl}
                          flavor={fl}
                          tagline={flTagline}
                          priceLabel={loafSizePrice}
                          selected={isSel}
                          available={isRowAvail}
                          unavailableLabel="Not available"
                          imageUrl={flImg}
                          onSelect={() => setCakeLoafFlavorChoice(fl)}
                          onEnlargeImage={() =>
                            flImg &&
                            setEnlargedPhoto({
                              url: flImg,
                              title: `Cake Loaf · ${fl}`,
                              subtitle: flTagline
                            })
                          }
                        />
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setCakeLoafFlavorChoice('__CUSTOM__')}
                      className={`min-h-[74px] w-full px-3 py-3 rounded-2xl border transition flex flex-col items-center justify-center text-center gap-0.5 ${
                        cakeLoafFlavorChoice === '__CUSTOM__'
                          ? 'bg-[#4D0E13] text-white border-[#4D0E13] shadow-xs'
                          : 'bg-[#EEE4DA] border-[#C8A49F] text-[#4D0E13] hover:bg-[#F6EFEA]'
                      }`}
                    >
                      <span className="font-semibold text-[13px] sm:text-sm leading-snug">
                        + Custom Flavor
                      </span>
                      <span
                        className={`text-[11px] font-normal leading-tight ${
                          cakeLoafFlavorChoice === '__CUSTOM__' ? 'text-white/80' : 'text-[#735659]'
                        }`}
                      >
                        Request a custom flavour
                      </span>
                    </button>
                  </div>

                  {cakeLoafFlavorChoice === '__CUSTOM__' && (
                    <div className="rounded-2xl border border-[#C8A49F] bg-white p-3.5 space-y-2">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[#4D0E13] block">
                        Enter Custom Flavor Name
                      </label>
                      <input
                        type="text"
                        value={cakeLoafCustomFlavor}
                        onChange={(e) => setCakeLoafCustomFlavor(e.target.value)}
                        placeholder="Type any flavor (e.g. Vanilla, Red Velvet, Strawberry)..."
                        className="w-full rounded-xl border border-[#D8C4AC] bg-white px-3 py-2 text-xs font-medium text-[#2D161A] placeholder-[#9D8580] focus:border-[#4D0E13] focus:outline-none"
                      />
                      <p className="text-[11px] text-[#735659]">
                        Available custom &amp; bakehouse flavors display their live price immediately. Flavors not offered show <strong>Not available</strong>.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Live Price & Availability Preview Box */}
              <div
                className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  cakeLoafSelection.hasFlavor && !cakeLoafSelection.available
                    ? 'bg-red-50 border-red-200'
                    : 'bg-[#EEE4DA] border-[#D8C4AC]'
                }`}
              >
                <div className="space-y-1">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#4D0E13] font-semibold block">
                    {cakeLoafSelection.hasFlavor
                      ? cakeLoafSize
                        ? `Size ${cakeLoafSize}" · ${cakeLoafSelection.displayFlavor}`
                        : `Flavor: ${cakeLoafSelection.displayFlavor}`
                      : 'Select or Type Any Flavor Above'}
                  </span>

                  {!cakeLoafSelection.hasFlavor ? (
                    <div className="text-base font-serif font-bold text-[#735659]">
                      Pick any flavor to reveal the price
                    </div>
                  ) : !cakeLoafSelection.available ? (
                    <div className="flex items-center gap-2 text-xl sm:text-2xl font-serif font-bold text-red-700">
                      <XCircle className="w-5 h-5 shrink-0" />
                      <span>Not available</span>
                    </div>
                  ) : cakeLoafSize === null ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {liveCakeLoafSizes.map((sz) => {
                        const comboAvail =
                          isCakeLoafSizeAvailable(sz) &&
                          cakeLoafItem?.optionAvailability?.[`${sz} · ${cakeLoafSelection.matchedFlavor}`] !== false;
                        const p = getCakeLoafUnitPriceForSize(sz, cakeLoafSelection.matchedFlavor!);
                        return (
                          <span
                            key={sz}
                            className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold border ${
                              comboAvail && p > 0
                                ? 'bg-white border-[#C8A49F] text-[#4D0E13]'
                                : 'bg-red-100 border-red-200 text-red-700'
                            }`}
                          >
                            Size {sz}&quot;: {comboAvail && p > 0 ? `₦${p.toLocaleString()}` : 'Not available'}
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-2xl sm:text-3xl font-serif font-bold text-[#4D0E13] tabular-nums">
                        ₦{(cakeLoafSelection.price * cakeLoafQty).toLocaleString()}
                      </span>
                      {cakeLoafQty > 1 && (
                        <span className="text-xs font-mono text-[#735659] tabular-nums">
                          (₦{cakeLoafSelection.price.toLocaleString()} each × {cakeLoafQty})
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2 bg-white border border-[#D8C4AC] rounded-xl px-2.5 py-1.5">
                    <span className="text-[11px] font-semibold text-[#735659]">Qty:</span>
                    <button
                      type="button"
                      onClick={() => setCakeLoafQty((q) => Math.max(1, q - 1))}
                      className="w-7 h-7 rounded-lg bg-[#EEE4DA] hover:bg-[#D8C4AC] flex items-center justify-center text-[#34080C]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center font-mono font-bold text-sm text-[#2D161A] tabular-nums">
                      {cakeLoafQty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCakeLoafQty((q) => q + 1)}
                      className="w-7 h-7 rounded-lg bg-[#EEE4DA] hover:bg-[#D8C4AC] flex items-center justify-center text-[#34080C]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddCakeLoaf}
                    disabled={
                      isBasketDisabled ||
                      !isCakeLoafProductAvailable ||
                      !cakeLoafSize ||
                      !cakeLoafSelection.hasFlavor ||
                      !cakeLoafSelection.available
                    }
                    className="rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] disabled:bg-gray-300 text-white px-7 py-3 text-sm font-semibold transition flex items-center justify-center gap-2 shadow-sm"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {!isBakeryOpen
                      ? 'Bakery Closed'
                      : isBakedIntakeBlocked || bakedGoodsWindow.isBlocked
                      ? filledButtonLabel
                      : !cakeLoafSelection.hasFlavor
                      ? 'Pick a Flavor'
                      : !cakeLoafSelection.available
                      ? 'Not available'
                      : !cakeLoafSize
                      ? 'Select Size 6, 7, or 8'
                      : 'Add Cake Loaf to Basket'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 10. CUSTOM ADDED STUDIO SPECIALS */}
          {(() => {
            const customAddedItems = menuItems.filter(
              (m) =>
                m.id.startsWith('item_custom_') &&
                (selectedCategory === 'All' || m.category === selectedCategory) &&
                matchesSearch(`${m.name} ${m.category} ${m.description}`)
            );
            if (customAddedItems.length === 0) return null;
            return (
              <div className="rounded-3xl bg-white border border-[#D8C4AC] p-6 sm:p-10 shadow-xs space-y-6">
                <div className="border-b border-[#D8C4AC] pb-5">
                  <span className="text-[11px] uppercase tracking-wider font-mono text-[#4D0E13] font-semibold">
                    Chef's Special Releases
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D161A]">
                    Studio Limited Treats
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {customAddedItems.map((ci) => {
                    const avail = isProductAvailable(ci);
                    const customFlavors = ci.flavorOptions || [];
                    const selectedFlav = customFlavors.includes(customFlavorSelections[ci.id] || '')
                      ? customFlavorSelections[ci.id]
                      : '';
                    const missingFlavorPick = customFlavors.length > 0 && !selectedFlav;
                    const selectedFlavAvail = selectedFlav ? ci.optionAvailability?.[selectedFlav] !== false : true;
                    const price =
                      selectedFlav && ci.priceMatrix?.[selectedFlav] !== undefined
                        ? ci.priceMatrix[selectedFlav]
                        : (ci.basePrice ?? 3500);
                    return (
                      <div
                        key={ci.id}
                        className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
                          !avail
                            ? 'bg-gray-50 border-gray-200 opacity-65'
                            : 'bg-[#EEE4DA]/60 border-[#D8C4AC]'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex items-start gap-2.5 min-w-0">
                              {catalogMedia[getMenuProductMediaKey(ci.id)] && (
                                <CatalogPhotoThumb
                                  src={catalogMedia[getMenuProductMediaKey(ci.id)]}
                                  alt={ci.name}
                                  sizeClassName="w-11 h-11 mt-0.5"
                                  onEnlarge={() =>
                                    setEnlargedPhoto({
                                      url: catalogMedia[getMenuProductMediaKey(ci.id)],
                                      title: ci.name,
                                      subtitle: ci.description
                                    })
                                  }
                                />
                              )}
                              <div className="min-w-0">
                                {ci.tagline && (
                                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#4D0E13] font-semibold block max-w-full overflow-x-auto whitespace-nowrap no-scrollbar">
                                    {ci.tagline}
                                  </span>
                                )}
                                <h3 className="font-serif font-bold text-lg text-[#2D161A] truncate">{ci.name}</h3>
                              </div>
                            </div>
                            {!avail && (
                              <span className="text-[10px] font-bold uppercase bg-red-100 text-red-700 px-2 py-0.5 rounded border border-red-200 shrink-0">
                                Unavailable
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-mono text-[#4D0E13] font-bold tabular-nums block">
                            ₦{price.toLocaleString()} · {ci.category}
                          </span>
                          <p className="text-xs text-[#735659] max-h-16 overflow-y-auto pr-1">{ci.description}</p>
                          {customFlavors.length > 0 && (
                            <div className="space-y-1.5 pt-1">
                              <div className="grid grid-cols-2 gap-2">
                                {customFlavors.map((fl) => {
                                  const flAvail = ci.optionAvailability?.[fl] !== false;
                                  const isSel = selectedFlav === fl;
                                  const flImg = catalogMedia[getMenuOptionMediaKey(ci.id, fl)];
                                  const flTagline =
                                    ci.flavorDescriptions?.[fl] ||
                                    studioTaglines.customCakeFlavorTaglines[fl];
                                  const flPrice =
                                    ci.priceMatrix?.[fl] !== undefined
                                      ? `₦${ci.priceMatrix[fl].toLocaleString()}`
                                      : undefined;
                                  return (
                                    <CakeFlavorOptionCard
                                      key={fl}
                                      flavor={fl}
                                      tagline={flTagline}
                                      priceLabel={flPrice}
                                      selected={isSel}
                                      available={flAvail}
                                      imageUrl={flImg}
                                      compact
                                      onSelect={() =>
                                        setCustomFlavorSelections((prev) => ({ ...prev, [ci.id]: fl }))
                                      }
                                      onEnlargeImage={() =>
                                        flImg &&
                                        setEnlargedPhoto({
                                          url: flImg,
                                          title: `${ci.name} · ${fl}`,
                                          subtitle: flTagline
                                        })
                                      }
                                    />
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={isBasketDisabled || !avail || !selectedFlavAvail || missingFlavorPick}
                          onClick={() => {
                            if (isBasketDisabled) {
                              showToast(
                                !isBakeryOpen
                                  ? 'Bakery is currently closed.'
                                  : isBakedIntakeBlocked
                                  ? bakedFilledMessage
                                  : bakedGoodsWindow.reason,
                                'warning'
                              );
                              return;
                            }
                            addToCart({
                              type: 'menu_item',
                              name: ci.name,
                              category: ci.category,
                              details: selectedFlav ? `Flavor: ${selectedFlav} · ${ci.description}` : ci.description,
                              quantity: 1,
                              unitPrice: price
                            });
                            showToast(`Added ${ci.name}${selectedFlav ? ` (${selectedFlav})` : ''} to basket!`, 'success', true);
                          }}
                          className="w-full rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] disabled:bg-gray-300 text-white py-2.5 text-xs font-semibold transition flex items-center justify-center gap-1.5"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          {!isBakeryOpen
                            ? 'Bakery Closed'
                            : isBakedIntakeBlocked || bakedGoodsWindow.isBlocked
                            ? filledButtonLabel
                            : !avail
                            ? 'Unavailable'
                            : missingFlavorPick
                            ? 'Select a Flavor First'
                            : !selectedFlavAvail
                            ? 'Flavor Out of Stock'
                            : 'Add to Basket'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      <CatalogPhotoLightbox
        photo={enlargedPhoto}
        onClose={() => setEnlargedPhoto(null)}
      />
    </div>
  );
};
