import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Heart, MapPin, Minus, Package, Plus, RefreshCw, Search, ShieldCheck, ShoppingBag, Sun, Trash2 } from 'lucide-react';
import {
  BusinessSettings,
  CategoryRecord,
  LangCode,
  OrderRecord,
  PackagingCode,
  PackagingType,
  PaymentMethod,
  Product,
  PurchaseType,
  ServiceablePincode
} from '../lib/types';
import { ASSETS, DOMBIVLI_VILLAGES, UNIT_OPTIONS } from '../lib/defaults';
import { formatCategoryCode, formatINR, formatPackaging, getLocalizedDesc, getLocalizedName, tr, TRANSLATIONS } from '../lib/i18n';
import { ProductVisual } from './ProductVisual';

interface QuickOrderLine {
  key: string;
  product: Product;
  unitValue: string;
  unitLabel: string;
  unitPrice: number;
  quantity: number;
  purchaseType: PurchaseType;
  packagingType: PackagingCode;
  depositPerUnit: number;
  packagingChargePerUnit: number;
}

function parseUnitMeta(val: string): { dim: 'vol' | 'wt' | 'cnt'; amount: number } {
  const s = val.trim().toLowerCase();
  if (s.includes('ml')) {
    const n = parseFloat(s) || 500;
    return { dim: 'vol', amount: n };
  }
  if (s.includes('litre') || s.includes('liter') || s.endsWith('l')) {
    const n = parseFloat(s) || 1;
    return { dim: 'vol', amount: n * 1000 };
  }
  if (s.includes('kg')) {
    const n = parseFloat(s) || 1;
    return { dim: 'wt', amount: n * 1000 };
  }
  if (s.includes('g')) {
    const n = parseFloat(s) || 500;
    return { dim: 'wt', amount: n };
  }
  return { dim: 'cnt', amount: 1 };
}

interface Props {
  lang: LangCode;
  products: Product[];
  categories: CategoryRecord[];
  packagingTypes: PackagingType[];
  settings: BusinessSettings;
  pincodes: ServiceablePincode[];
  wishlistIds: string[];
  user: { uid: string; email: string | null; displayName: string | null } | null;
  onSignIn: () => Promise<void>;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product, purchaseType: PurchaseType, packagingType: PackagingCode) => void;
  onQuickPlaceOrder: (order: OrderRecord) => Promise<void>;
  onGoToSubscribe: (product: Product) => void;
}

export const StorefrontView: React.FC<Props> = ({
  lang,
  products,
  categories,
  packagingTypes,
  settings,
  pincodes,
  wishlistIds,
  user,
  onSignIn,
  onToggleWishlist,
  onAddToCart,
  onQuickPlaceOrder,
  onGoToSubscribe
}) => {
  const t = TRANSLATIONS[lang];
  const [category, setCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<Record<string, PurchaseType>>({});
  const [selectedPkg, setSelectedPkg] = useState<Record<string, PackagingCode>>({});
  const [justAdded, setJustAdded] = useState<string | null>(null);

  // Quick Order Builder State
  const availableProducts = useMemo(() => products.filter((p) => p.active), [products]);
  const [qoProductId, setQoProductId] = useState<string>('');
  const qoProduct = availableProducts.find((p) => p.id === qoProductId) || availableProducts[0];
  const [qoUnit, setQoUnit] = useState<string>('');
  const [qoQty, setQoQty] = useState<number>(1);
  const [qoPurchaseType, setQoPurchaseType] = useState<PurchaseType>('ONE_TIME');
  const [qoPackaging, setQoPackaging] = useState<PackagingCode>('MILK_POUCH');
  const [qoLines, setQoLines] = useState<QuickOrderLine[]>([]);
  const [qoConfirmOpen, setQoConfirmOpen] = useState(false);

  // Delivery / Checkout fields inside Quick Order
  const [selectedVillageId, setSelectedVillageId] = useState<string>('dombivli-east');
  const [pinCheck, setPinCheck] = useState('421201');
  const [pinResult, setPinResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [qoName, setQoName] = useState(user?.displayName || '');
  const [qoPhone, setQoPhone] = useState('');
  const [qoAddress, setQoAddress] = useState('');
  const [qoPayment, setQoPayment] = useState<PaymentMethod>('COD');
  const [qoSubmitting, setQoSubmitting] = useState(false);
  const [qoFeedback, setQoFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const pkgMap = useMemo(
    () => Object.fromEntries(packagingTypes.map((p) => [p.id, p])) as Record<PackagingCode, PackagingType>,
    [packagingTypes]
  );

  // Compatible units for the currently selected quick-order product
  const qoBaseUnitMeta = parseUnitMeta(qoProduct?.variantLabel || '1 Litre');
  const qoUnitOptions = useMemo(() => {
    const matched = UNIT_OPTIONS.filter((u) => parseUnitMeta(u.value).dim === qoBaseUnitMeta.dim);
    return matched.length > 0 ? matched : UNIT_OPTIONS;
  }, [qoBaseUnitMeta.dim]);

  const effectiveQoUnit = qoUnitOptions.some((u) => u.value === qoUnit)
    ? qoUnit
    : (qoProduct?.variantLabel || qoUnitOptions[0]?.value || '1 Litre');

  const effectiveQoUnitObj = UNIT_OPTIONS.find((u) => u.value === effectiveQoUnit);
  const effectiveQoUnitLabel = effectiveQoUnitObj
    ? (lang === 'mr' ? effectiveQoUnitObj.labelMr : lang === 'hi' ? effectiveQoUnitObj.labelHi : effectiveQoUnitObj.labelEn)
    : effectiveQoUnit;

  const effectiveQoPurchaseType: PurchaseType = qoProduct?.subscriptionEnabled ? qoPurchaseType : 'ONE_TIME';
  const effectiveQoPkg: PackagingCode = qoProduct?.supportedPackaging.includes(qoPackaging)
    ? qoPackaging
    : (qoProduct?.supportedPackaging.includes('GLASS_BOTTLE') ? 'GLASS_BOTTLE' : (qoProduct?.supportedPackaging[0] || 'MILK_POUCH'));

  const unitScale = useMemo(() => {
    const selMeta = parseUnitMeta(effectiveQoUnit);
    if (selMeta.dim !== qoBaseUnitMeta.dim || qoBaseUnitMeta.amount <= 0) return 1;
    return selMeta.amount / qoBaseUnitMeta.amount;
  }, [effectiveQoUnit, qoBaseUnitMeta.dim, qoBaseUnitMeta.amount]);

  const baseUnitPrice = qoProduct
    ? (effectiveQoPurchaseType === 'SUBSCRIPTION' ? qoProduct.subscriptionPrice : qoProduct.oneTimePrice)
    : 0;
  const computedUnitPrice = Math.max(1, Math.round(baseUnitPrice * unitScale));
  const qoPkgInfo = pkgMap[effectiveQoPkg];
  const qoDepositPerUnit = effectiveQoPkg === 'GLASS_BOTTLE' ? (qoPkgInfo?.depositAmount ?? settings.defaultBottleDeposit ?? 30) : 0;
  const qoPkgChargePerUnit = qoPkgInfo?.packagingCharge ?? 0;

  const currentLine: QuickOrderLine | null = qoProduct
    ? {
        key: `${qoProduct.id}__${effectiveQoUnit}__${effectiveQoPurchaseType}__${effectiveQoPkg}`,
        product: qoProduct,
        unitValue: effectiveQoUnit,
        unitLabel: effectiveQoUnitLabel,
        unitPrice: computedUnitPrice,
        quantity: qoQty,
        purchaseType: effectiveQoPurchaseType,
        packagingType: effectiveQoPkg,
        depositPerUnit: qoDepositPerUnit,
        packagingChargePerUnit: qoPkgChargePerUnit
      }
    : null;

  const activeOrderLines: QuickOrderLine[] = qoLines.length > 0 ? qoLines : (currentLine ? [currentLine] : []);
  const qoSubtotal = activeOrderLines.reduce((acc, l) => acc + l.unitPrice * l.quantity, 0);
  const qoDeposits = activeOrderLines.reduce((acc, l) => acc + l.depositPerUnit * l.quantity, 0);
  const qoPkgCharges = activeOrderLines.reduce((acc, l) => acc + l.packagingChargePerUnit * l.quantity, 0);
  const qoTaxes = activeOrderLines.reduce(
    (acc, l) => acc + Math.round((l.unitPrice * l.quantity * (l.product.taxRatePercent || 0)) / 100),
    0
  );
  const qoDeliveryFee = qoSubtotal >= (settings.freeDeliveryAbove || 500) || qoSubtotal === 0 ? 0 : (settings.deliveryFee || 0);
  const qoGrandTotal = qoSubtotal + qoPkgCharges + qoDeposits + qoTaxes + qoDeliveryFee;

  const handleAddQuickLine = () => {
    if (!currentLine) return;
    setQoLines((prev) => {
      const existing = prev.find((l) => l.key === currentLine.key);
      if (existing) {
        return prev.map((l) => (l.key === currentLine.key ? { ...l, quantity: l.quantity + currentLine.quantity } : l));
      }
      return [...prev, currentLine];
    });
    setQoQty(1);
    setQoFeedback(null);
  };

  const handleQuickSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setQoFeedback(null);
    if (activeOrderLines.length === 0) return;

    if (!user) {
      await onSignIn();
      return;
    }

    const finalName = (qoName.trim() || user.displayName || '').trim();
    if (!finalName || !qoPhone.trim() || !qoAddress.trim() || !pinCheck.trim()) {
      setQoFeedback({
        ok: false,
        text: tr(lang, 'कृपया नाव, मोबाईल नंबर, गाव/पिनकोड आणि पूर्ण पत्ता भरा.', 'कृपया नाम, मोबाइल, गांव/पिनकोड और पता भरें।', 'Please fill name, phone, village/PIN, and full address.')
      });
      return;
    }

    setQoSubmitting(true);
    try {
      const selectedVillage = DOMBIVLI_VILLAGES.find((v) => v.id === selectedVillageId);
      const villagePrefix = selectedVillage && selectedVillage.id !== 'other'
        ? `${lang === 'mr' ? selectedVillage.nameMr : lang === 'hi' ? selectedVillage.nameHi : selectedVillage.nameEn} - `
        : '';

      const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const orderNumber = `GG-${Date.now().toString().slice(-6)}`;
      const now = new Date().toISOString();

      let productSubtotal = qoSubtotal;
      let packagingCharges = qoPkgCharges;
      let bottleDeposits = qoDeposits;
      let deliveryCharges = qoDeliveryFee;
      let taxes = qoTaxes;
      let finalPayable = qoGrandTotal;
      let bottleCountIssued = activeOrderLines.reduce(
        (acc, l) => acc + (l.packagingType === 'GLASS_BOTTLE' ? l.quantity : 0),
        0
      );
      let normalizedItems: OrderRecord['items'] = activeOrderLines.map((l) => {
        const lineSub = l.unitPrice * l.quantity;
        const lineTax = Math.round((lineSub * (l.product.taxRatePercent || 0)) / 100);
        const lineDep = l.depositPerUnit * l.quantity;
        const linePkg = l.packagingChargePerUnit * l.quantity;
        return {
          productId: l.product.id,
          productName: `${getLocalizedName(l.product, lang)} (${l.unitLabel})`,
          purchaseType: l.purchaseType,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
          packagingType: l.packagingType,
          packagingCharge: linePkg,
          bottleDeposit: lineDep,
          taxAmount: lineTax,
          lineTotal: lineSub + linePkg + lineDep + lineTax
        };
      });

      // Authoritative server-side price verification when available
      try {
        const res = await fetch('/api/pricing/calculate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: activeOrderLines.map((l) => ({
              productId: l.product.id,
              productName: `${getLocalizedName(l.product, lang)} (${l.unitLabel})`,
              purchaseType: l.purchaseType,
              unitPrice: l.unitPrice,
              quantity: l.quantity,
              packagingType: l.packagingType,
              packagingChargePerUnit: l.packagingChargePerUnit,
              depositPerUnit: l.depositPerUnit,
              taxRatePercent: l.product.taxRatePercent || 0
            })),
            couponCode: '',
            walletCreditRequested: 0,
            deliveryFee: settings.deliveryFee,
            freeDeliveryAbove: settings.freeDeliveryAbove
          })
        });
        const data = await res.json();
        if (res.ok && !data.error) {
          productSubtotal = data.productSubtotal;
          packagingCharges = data.packagingCharges;
          bottleDeposits = data.bottleDeposits;
          deliveryCharges = data.deliveryCharges;
          taxes = data.taxes;
          finalPayable = data.finalPayable;
          bottleCountIssued = data.bottleCountIssued;
          normalizedItems = data.normalizedItems;
        }
      } catch {
        // Fallback to identical client breakdown
      }

      const newOrder: OrderRecord = {
        id: orderId,
        orderNumber,
        userId: user.uid,
        customerName: finalName.slice(0, 120),
        customerPhone: qoPhone.trim().slice(0, 20),
        address: `${villagePrefix}${qoAddress.trim()}`.slice(0, 400),
        pincode: pinCheck.trim().slice(0, 10),
        purchaseType: activeOrderLines.some((l) => l.purchaseType === 'SUBSCRIPTION') ? 'SUBSCRIPTION' : 'ONE_TIME',
        paymentMethod: qoPayment,
        paymentStatus: qoPayment === 'COD' ? 'COD_DUE' : 'PENDING',
        deliveryStatus: 'PLACED',
        deliveryMode: settings.deliveryMode,
        deliveryInstructions: '',
        productSubtotal,
        packagingCharges,
        bottleDeposits,
        deliveryCharges,
        taxes,
        discount: 0,
        walletCreditApplied: 0,
        finalPayable,
        bottleCountIssued,
        itemSummary: activeOrderLines.map((l) => `${getLocalizedName(l.product, lang)} (${l.unitLabel}) x${l.quantity}`).join(', ').slice(0, 400),
        packagingSummary: [...new Set(activeOrderLines.map((l) => l.packagingType))].join(', ').slice(0, 200),
        items: normalizedItems,
        createdAt: now,
        updatedAt: now
      };

      await onQuickPlaceOrder(newOrder);
      setQoLines([]);
      setQoQty(1);
      setQoAddress('');
      setQoConfirmOpen(false);
      setQoFeedback({
        ok: true,
        text: tr(
          lang,
          `अभिनंदन! तुमची ऑर्डर (${orderNumber}) यशस्वीरित्या नोंदवली गेली आहे. एकूण देय: ${formatINR(finalPayable)}.`,
          `बधाई! आपका ऑर्डर (${orderNumber}) सफलतापूर्वक दर्ज हो गया है। कुल राशि: ${formatINR(finalPayable)}।`,
          `Order ${orderNumber} placed successfully! Total payable: ${formatINR(finalPayable)}.`
        )
      });
    } catch (err) {
      setQoFeedback({
        ok: false,
        text: err instanceof Error ? err.message : tr(lang, 'ऑर्डर नोंदवता आली नाही.', 'ऑर्डर दर्ज नहीं हो सका।', 'Could not place order.')
      });
    } finally {
      setQoSubmitting(false);
    }
  };

  const activeProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.active) return false;
      const matchesCat =
        category === 'ALL' ||
        p.category === category ||
        (category === 'A2_MILK' && p.nameEn.toLowerCase().includes('a2'));
      const matchesQuery =
        !q ||
        p.nameEn.toLowerCase().includes(q) ||
        p.nameMr.toLowerCase().includes(q) ||
        p.nameHi.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, category, searchQuery]);

  const getProductSelection = (p: Product) => {
    const pType: PurchaseType = p.subscriptionEnabled ? (selectedType[p.id] || 'ONE_TIME') : 'ONE_TIME';
    const defaultPkg = p.supportedPackaging.includes('GLASS_BOTTLE')
      ? 'GLASS_BOTTLE'
      : p.supportedPackaging[0] || 'MILK_POUCH';
    const pkg: PackagingCode = p.supportedPackaging.includes(selectedPkg[p.id])
      ? selectedPkg[p.id]
      : defaultPkg;
    return { pType, pkg };
  };

  const handleAdd = (p: Product) => {
    const { pType, pkg } = getProductSelection(p);
    onAddToCart(p, pType, pkg);
    setJustAdded(p.id);
    setTimeout(() => setJustAdded((cur) => (cur === p.id ? null : cur)), 1100);
  };

  const checkVillageOrPin = (villageId: string, rawPin: string) => {
    const village = DOMBIVLI_VILLAGES.find((v) => v.id === villageId);
    const clean = rawPin.trim();
    const match = pincodes.find((p) => p.active && p.pincode === clean && p.state === 'Maharashtra');
    if (match) {
      const villageLabel = village && village.id !== 'other'
        ? (lang === 'mr' ? village.nameMr : lang === 'hi' ? village.nameHi : village.nameEn)
        : match.city;
      setPinResult({
        ok: true,
        text: tr(
          lang,
          `${villageLabel} (${match.pincode}) येथे सेवा उपलब्ध आहे! ${match.morningDelivery ? 'सकाळची ताजी दूध डिलिव्हरी सुरू.' : 'नेहमीची डिलिव्हरी सुरू.'} ${match.codAllowed ? 'COD उपलब्ध.' : 'फक्त ऑनलाइन पेमेंट.'}`,
          `${villageLabel} (${match.pincode}) में सेवा उपलब्ध है! ${match.morningDelivery ? 'सुबह ताज़ा दूध डिलीवरी उपलब्ध।' : 'सामान्य डिलीवरी उपलब्ध।'} ${match.codAllowed ? 'COD उपलब्ध।' : 'केवल ऑनलाइन भुगतान।'}`,
          `Serviceable in ${villageLabel} (${match.pincode})! ${match.morningDelivery ? 'Morning milk route available.' : 'Standard dairy dispatch available.'} ${match.codAllowed ? 'COD Enabled.' : 'Prepaid only.'}`
        )
      });
    } else if (village && village.id !== 'other' && village.pincode && village.pincode === clean) {
      const villageLabel = lang === 'mr' ? village.nameMr : lang === 'hi' ? village.nameHi : village.nameEn;
      setPinResult({
        ok: true,
        text: tr(
          lang,
          `${villageLabel} (${village.pincode}) डोंबिवली परिसरात सकाळची दूध डिलिव्हरी व COD सेवा उपलब्ध आहे.`,
          `${villageLabel} (${village.pincode}) डोंबिवली क्षेत्र में सुबह दूध डिलीवरी व COD सेवा उपलब्ध है।`,
          `Morning milk delivery and COD are available in ${villageLabel} (${village.pincode}), Dombivli belt.`
        )
      });
    } else {
      setPinResult({
        ok: false,
        text: tr(
          lang,
          `पिनकोड ${clean} सध्या सुरू नाही. कृपया डोंबिवली परिसरातील गाव निवडा किंवा 421201, 421202, 421204, 421301 तपासा.`,
          `पिनकोड ${clean} अभी उपलब्ध नहीं है। कृपया डोंबिवली क्षेत्र का गांव चुनें या 421201, 421202, 421204, 421301 जांचें।`,
          `PIN ${clean} is not enabled yet. Select a Dombivli nearby village or try 421201, 421202, 421204, 421301.`
        )
      });
    }
  };

  const handlePinCheck = (e: React.FormEvent) => {
    e.preventDefault();
    checkVillageOrPin(selectedVillageId, pinCheck);
  };

  const glassDeposit = pkgMap.GLASS_BOTTLE?.depositAmount ?? settings.defaultBottleDeposit ?? 30;
  const heroSrc = settings.heroBannerUrl || ASSETS.hero;
  const logoSrc = settings.brandLogoUrl || ASSETS.logo;
  const tagline = lang === 'mr'
    ? (settings.taglineMr || 'शुद्धतेची परंपरा, विश्वासाची चव!')
    : lang === 'hi'
    ? (settings.taglineHi || 'शुद्धता की परंपरा, विश्वास का स्वाद!')
    : (settings.taglineEn || 'Pure Gir Cow Dairy Products');

  return (
    <div className="space-y-16 lg:space-y-24 pb-16">
      {/* Section 1: Devotional Heritage Hero Banner (Krishna + Gir Cow & Calf + Goshala) */}
      <section className="relative bg-[#163828] text-white overflow-hidden">
        <img
          src={heroSrc}
          alt="Lord Shri Krishna with Gir cow and calf in sunlit green Govardhan Goshala"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#10291D]/95 via-[#163828]/80 to-[#163828]/35" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
          <div className="max-w-2xl space-y-5">
            <div className="flex items-center gap-3.5">
              <img
                src={logoSrc}
                alt="Govardhan Goshala emblem"
                referrerPolicy="no-referrer"
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border-2 border-[#C99A2E] bg-[#FBF8F0] shrink-0"
              />
              <div>
                <p className="text-xs sm:text-sm font-medium text-[#E8C56C] tracking-wide">
                  {tagline}
                </p>
                <p className="text-xs text-white/80">{t.heroKicker}</p>
              </div>
            </div>

            <h1 className="font-display text-[clamp(2.2rem,4.5vw,3.8rem)] font-semibold leading-[1.1] tracking-tight text-[#FBF8F0] [text-wrap:balance]">
              {t.heroTitle}
            </h1>

            <p className="text-base text-[#E6ECE8] leading-relaxed max-w-xl">
              {t.heroSub}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <a
                href="#catalog"
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#C99A2E] text-[#10291D] text-sm font-semibold rounded-lg hover:bg-[#D8AB3E] transition-colors whitespace-nowrap shrink-0"
              >
                {t.shopNow}
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="#our-goshala"
                className="inline-flex items-center gap-2 px-5 py-3 border border-white/35 text-white text-sm font-medium rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
              >
                {lang === 'mr' ? 'आमची गोशाळा' : lang === 'hi' ? 'हमारी गोशाला' : 'Our Goshala'}
              </a>
            </div>
          </div>

          {/* Slim Golden Key Pillars Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mt-12 pt-8 border-t border-white/20 text-xs sm:text-sm">
            <div>
              <p className="font-mono text-base font-semibold text-[#E8C56C] tabular-nums">₹100 / ₹90</p>
              <p className="text-white/80 mt-0.5">{tr(lang, 'एकदा खरेदी आणि सबस्क्रिप्शन दर', 'एकमुश्त व सब्सक्रिप्शन दर', 'Dual One Time & Subscription price')}</p>
            </div>
            <div>
              <p className="font-mono text-base font-semibold text-[#E8C56C] tabular-nums">₹{glassDeposit} {t.depositLabel}</p>
              <p className="text-white/80 mt-0.5">{tr(lang, 'काचेची बाटली परत केल्यावर क्रेडिट', 'कांच की बोतल वापसी पर क्रेडिट', 'Refundable reusable glass bottle')}</p>
            </div>
            <div>
              <p className="font-mono text-base font-semibold text-[#E8C56C] tabular-nums">UPI · COD</p>
              <p className="text-white/80 mt-0.5">{tr(lang, 'ऑनलाइन आणि रोख पेमेंट', 'ऑनलाइन व नकद भुगतान', 'Razorpay/UPI & Cash on Delivery')}</p>
            </div>
            <div>
              <p className="font-mono text-base font-semibold text-[#E8C56C] tabular-nums">
                {tr(lang, `वेळ ${settings.deliveryCutoffTime || '21:00'}`, `समय ${settings.deliveryCutoffTime || '21:00'}`, `Cutoff ${settings.deliveryCutoffTime || '21:00'}`)}
              </p>
              <p className="text-white/80 mt-0.5">{tr(lang, 'सकाळी ताजी गोशाळा डिलिव्हरी', 'सुबह ताज़ा गोशाला डिलीवरी', 'Next-morning dispatch schedule')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Customer Quick Order Box (Select Product -> Unit -> Qty -> See Price -> Confirm Order) */}
      <section id="quick-order" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 lg:-mt-12 relative z-10">
        <div className="bg-[#FBF8F0] border border-[#C99A2E]/50 rounded-2xl p-5 sm:p-7 shadow-md space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E0D6BC] pb-3.5">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#163828]">
                {tr(lang, 'थेट ऑर्डर करा (Quick Order)', 'सीधा ऑर्डर करें (Quick Order)', 'Quick Order')}
              </h2>
              <p className="text-xs text-[#4A544E] mt-0.5">
                {tr(
                  lang,
                  'उत्पादन, एकक आणि किती हवे ते निवडा — किंमत त्वरित पहा आणि येथूनच ऑर्डर कन्फर्म करा.',
                  'उत्पाद, इकाई और मात्रा चुनें — कीमत तुरंत देखें और यहीं से ऑर्डर कन्फर्म करें।',
                  'Pick your product, unit, and quantity — see the live price and confirm your order right here.'
                )}
              </p>
            </div>
            {qoLines.length > 0 && (
              <span className="text-xs font-medium text-[#163828] bg-[#163828]/10 px-3 py-1 rounded-lg">
                {tr(lang, `निवडलेली उत्पादने: ${qoLines.length}`, `चुने गए उत्पाद: ${qoLines.length}`, `Selected Items: ${qoLines.length}`)}
              </span>
            )}
          </div>

          {/* Selection Controls Row */}
          {qoProduct && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
              {/* 1. Product Name Only Dropdown */}
              <label className="lg:col-span-3 block text-xs">
                <span className="text-[#163828] font-semibold block mb-1.5">
                  {tr(lang, 'उत्पादन निवडा', 'उत्पाद चुनें', 'Select Product')}
                </span>
                <select
                  value={qoProduct.id}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setQoProductId(pid);
                    const next = availableProducts.find((p) => p.id === pid);
                    if (next) {
                      setQoUnit(next.variantLabel);
                      if (!next.supportedPackaging.includes(qoPackaging)) {
                        setQoPackaging(next.supportedPackaging[0] || 'MILK_POUCH');
                      }
                    }
                    setQoFeedback(null);
                  }}
                  className="w-full px-3 py-2.5 bg-white border border-[#D4CBB4] rounded-lg text-sm font-medium text-[#161B18] focus:outline-none focus:border-[#163828]"
                >
                  {availableProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {getLocalizedName(p, lang)}
                    </option>
                  ))}
                </select>
              </label>

              {/* 2. Separate Unit Dropdown */}
              <label className="lg:col-span-2 block text-xs">
                <span className="text-[#163828] font-semibold block mb-1.5">
                  {tr(lang, 'एकक निवडा', 'इकाई चुनें', 'Select Unit')}
                </span>
                <select
                  value={effectiveQoUnit}
                  onChange={(e) => {
                    setQoUnit(e.target.value);
                    setQoFeedback(null);
                  }}
                  className="w-full px-3 py-2.5 bg-white border border-[#D4CBB4] rounded-lg text-sm font-medium text-[#161B18] focus:outline-none focus:border-[#163828]"
                >
                  {qoUnitOptions.map((u) => (
                    <option key={u.value} value={u.value}>
                      {lang === 'mr' ? u.labelMr : lang === 'hi' ? u.labelHi : u.labelEn}
                    </option>
                  ))}
                </select>
              </label>

              {/* 3. Quantity Stepper */}
              <div className="lg:col-span-2 text-xs">
                <span className="text-[#163828] font-semibold block mb-1.5">
                  {tr(lang, 'किती (प्रमाण)', 'कितना (मात्रा)', 'Quantity')}
                </span>
                <div className="flex items-center justify-between bg-white border border-[#D4CBB4] rounded-lg overflow-hidden h-[42px]">
                  <button
                    type="button"
                    onClick={() => setQoQty((q) => Math.max(1, q - 1))}
                    aria-label={tr(lang, 'प्रमाण कमी करा', 'मात्रा कम करें', 'Decrease quantity')}
                    className="w-10 h-full flex items-center justify-center hover:bg-[#F5F1E6] cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#161B18]">{qoQty}</span>
                  <button
                    type="button"
                    onClick={() => setQoQty((q) => Math.min(20, q + 1))}
                    aria-label={tr(lang, 'प्रमाण वाढवा', 'मात्रा बढ़ाएं', 'Increase quantity')}
                    className="w-10 h-full flex items-center justify-center hover:bg-[#F5F1E6] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* 4. Purchase Type */}
              <label className="lg:col-span-2 block text-xs">
                <span className="text-[#163828] font-semibold block mb-1.5">
                  {tr(lang, 'खरेदी प्रकार', 'खरीद प्रकार', 'Purchase Type')}
                </span>
                <select
                  value={effectiveQoPurchaseType}
                  onChange={(e) => setQoPurchaseType(e.target.value as PurchaseType)}
                  className="w-full px-3 py-2.5 bg-white border border-[#D4CBB4] rounded-lg text-sm text-[#161B18] focus:outline-none focus:border-[#163828]"
                >
                  <option value="ONE_TIME">{t.oneTime}</option>
                  {qoProduct.subscriptionEnabled && (
                    <option value="SUBSCRIPTION">{t.subscription}</option>
                  )}
                </select>
              </label>

              {/* 5. Packaging */}
              <label className="lg:col-span-3 block text-xs">
                <span className="text-[#163828] font-semibold block mb-1.5">
                  {tr(lang, 'पॅकिंग निवडा', 'पैकिंग चुनें', 'Packaging')}
                </span>
                <select
                  value={effectiveQoPkg}
                  onChange={(e) => setQoPackaging(e.target.value as PackagingCode)}
                  className="w-full px-3 py-2.5 bg-white border border-[#D4CBB4] rounded-lg text-sm text-[#161B18] focus:outline-none focus:border-[#163828]"
                >
                  {qoProduct.supportedPackaging.map((pkgCode) => {
                    const info = pkgMap[pkgCode];
                    const dep = pkgCode === 'GLASS_BOTTLE' ? (info?.depositAmount ?? glassDeposit) : 0;
                    const label = info ? getLocalizedName(info, lang) : formatPackaging(pkgCode, lang);
                    return (
                      <option key={pkgCode} value={pkgCode}>
                        {label}{dep > 0 ? ` (+₹${dep} ${t.depositLabel})` : ''}
                      </option>
                    );
                  })}
                </select>
              </label>
            </div>
          )}

          {/* Selected Item Live Price Preview + Multi-Item List */}
          {qoLines.length > 0 && (
            <div className="bg-white border border-[#E0D6BC] rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F5F1E6] text-[#4A544E] border-b border-[#E0D6BC]">
                  <tr>
                    <th className="py-2 px-3">{tr(lang, 'निवडलेले उत्पादन', 'चुना गया उत्पाद', 'Item')}</th>
                    <th className="py-2 px-3">{tr(lang, 'एकक', 'इकाई', 'Unit')}</th>
                    <th className="py-2 px-3 text-right">{tr(lang, 'नग', 'मात्रा', 'Qty')}</th>
                    <th className="py-2 px-3 text-right">{tr(lang, 'किंमत', 'कीमत', 'Amount')}</th>
                    <th className="py-2 px-3 text-right">{tr(lang, 'काढा', 'हटाएं', 'Remove')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE2]">
                  {qoLines.map((l) => (
                    <tr key={l.key}>
                      <td className="py-2 px-3 font-medium text-[#161B18]">
                        {getLocalizedName(l.product, lang)}
                        <span className="text-[#6A746E] font-normal ml-1.5">
                          ({formatPackaging(l.packagingType, lang)})
                        </span>
                      </td>
                      <td className="py-2 px-3">{l.unitLabel}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{l.quantity}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">
                        {formatINR(l.unitPrice * l.quantity)}
                        {l.depositPerUnit > 0 ? ` (+₹${l.depositPerUnit * l.quantity})` : ''}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => setQoLines((prev) => prev.filter((x) => x.key !== l.key))}
                          className="text-[#991B1B] p-1 cursor-pointer"
                          aria-label={tr(lang, 'काढा', 'हटाएं', 'Remove')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Price Strip & Actions */}
          <div className="bg-white border border-[#E0D6BC] rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1 text-xs">
              {qoLines.length === 0 && currentLine ? (
                <p className="text-[#4A544E]">
                  <strong className="text-[#161B18] text-sm">{getLocalizedName(currentLine.product, lang)}</strong>
                  {' · '}{currentLine.unitLabel} × <span className="font-mono font-semibold">{currentLine.quantity}</span>
                  {' · '}{tr(lang, 'दर', 'दर', 'Rate')}: <span className="font-mono font-semibold">{formatINR(currentLine.unitPrice)}</span>
                </p>
              ) : (
                <p className="text-[#4A544E]">
                  {tr(lang, `${qoLines.length} निवडलेल्या वस्तूंची एकत्रित किंमत`, `${qoLines.length} चुनी गई वस्तुओं की कुल कीमत`, `Combined total for ${qoLines.length} selected items`)}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#4A544E]">
                <span>{tr(lang, 'वस्तूंची किंमत', 'वस्तु कीमत', 'Items')}: <strong className="font-mono tabular-nums text-[#161B18]">{formatINR(qoSubtotal)}</strong></span>
                {qoDeposits > 0 && (
                  <span className="text-[#92400E]">{t.bottleDeposit}: <strong className="font-mono tabular-nums">+ {formatINR(qoDeposits)}</strong></span>
                )}
                {qoTaxes > 0 && (
                  <span>{t.taxes}: <strong className="font-mono tabular-nums">+ {formatINR(qoTaxes)}</strong></span>
                )}
                <span>{t.deliveryCharges}: <strong className="font-mono tabular-nums">{qoDeliveryFee === 0 ? t.free : `+ ${formatINR(qoDeliveryFee)}`}</strong></span>
                <span className="text-sm font-semibold text-[#163828]">
                  {tr(lang, 'एकूण किंमत', 'कुल कीमत', 'Total')}: <strong className="font-mono text-lg tabular-nums">{formatINR(qoGrandTotal)}</strong>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleAddQuickLine}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#EFECE2] text-[#161B18] text-xs font-semibold rounded-lg hover:bg-[#E0D6BC] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                {tr(lang, 'अजून वस्तू जोडा', 'और वस्तु जोड़ें', 'Add Item to List')}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (qoProduct) {
                    for (let i = 0; i < qoQty; i += 1) {
                      onAddToCart(qoProduct, effectiveQoPurchaseType, effectiveQoPkg);
                    }
                    setJustAdded('quick-bar');
                    setTimeout(() => setJustAdded((cur) => (cur === 'quick-bar' ? null : cur)), 1200);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#163828] text-[#163828] text-xs font-semibold rounded-lg hover:bg-[#163828]/5 cursor-pointer whitespace-nowrap"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                {justAdded === 'quick-bar' ? t.added : tr(lang, 'बॅगमध्ये जोडा', 'बैग में जोड़ें', 'Add to Bag')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setQoConfirmOpen((open) => !open);
                  setQoFeedback(null);
                  if (!qoName && user?.displayName) setQoName(user.displayName);
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#163828] text-white text-xs font-semibold rounded-lg hover:bg-[#1F4B36] cursor-pointer whitespace-nowrap"
              >
                {tr(lang, 'ऑर्डर कन्फर्म करा', 'ऑर्डर कन्फर्म करें', 'Confirm Order')}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Inline Delivery & Order Confirmation Form */}
          {qoConfirmOpen && (
            <form onSubmit={handleQuickSubmitOrder} className="bg-white border border-[#163828]/30 rounded-xl p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE2] pb-2.5">
                <h3 className="text-sm font-semibold text-[#163828]">
                  {tr(lang, 'डिलिव्हरी तपशील भरा व ऑर्डर प्लेस करा', 'डिलीवरी विवरण भरें और ऑर्डर करें', 'Enter Delivery Details & Place Order')}
                </h3>
                <span className="font-mono font-semibold text-[#163828]">
                  {tr(lang, 'एकूण देय', 'कुल देय', 'Total Payable')}: {formatINR(qoGrandTotal)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={qoName}
                  onChange={(e) => setQoName(e.target.value)}
                  placeholder={tr(lang, 'तुमचे नाव *', 'आपका नाम *', 'Full Name *')}
                  className="px-3 py-2.5 border border-[#D4CBB4] rounded-lg"
                />
                <input
                  type="tel"
                  required
                  value={qoPhone}
                  onChange={(e) => setQoPhone(e.target.value)}
                  placeholder={tr(lang, 'मोबाईल नंबर *', 'मोबाइल नंबर *', 'Mobile Number *')}
                  className="px-3 py-2.5 border border-[#D4CBB4] rounded-lg font-mono"
                />
                <select
                  value={selectedVillageId}
                  onChange={(e) => {
                    const vid = e.target.value;
                    setSelectedVillageId(vid);
                    const found = DOMBIVLI_VILLAGES.find((v) => v.id === vid);
                    if (found?.pincode) {
                      setPinCheck(found.pincode);
                      checkVillageOrPin(vid, found.pincode);
                    }
                  }}
                  aria-label={tr(lang, 'डोंबिवली परिसरातील गाव निवडा', 'डोंबिवली क्षेत्र का गांव चुनें', 'Select Dombivli nearby village')}
                  className="px-3 py-2.5 border border-[#D4CBB4] rounded-lg bg-white"
                >
                  {DOMBIVLI_VILLAGES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {lang === 'mr' ? v.nameMr : lang === 'hi' ? v.nameHi : v.nameEn}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={pinCheck}
                  onChange={(e) => setPinCheck(e.target.value)}
                  placeholder={tr(lang, 'पिनकोड *', 'पिनकोड *', 'PIN Code *')}
                  className="px-3 py-2.5 border border-[#D4CBB4] rounded-lg font-mono"
                />
                <input
                  type="text"
                  required
                  value={qoAddress}
                  onChange={(e) => setQoAddress(e.target.value)}
                  placeholder={tr(lang, 'फ्लॅट, इमारत, सोसायटी, रस्ता *', 'फ्लैट, बिल्डिंग, सोसायटी, पता *', 'Flat, Building, Society *')}
                  className="sm:col-span-2 px-3 py-2.5 border border-[#D4CBB4] rounded-lg"
                />
                <select
                  value={qoPayment}
                  onChange={(e) => setQoPayment(e.target.value as PaymentMethod)}
                  className="px-3 py-2.5 border border-[#D4CBB4] rounded-lg bg-white"
                >
                  <option value="COD">{t.cod}</option>
                  <option value="ONLINE_UPI">{t.onlineUpi}</option>
                </select>
                <button
                  type="submit"
                  disabled={qoSubmitting}
                  className="px-5 py-2.5 bg-[#C99A2E] text-[#10291D] font-semibold rounded-lg hover:bg-[#D8AB3E] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  {!user
                    ? t.signIn
                    : qoSubmitting
                    ? tr(lang, 'ऑर्डर नोंदवत आहे…', 'ऑर्डर दर्ज हो रहा है…', 'Placing Order…')
                    : tr(lang, `ऑर्डर प्लेस करा · ${formatINR(qoGrandTotal)}`, `ऑर्डर करें · ${formatINR(qoGrandTotal)}`, `Place Order · ${formatINR(qoGrandTotal)}`)}
                </button>
              </div>

              {pinResult && (
                <p className={pinResult.ok ? 'text-[#166534]' : 'text-[#991B1B]'}>{pinResult.text}</p>
              )}
            </form>
          )}

          {qoFeedback && (
            <div
              className={`text-xs px-4 py-3 rounded-lg border ${
                qoFeedback.ok
                  ? 'bg-[#ECFDF5] text-[#166534] border-[#A7F3D0]'
                  : 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
              }`}
            >
              {qoFeedback.text}
            </div>
          )}
        </div>
      </section>

      {/* Section 3: Editable Product Categories + Dual Pricing Catalog */}
      <section id="catalog" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#161B18] tracking-tight">
              {t.dualPricingTitle}
            </h2>
            <p className="text-sm text-[#4A544E] mt-1">
              {tr(
                lang,
                'एकदा खरेदी किंवा सबस्क्रिप्शन दर निवडा आणि उपलब्ध पॅकिंग पहा.',
                'एकमुश्त या सब्सक्रिप्शन दर चुनें और उपलब्ध पैकिंग देखें।',
                'Best-selling daily fresh milk and traditional dairy products crafted in small batches.'
              )}
            </p>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-[#6A746E] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tr(lang, 'उत्पादन शोधा...', 'उत्पाद खोजें...', 'Search products...')}
              className="w-full pl-9 pr-3 py-2 bg-white border border-[#D4CBB4] rounded-lg text-xs focus:outline-none focus:border-[#163828]"
            />
          </div>
        </div>

        {/* 8 Editable Category Tabs */}
        <div className="flex items-center gap-1.5 p-1.5 bg-[#EFECE2] rounded-xl overflow-x-auto">
          <button
            onClick={() => setCategory('ALL')}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              category === 'ALL' ? 'bg-[#163828] text-white' : 'text-[#4A544E] hover:text-[#161B18]'
            }`}
          >
            {t.categoryAll}
          </button>
          {categories.filter((c) => c.active).map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategory(cat.slug)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat.slug ? 'bg-[#163828] text-white' : 'text-[#4A544E] hover:text-[#161B18]'
              }`}
            >
              {getLocalizedName(cat, lang)}
            </button>
          ))}
        </div>

        {activeProducts.length === 0 ? (
          <div className="bg-white border border-[#E2DED5] rounded-xl p-12 text-center text-sm text-[#6A746E]">
            {tr(
              lang,
              'तुमच्या शोधानुसार कोणतेही उत्पादन सापडले नाही. कृपया शोध रिकामा करून पुन्हा पहा.',
              'आपकी खोज के अनुसार कोई उत्पाद नहीं मिला। कृपया खोज साफ़ करके फिर देखें।',
              'No products matched your filter. Try clearing the search box.'
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {activeProducts.map((product) => {
              const { pType, pkg } = getProductSelection(product);
              const activeUnitPrice = pType === 'SUBSCRIPTION' ? product.subscriptionPrice : product.oneTimePrice;
              const pkgInfo = pkgMap[pkg];
              const depositPerUnit = pkg === 'GLASS_BOTTLE' ? (pkgInfo?.depositAmount ?? glassDeposit) : 0;
              const packCharge = pkgInfo?.packagingCharge ?? 0;
              const totalFirstUnit = activeUnitPrice + packCharge + depositPerUnit;
              const savings = Math.max(0, product.oneTimePrice - product.subscriptionPrice);
              const isSaved = wishlistIds.includes(product.id);

              return (
                <article
                  key={product.id}
                  className="flex flex-col bg-white border border-[#E0D6BC] rounded-xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div className="relative aspect-[4/3] w-full bg-[#EFECE2] overflow-hidden">
                    <ProductVisual product={product} alt={getLocalizedName(product, lang)} />
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(product.id)}
                      aria-label={isSaved ? tr(lang, 'विशलिस्ट मधून काढा', 'पसंदीदा से हटाएं', 'Remove from wishlist') : tr(lang, 'विशलिस्ट मध्ये जतन करा', 'पसंदीदा में सहेजें', 'Save to wishlist')}
                      className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 flex items-center justify-center border border-[#E0D6BC] hover:bg-white cursor-pointer"
                    >
                      <Heart className={`w-4 h-4 ${isSaved ? 'fill-[#991B1B] text-[#991B1B]' : 'text-[#4A544E]'}`} />
                    </button>
                  </div>

                  <div className="flex-1 flex flex-col p-5">
                    <div className="flex items-center justify-between text-xs text-[#6A746E] mb-1.5">
                      <span>{formatCategoryCode(product.category, lang)}</span>
                      <span className="font-mono tabular-nums">{product.variantLabel}</span>
                    </div>

                    <h3 className="text-lg font-semibold text-[#161B18] leading-snug">
                      {getLocalizedName(product, lang)}
                    </h3>
                    <p className="text-xs text-[#4A544E] mt-1 mb-4 line-clamp-2 min-h-[2.25rem]">
                      {getLocalizedDesc(product, lang)}
                    </p>

                    <div className="flex items-baseline justify-between pb-3 mb-3 border-b border-[#EFECE2] text-xs">
                      <span className="text-[#4A544E]">
                        {t.oneTime}: <strong className="font-mono text-[#161B18] tabular-nums">{formatINR(product.oneTimePrice)}</strong>
                      </span>
                      {product.subscriptionEnabled && (
                        <span className="text-[#166534]">
                          {t.subscription}: <strong className="font-mono tabular-nums">{formatINR(product.subscriptionPrice)}</strong>
                          {savings > 0 ? ` (${t.save} ${formatINR(savings)})` : ''}
                        </span>
                      )}
                    </div>

                    <div className="mb-3">
                      <div className="grid grid-cols-2 gap-1 p-1 bg-[#F5F1E6] rounded-lg">
                        <button
                          type="button"
                          onClick={() => setSelectedType((prev) => ({ ...prev, [product.id]: 'ONE_TIME' }))}
                          className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                            pType === 'ONE_TIME' ? 'bg-white text-[#161B18] shadow-sm' : 'text-[#4A544E]'
                          }`}
                        >
                          {t.oneTime}
                        </button>
                        <button
                          type="button"
                          disabled={!product.subscriptionEnabled}
                          onClick={() => setSelectedType((prev) => ({ ...prev, [product.id]: 'SUBSCRIPTION' }))}
                          className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                            !product.subscriptionEnabled
                              ? 'text-[#A0A7A2] cursor-not-allowed'
                              : pType === 'SUBSCRIPTION'
                              ? 'bg-[#163828] text-white shadow-sm cursor-pointer'
                              : 'text-[#4A544E] cursor-pointer'
                          }`}
                        >
                          {t.subscription}
                        </button>
                      </div>
                    </div>

                    <div className="mb-4 flex flex-wrap gap-1.5">
                      {product.supportedPackaging.map((pkgCode) => {
                        const info = pkgMap[pkgCode];
                        const isSelected = pkg === pkgCode;
                        const label = info ? getLocalizedName(info, lang) : pkgCode;
                        const dep = pkgCode === 'GLASS_BOTTLE' ? (info?.depositAmount ?? glassDeposit) : 0;
                        return (
                          <button
                            key={pkgCode}
                            type="button"
                            onClick={() => setSelectedPkg((prev) => ({ ...prev, [product.id]: pkgCode }))}
                            className={`flex-1 min-w-[115px] px-2.5 py-2 text-left rounded-lg border text-xs transition-colors cursor-pointer ${
                              isSelected
                                ? 'border-[#163828] bg-[#163828]/5 text-[#161B18]'
                                : 'border-[#E0D6BC] bg-white text-[#4A544E]'
                            }`}
                          >
                            <div className="font-medium truncate">{label}</div>
                            <div className="text-[11px] font-mono tabular-nums text-[#6A746E] mt-0.5">
                              {dep > 0 ? `+ ₹${dep} ${t.depositLabel}` : t.noDeposit}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-auto pt-3 border-t border-[#E0D6BC] flex items-center justify-between gap-3">
                      <div>
                        <div className="font-mono text-xl font-semibold tabular-nums text-[#161B18]">
                          {formatINR(activeUnitPrice)}
                        </div>
                        <div className="text-[11px] text-[#6A746E] font-mono tabular-nums">
                          {depositPerUnit > 0
                            ? `+ ₹${depositPerUnit} ${t.depositLabel} = ${formatINR(totalFirstUnit)}`
                            : pType === 'SUBSCRIPTION'
                            ? `${t.monthlyEstimate}: ${formatINR(activeUnitPrice * 30)}`
                            : t.perUnit}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAdd(product)}
                        className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          justAdded === product.id ? 'bg-[#166534] text-white' : 'bg-[#163828] text-white hover:bg-[#1F4B36]'
                        }`}
                      >
                        {justAdded === product.id ? <Check className="w-3.5 h-3.5" /> : null}
                        {justAdded === product.id ? t.added : t.addToCart}
                      </button>
                    </div>

                    {pType === 'SUBSCRIPTION' && product.subscriptionEnabled && (
                      <button
                        type="button"
                        onClick={() => onGoToSubscribe(product)}
                        className="mt-2.5 w-full py-2 text-xs font-medium text-[#163828] border border-[#163828]/25 rounded-lg hover:bg-[#163828]/5 cursor-pointer"
                      >
                        {t.subscribeNow} →
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 4: Dual Packaging Comparison */}
      <section id="packaging" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch bg-white border border-[#E0D6BC] rounded-xl overflow-hidden">
          <div className="lg:col-span-6 bg-[#EFECE2]">
            <img
              src={ASSETS.packagingCompare}
              alt="Milk pouch compared side by side with reusable glass bottle"
              referrerPolicy="no-referrer"
              className="w-full h-72 sm:h-80 lg:h-full object-cover"
            />
          </div>
          <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-center">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#161B18] mb-3">
              {t.dualPackagingTitle}
            </h2>
            <p className="text-sm text-[#4A544E] mb-6 leading-relaxed">{t.depositNote}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-[#E0D6BC]">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-[#161B18] mb-2">
                  <Package className="w-4 h-4 text-[#163828]" />
                  <span>{t.milkPouch}</span>
                </div>
                <p className="text-xs text-[#4A544E] leading-relaxed">
                  {tr(
                    lang,
                    'स्वच्छ व सुरक्षित एकवेळचे मिल्क पाउच; कोणतीही अतिरिक्त अनामत रक्कम नाही आणि स्वतंत्र साठा नोंद.',
                    'स्वच्छ सिंगल-यूज़ मिल्क पाउच; कोई अतिरिक्त जमा राशि नहीं और अलग स्टॉक ट्रैकिंग।',
                    'Hygienic single-use pouch with zero refundable deposit and dedicated inventory SKU tracking.'
                  )}
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-[#161B18] mb-2">
                  <RefreshCw className="w-4 h-4 text-[#C99A2E]" />
                  <span>{t.glassBottle}</span>
                </div>
                <p className="text-xs text-[#4A544E] leading-relaxed">
                  {tr(
                    lang,
                    `पुन्हा वापरता येणारी १ लि. काचेची बाटली; ₹${glassDeposit} परतावा योग्य अनामत रक्कम तुमच्या बाटली लेजरमध्ये सुरक्षित नोंदवली जाते.`,
                    `पुनः उपयोगी 1L कांच की बोतल; ₹${glassDeposit} रिफंडेबल जमा राशि आपके बोतल लेजर में दर्ज होकर जांच के बाद क्रेडिट होती है।`,
                    `Reusable 1L glass bottle with ₹${glassDeposit} refundable deposit tracked in your Bottle Ledger and credited after inspection.`
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Why Choose Govardhan Goshala & Our Goshala Story */}
      <section id="our-goshala" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div>
              <p className="text-xs font-medium text-[#C99A2E] mb-2">
                {lang === 'mr' ? 'गोसेवा आणि शुद्धता' : lang === 'hi' ? 'गोसेवा और शुद्धता' : 'Our Heritage & Goshala'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#161B18] tracking-tight">
                {lang === 'mr'
                  ? 'गोवर्धन गोशाळा का निवडावी?'
                  : lang === 'hi'
                  ? 'गोवर्धन गोशाला क्यों चुनें?'
                  : 'Why Choose Govardhan Goshala?'}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
              <div className="p-4 bg-[#FBF8F0] border border-[#E0D6BC] rounded-lg">
                <Sun className="w-4 h-4 text-[#C99A2E] mb-2" />
                <h3 className="text-sm font-semibold text-[#161B18]">
                  {tr(lang, 'देशी गीर गाय संगोपन', 'देसी गिर गाय पालन', 'Native Gir Cow Herd')}
                </h3>
                <p className="text-xs text-[#4A544E] mt-1">
                  {tr(
                    lang,
                    'हॉर्मोन किंवा प्रतिजैविके न वापरता नैसर्गिक हिरवा चारा खाणाऱ्या देशी गीर गाईंचे शुद्ध दूध.',
                    'बिना हार्मोन या एंटीबायोटिक के प्राकृतिक हरा चारा खाने वाली देसी गिर गायों का शुद्ध दूध।',
                    'Free-grazing desi Gir cows fed green fodder without hormones or antibiotics.'
                  )}
                </p>
              </div>
              <div className="p-4 bg-[#FBF8F0] border border-[#E0D6BC] rounded-lg">
                <ShieldCheck className="w-4 h-4 text-[#163828] mb-2" />
                <h3 className="text-sm font-semibold text-[#161B18]">
                  {tr(lang, 'पारदर्शक किंमत प्रणाली', 'पारदर्शी कीमत प्रणाली', 'Transparent Pricing')}
                </h3>
                <p className="text-xs text-[#4A544E] mt-1">
                  {tr(
                    lang,
                    'एकदा खरेदी व सबस्क्रिप्शन दरांमधील स्पष्ट फरक आणि काचेच्या बाटल्यांचे स्वतंत्र अनामत लेजर.',
                    'एकमुश्त व सब्सक्रिप्शन दरों में स्पष्ट अंतर और कांच की बोतलों का अलग जमा लेजर।',
                    'Clear One Time vs Subscription prices and refundable bottle deposit ledger.'
                  )}
                </p>
              </div>
              <div className="p-4 bg-[#FBF8F0] border border-[#E0D6BC] rounded-lg">
                <RefreshCw className="w-4 h-4 text-[#163828] mb-2" />
                <h3 className="text-sm font-semibold text-[#161B18]">
                  {tr(lang, 'पारंपरिक बिलोना पद्धत', 'पारंपरिक बिलोना पद्धति', 'Bilona Tradition')}
                </h3>
                <p className="text-xs text-[#4A544E] mt-1">
                  {tr(
                    lang,
                    'पूर्ण दूधाच्या दह्यातून लाकडी रवीने सावकाश घुसळून तयार केलेले शुद्ध तूप व ताजे पांढरे लोणी.',
                    'दही से लकड़ी की मथनी द्वारा धीरे-धीरे मथकर बनाया गया शुद्ध बिलोना घी और सफेद मक्खन।',
                    'Ghee and white butter hand-churned slowly from cultured whole-milk curd.'
                  )}
                </p>
              </div>
              <div className="p-4 bg-[#FBF8F0] border border-[#E0D6BC] rounded-lg">
                <MapPin className="w-4 h-4 text-[#C99A2E] mb-2" />
                <h3 className="text-sm font-semibold text-[#161B18]">
                  {tr(lang, 'फक्त महाराष्ट्रात सेवा', 'केवल महाराष्ट्र में सेवा', 'Maharashtra Only')}
                </h3>
                <p className="text-xs text-[#4A544E] mt-1">
                  {tr(
                    lang,
                    'केवळ पडताळलेल्या महाराष्ट्रातील पिनकोडवर दररोज सकाळी थंड व ताज्या दुधाचा पुरवठा.',
                    'केवल सत्यापित महाराष्ट्र पिनकोड पर हर सुबह ठंडे और ताज़ा दूध की डिलीवरी।',
                    'Chilled morning routes strictly across verified Maharashtra PIN codes.'
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl overflow-hidden bg-[#EFECE2] border border-[#E0D6BC]">
            <img
              src={ASSETS.ourGoshala}
              alt={tr(lang, 'गोवर्धन गोशाळेचे आवार आणि हिरवा चारा खाणाऱ्या गीर गाई', 'गोवर्धन गोशाला का आंगन और हरा चारा खाती गिर गायें', 'Govardhan Goshala village courtyard with Gir cows eating fresh green fodder')}
              referrerPolicy="no-referrer"
              className="w-full h-72 sm:h-96 lg:h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Section 6: Customer Testimonials & Contact */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <h2 className="font-display text-2xl font-semibold text-[#161B18]">
          {tr(lang, 'ग्राहकांचे अनुभव', 'ग्राहकों के अनुभव', 'Trusted by Families Across Maharashtra')}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              quote: tr(
                lang,
                'कोथरूडमधील आमच्या दारात दररोज सकाळी ताजी काचेची बाटली वेळेवर येते आणि बाटली परत केल्यावर अनामत रक्कम लगेच लेजरमध्ये जमा होते.',
                'कोथरूड में हमारे घर हर सुबह ताज़ा कांच की बोतल समय पर आती है और वापसी पर जमा राशि तुरंत लेजर में क्रेडिट हो जाती है।',
                'Glass bottle milk reaches our Kothrud doorstep fresh every morning, and our deposit credit showed up promptly in the Bottle Ledger.'
              ),
              name: tr(lang, 'अंजली देशमुख', 'अंजलि देशमुख', 'Anjali Deshmukh'),
              meta: tr(lang, 'पुणे (411038) · दररोज गीर दूध ग्राहक', 'पुणे (411038) · दैनिक गिर दूध ग्राहक', 'Pune (411038) · Daily Gir Milk Subscriber')
            },
            {
              quote: tr(
                lang,
                'बिलोना तुपाला अगदी गावाकडचा अस्सल सुगंध आहे. एकदा खरेदी आणि सबस्क्रिप्शनचे दर स्पष्ट असल्याने महिन्याचे बजेट सोपे जाते.',
                'बिलोना घी में बिल्कुल गांव जैसी शुद्ध खुशबू है। एकमुश्त और सब्सक्रिप्शन दरें स्पष्ट होने से मासिक बजट आसान रहता है।',
                'The Bilona cow ghee has the exact aroma we remember from our village. Having clear Subscription vs One Time pricing makes monthly budgeting easy.'
              ),
              name: tr(lang, 'राजेश कुलकर्णी', 'राजेश कुलकर्णी', 'Rajesh Kulkarni'),
              meta: tr(lang, 'वांद्रे, मुंबई (400050) · नियमित ग्राहक', 'बांद्रा, मुंबई (400050) · नियमित ग्राहक', 'Bandra, Mumbai (400050) · Regular Customer')
            },
            {
              quote: tr(
                lang,
                'प्रत्यक्ष रोख घेतल्याशिवाय COD पेमेंट पूर्ण होत नाही आणि प्रत्येक पावतीवर बाटलीची अनामत रक्कम वेगळी दिसते, हे आम्हाला खूप आवडले.',
                'नकद प्राप्त हुए बिना COD भुगतान पूर्ण नहीं माना जाता और हर रसीद में बोतल जमा राशि अलग दिखती है — यह बहुत पारदर्शी है।',
                'We appreciate that COD stays marked due until cash is actually collected and every order invoice separates refundable bottle deposit cleanly.'
              ),
              name: tr(lang, 'स्नेहल जोशी', 'स्नेहल जोशी', 'Snehal Joshi'),
              meta: tr(lang, 'नाशिक (422001) · एक दिवसाआड ग्राहक', 'नाशिक (422001) · एक दिन छोड़कर ग्राहक', 'Nashik (422001) · Alternate-Day Subscriber')
            }
          ].map((item) => (
            <div key={item.name} className="bg-white border border-[#E0D6BC] rounded-xl p-6 flex flex-col justify-between">
              <p className="text-sm text-[#4A544E] leading-relaxed mb-4">“{item.quote}”</p>
              <div>
                <p className="text-sm font-semibold text-[#161B18]">{item.name}</p>
                <p className="text-xs text-[#6A746E]">{item.meta}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
