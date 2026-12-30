import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Heart, MapPin, MessageCircle, Minus, Package, Plus, RefreshCw, Search, ShieldCheck, ShoppingBag, Sun, Trash2 } from 'lucide-react';
import {
  BusinessSettings,
  CategoryRecord,
  CustomerDirectoryEntry,
  CustomerType,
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
import { getOrCreateGuestId, loadLocalRandomCustomers, saveLocalRandomCustomer } from '../lib/guestSession';
import { buildOrderBillMessage, buildWhatsAppShareUrl, buildWhatsAppUrl } from '../lib/whatsapp';
import { sanitizeSafeImageUrl } from '../lib/urlSafety';
import { VoiceField } from './VoiceInputButton';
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

function getSupportedPackaging(p: Product | undefined): PackagingCode[] {
  if (p && Array.isArray(p.supportedPackaging) && p.supportedPackaging.length > 0) {
    return p.supportedPackaging;
  }
  return ['MILK_POUCH'];
}

interface Props {
  lang: LangCode;
  products: Product[];
  categories: CategoryRecord[];
  packagingTypes: PackagingType[];
  settings: BusinessSettings;
  pincodes: ServiceablePincode[];
  customerDirectory: CustomerDirectoryEntry[];
  wishlistIds: string[];
  user: { uid: string; email: string | null; displayName: string | null } | null;
  onSignIn: () => Promise<void>;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product, purchaseType: PurchaseType, packagingType: PackagingCode, qty?: number) => void;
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
  customerDirectory,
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
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('__NEW_RANDOM__');
  const [qoCustomerType, setQoCustomerType] = useState<CustomerType>('RANDOM');
  const [localRandomVersion, setLocalRandomVersion] = useState(0);
  const [qoName, setQoName] = useState(user?.displayName || '');
  const [qoPhone, setQoPhone] = useState('');
  const [qoAddress, setQoAddress] = useState('');
  const [qoPayment, setQoPayment] = useState<PaymentMethod>('COD');
  const [qoSubmitting, setQoSubmitting] = useState(false);
  const [qoFeedback, setQoFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [lastQuickOrder, setLastQuickOrder] = useState<OrderRecord | null>(null);

  const localRandoms = useMemo(() => loadLocalRandomCustomers(), [localRandomVersion]);
  const subscriberOptions = useMemo(
    () => customerDirectory.filter((c) => c.customerType === 'REGULAR'),
    [customerDirectory]
  );
  const randomOptions = useMemo(() => {
    const dirRandoms = customerDirectory.filter((c) => c.customerType === 'RANDOM');
    const existingNames = new Set(dirRandoms.map((c) => c.name.trim().toLowerCase()));
    const extraLocal: CustomerDirectoryEntry[] = localRandoms
      .filter((l) => !existingNames.has(l.name.trim().toLowerCase()))
      .map((l) => ({
        id: l.id,
        name: l.name,
        customerType: 'RANDOM',
        village: l.village,
        pincode: l.pincode,
        active: true,
        updatedAt: ''
      }));
    return [...dirRandoms, ...extraLocal];
  }, [customerDirectory, localRandoms]);

  const handleSelectCustomerOption = (val: string) => {
    setSelectedCustomerId(val);
    if (val === '__NEW_RANDOM__') {
      setQoCustomerType('RANDOM');
      setQoPurchaseType('ONE_TIME');
      setQoName('');
      return;
    }
    const foundSub = subscriberOptions.find((c) => c.id === val);
    if (foundSub) {
      setQoCustomerType('REGULAR');
      setQoPurchaseType('SUBSCRIPTION');
      setQoName(foundSub.name);
      setQoPayment('COD');
      if (foundSub.pincode) setPinCheck(foundSub.pincode);
      const matchVillage = DOMBIVLI_VILLAGES.find(
        (v) => v.nameMr === foundSub.village || v.nameHi === foundSub.village || v.nameEn === foundSub.village || v.pincode === foundSub.pincode
      );
      if (matchVillage) setSelectedVillageId(matchVillage.id);
      return;
    }
    const foundRand = randomOptions.find((c) => c.id === val);
    if (foundRand) {
      setQoCustomerType('RANDOM');
      setQoPurchaseType('ONE_TIME');
      setQoName(foundRand.name);
      const localMatch = localRandoms.find((l) => l.id === val || l.name.toLowerCase() === foundRand.name.toLowerCase());
      if (localMatch?.phone && !qoPhone) setQoPhone(localMatch.phone);
      if (foundRand.pincode) setPinCheck(foundRand.pincode);
      const matchVillage = DOMBIVLI_VILLAGES.find(
        (v) => v.nameMr === foundRand.village || v.nameHi === foundRand.village || v.nameEn === foundRand.village || v.pincode === foundRand.pincode
      );
      if (matchVillage) setSelectedVillageId(matchVillage.id);
    }
  };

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
  const qoPkgList = getSupportedPackaging(qoProduct);
  const effectiveQoPkg: PackagingCode = qoPkgList.includes(qoPackaging)
    ? qoPackaging
    : (qoPkgList.includes('GLASS_BOTTLE') ? 'GLASS_BOTTLE' : qoPkgList[0]);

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

    const finalName = (qoName.trim() || user?.displayName || '').trim();
    const isSubscriberBilling = qoCustomerType === 'REGULAR';
    if (!finalName || (!isSubscriberBilling && (!qoPhone.trim() || !qoAddress.trim())) || !pinCheck.trim()) {
      setQoFeedback({
        ok: false,
        text: isSubscriberBilling
          ? tr(lang, 'कृपया सबस्क्रायबरचे नाव निवडा.', 'कृपया सब्सक्राइबर का नाम चुनें।', 'Please select a subscriber name.')
          : tr(lang, 'कृपया नाव, मोबाईल नंबर, गाव/पिनकोड आणि पूर्ण पत्ता भरा.', 'कृपया नाम, मोबाइल, गांव/पिनकोड और पता भरें।', 'Please fill name, phone, village/PIN, and full address.')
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
          productId: String(l.product.id || '').slice(0, 128),
          productName: `${getLocalizedName(l.product, lang)} (${l.unitLabel})`.slice(0, 120),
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
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const data = await res.json();
          if (data && !data.error && typeof data.finalPayable === 'number' && Array.isArray(data.normalizedItems)) {
            productSubtotal = data.productSubtotal;
            packagingCharges = data.packagingCharges;
            bottleDeposits = data.bottleDeposits;
            deliveryCharges = data.deliveryCharges;
            taxes = data.taxes;
            finalPayable = data.finalPayable;
            bottleCountIssued = data.bottleCountIssued;
            normalizedItems = data.normalizedItems;
          }
        }
      } catch {
        // Fallback to identical client breakdown
      }

      const isSubscriberBilling = qoCustomerType === 'REGULAR';
      const linkedCustomerId = selectedCustomerId !== '__NEW_RANDOM__' && !selectedCustomerId.startsWith('local-')
        ? selectedCustomerId
        : '';
      const resolvedVillageName = selectedVillage
        ? (lang === 'mr' ? selectedVillage.nameMr : lang === 'hi' ? selectedVillage.nameHi : selectedVillage.nameEn)
        : '';

      const newOrder: OrderRecord = {
        id: orderId,
        orderNumber,
        userId: user?.uid || getOrCreateGuestId(),
        ...(linkedCustomerId ? { customerId: linkedCustomerId } : {}),
        customerType: qoCustomerType,
        billingMode: isSubscriberBilling ? 'ADD_TO_BILL' : 'IMMEDIATE',
        customerName: finalName.slice(0, 120),
        customerPhone: qoPhone.trim().slice(0, 20),
        address: (qoAddress.trim() ? `${villagePrefix}${qoAddress.trim()}` : `${resolvedVillageName} (${isSubscriberBilling ? 'Subscriber' : 'Random'})`).slice(0, 400),
        pincode: pinCheck.trim().slice(0, 10),
        purchaseType: isSubscriberBilling
          ? 'SUBSCRIPTION'
          : (activeOrderLines.some((l) => l.purchaseType === 'SUBSCRIPTION') ? 'SUBSCRIPTION' : 'ONE_TIME'),
        paymentMethod: isSubscriberBilling ? 'COD' : qoPayment,
        paymentStatus: isSubscriberBilling ? 'COD_DUE' : (qoPayment === 'COD' ? 'COD_DUE' : 'PENDING'),
        deliveryStatus: 'PLACED',
        deliveryMode: settings.deliveryMode,
        deliveryInstructions: isSubscriberBilling ? 'ADD_TO_SUBSCRIBER_BILL' : '',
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
      if (!isSubscriberBilling && finalName) {
        saveLocalRandomCustomer(finalName, resolvedVillageName, pinCheck.trim(), qoPhone.trim());
        setLocalRandomVersion((v) => v + 1);
      }
      setLastQuickOrder(newOrder);
      setQoLines([]);
      setQoQty(1);
      setQoAddress('');
      setQoConfirmOpen(false);
      setQoFeedback({
        ok: true,
        text: isSubscriberBilling
          ? tr(
              lang,
              `ऑर्डर (${orderNumber}) नोंदवली! ${formatINR(finalPayable)} रक्कम ${finalName} यांच्या मासिक बिलिंगमध्ये जोडली गेली आहे.`,
              `ऑर्डर (${orderNumber}) दर्ज! ${formatINR(finalPayable)} राशि ${finalName} के मासिक बिल में जोड़ी गई है।`,
              `Order ${orderNumber} placed! ${formatINR(finalPayable)} added to ${finalName}'s subscriber billing.`
            )
          : tr(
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
        (p.nameEn || '').toLowerCase().includes(q) ||
        (p.nameMr || '').toLowerCase().includes(q) ||
        (p.nameHi || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, category, searchQuery]);

  const getProductSelection = (p: Product) => {
    const pType: PurchaseType = p.subscriptionEnabled ? (selectedType[p.id] || 'ONE_TIME') : 'ONE_TIME';
    const pkgList = getSupportedPackaging(p);
    const defaultPkg = pkgList.includes('GLASS_BOTTLE') ? 'GLASS_BOTTLE' : pkgList[0];
    const pkg: PackagingCode = pkgList.includes(selectedPkg[p.id])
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
  const heroSrc = sanitizeSafeImageUrl(settings.heroBannerUrl) || ASSETS.hero;
  const logoSrc = sanitizeSafeImageUrl(settings.brandLogoUrl) || ASSETS.logo;
  const tagline = lang === 'mr'
    ? (settings.taglineMr || 'शुद्धतेची परंपरा, विश्वासाची चव!')
    : lang === 'hi'
    ? (settings.taglineHi || 'शुद्धता की परंपरा, विश्वास का स्वाद!')
    : (settings.taglineEn || 'Pure Gir Cow Dairy Products');

  return (
    <div className="space-y-16 lg:space-y-24 pb-20">
      {/* Section 1: Asymmetric Royal Heritage Hero Showcase */}
      <section className="relative bg-[#0E271C] text-white overflow-hidden border-b border-[#C99A2E]/35">
        {/* Soft Ambient Golden Glow — no loud neon gradients */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(201,154,46,0.20),transparent_58%),radial-gradient(ellipse_at_bottom_left,rgba(16,41,29,0.95),rgba(10,27,19,0.98))]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.06] bg-[radial-gradient(#E8C56C_1px,transparent_1px)] [background-size:28px_28px]"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-20 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Editorial Copy Column */}
            <div className="lg:col-span-6 space-y-6">
              <div className="flex items-center gap-4">
                <div className="p-1 rounded-full border border-[#C99A2E]/70 bg-[#0E271C] shrink-0">
                  <img
                    src={logoSrc}
                    alt="Mauli Govardhan Goshala emblem"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 sm:w-14 sm:h-14 rounded-full object-cover border border-[#E8C56C]/50 bg-[#FBF8F0]"
                  />
                </div>
                <div className="border-l border-[#C99A2E]/40 pl-3.5">
                  <p className="text-xs sm:text-sm font-medium text-[#E8C56C] tracking-wide">
                    {tagline}
                  </p>
                  <p className="text-xs text-white/75 mt-0.5">{t.heroKicker}</p>
                </div>
              </div>

              <h1 className="font-display text-[clamp(2.3rem,4.4vw,3.9rem)] font-semibold leading-[1.08] tracking-tight text-[#FAF6EC] [text-wrap:balance]">
                {t.heroTitle}
              </h1>

              <div className="w-20 h-[1.5px] bg-[#C99A2E]/80" aria-hidden="true" />

              <p className="text-base text-[#DFE7E2] leading-relaxed max-w-xl">
                {t.heroSub}
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <a
                  href="#catalog"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#C99A2E] text-[#0E271C] text-sm font-semibold rounded-sm hover:bg-[#D9AC42] transition-colors whitespace-nowrap shrink-0"
                >
                  {t.shopNow}
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="#quick-order"
                  className="inline-flex items-center gap-2 px-5 py-3 border border-[#E8C56C]/45 text-[#FAF6EC] text-sm font-medium rounded-sm hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                >
                  {tr(lang, 'थेट ऑर्डर करा', 'सीधा ऑर्डर करें', 'Quick Order')}
                </a>
              </div>
            </div>

            {/* Museum-Framed Hero Photograph Column */}
            <div className="lg:col-span-6">
              <div className="brass-corner mx-1 sm:mx-2">
                <div className="relative rounded-sm overflow-hidden border border-[#C99A2E]/45 bg-[#122D21] shadow-2xl shadow-black/35">
                  <img
                    src={heroSrc}
                    alt="Lord Shri Krishna with Gir cow and calf in sunlit green Mauli Govardhan Goshala"
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[4/3] object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B1E16]/85 via-[#0B1E16]/30 to-transparent px-4 sm:px-5 pt-10 pb-3.5 flex items-center justify-between gap-3 text-[11px] text-[#FAF6EC]/90">
                    <span className="font-display tracking-wide">
                      {tr(lang, 'माऊली गोवर्धन गोशाळा · महाराष्ट्र', 'माऊली गोवर्धन गोशाला · महाराष्ट्र', 'Mauli Govardhan Goshala · Maharashtra')}
                    </span>
                    <span className="font-mono text-[#E8C56C] tabular-nums">
                      {tr(lang, 'A2 · शुद्ध देशी', 'A2 · शुद्ध देसी', 'A2 · Shuddh Deshi')}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Slim Brass-Ruled Key Pillars Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-0 mt-12 lg:mt-16 pt-8 border-t border-[#C99A2E]/30 text-xs sm:text-sm">
            <div className="lg:pr-6">
              <p className="font-mono text-base font-semibold text-[#E8C56C] tabular-nums">₹100 / ₹90</p>
              <p className="text-white/75 mt-1">{tr(lang, 'एकदा खरेदी आणि सबस्क्रिप्शन दर', 'एकमुश्त व सब्सक्रिप्शन दर', 'Dual One Time & Subscription price')}</p>
            </div>
            <div className="lg:px-6 lg:border-l lg:border-[#C99A2E]/25">
              <p className="font-mono text-base font-semibold text-[#E8C56C] tabular-nums">₹{glassDeposit} {t.depositLabel}</p>
              <p className="text-white/75 mt-1">{tr(lang, 'काचेची बाटली परत केल्यावर क्रेडिट', 'कांच की बोतल वापसी पर क्रेडिट', 'Refundable reusable glass bottle')}</p>
            </div>
            <div className="lg:px-6 lg:border-l lg:border-[#C99A2E]/25">
              <p className="font-mono text-base font-semibold text-[#E8C56C] tabular-nums">UPI · COD</p>
              <p className="text-white/75 mt-1">{tr(lang, 'ऑनलाइन आणि रोख पेमेंट', 'ऑनलाइन व नकद भुगतान', 'Razorpay/UPI & Cash on Delivery')}</p>
            </div>
            <div className="lg:pl-6 lg:border-l lg:border-[#C99A2E]/25">
              <p className="font-mono text-base font-semibold text-[#E8C56C] tabular-nums">
                {tr(lang, `वेळ ${settings.deliveryCutoffTime || '21:00'}`, `समय ${settings.deliveryCutoffTime || '21:00'}`, `Cutoff ${settings.deliveryCutoffTime || '21:00'}`)}
              </p>
              <p className="text-white/75 mt-1">{tr(lang, 'सकाळी ताजी गोशाळा डिलिव्हरी', 'सुबह ताज़ा गोशाला डिलीवरी', 'Next-morning dispatch schedule')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Artisanal Ledger Quick Order Desk */}
      <section id="quick-order" className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 -mt-8 sm:-mt-10 lg:-mt-14 relative z-10">
        <div className="bg-[#FFFDF8] dark:bg-[#121E18] border border-[#D9CFAF] dark:border-[#263C31] border-t-2 border-t-[#C99A2E] rounded-sm p-5 sm:p-8 shadow-lg shadow-[#0E271C]/8 dark:shadow-black/30 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E6DEC8] dark:border-[#22352B] pb-4">
            <div>
              <p className="text-[11px] font-mono tracking-wider uppercase text-[#9E7828] dark:text-[#E8C56C] mb-1">
                {tr(lang, '०१ · त्वरित ऑर्डर डेस्क', '01 · त्वरित ऑर्डर डेस्क', '01 · Quick Order Desk')}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#112F22] dark:text-[#EBF2EE] tracking-tight">
                {tr(lang, 'थेट ऑर्डर करा (Quick Order)', 'सीधा ऑर्डर करें (Quick Order)', 'Quick Order')}
              </h2>
              <p className="text-xs sm:text-sm text-[#4A544E] dark:text-[#A9B7AF] mt-1">
                {tr(
                  lang,
                  'उत्पादन, एकक आणि किती हवे ते निवडा — किंमत त्वरित पहा आणि येथूनच ऑर्डर कन्फर्म करा.',
                  'उत्पाद, इकाई और मात्रा चुनें — कीमत तुरंत देखें और यहीं से ऑर्डर कन्फर्म करें।',
                  'Pick your product, unit, and quantity — see the live price and confirm your order right here.'
                )}
              </p>
            </div>
            {qoLines.length > 0 && (
              <span className="text-xs font-medium text-[#163828] dark:text-[#8FD8B0] border-b border-[#C99A2E] pb-0.5 tabular-nums">
                {tr(lang, `निवडलेली उत्पादने: ${qoLines.length}`, `चुने गए उत्पाद: ${qoLines.length}`, `Selected Items: ${qoLines.length}`)}
              </span>
            )}
          </div>

          {/* Selection Controls Row */}
          {qoProduct && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
              {/* 1. Product Name Only Dropdown */}
              <label className="lg:col-span-3 block text-xs">
                <span className="text-[#163828] dark:text-[#8FD8B0] font-semibold block mb-1.5">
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
                      const nextPkgs = getSupportedPackaging(next);
                      if (!nextPkgs.includes(qoPackaging)) {
                        setQoPackaging(nextPkgs[0]);
                      }
                    }
                    setQoFeedback(null);
                  }}
                  className="w-full px-3 py-2.5 bg-white dark:bg-[#0F1A14] border border-[#D4CBB4] dark:border-[#24382E] rounded-xl text-sm font-medium text-[#161B18] dark:text-[#F0EDE4] focus:outline-none focus:border-[#163828] dark:focus:border-[#8FD8B0]"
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
                <span className="text-[#163828] dark:text-[#8FD8B0] font-semibold block mb-1.5">
                  {tr(lang, 'एकक निवडा', 'इकाई चुनें', 'Select Unit')}
                </span>
                <select
                  value={effectiveQoUnit}
                  onChange={(e) => {
                    setQoUnit(e.target.value);
                    setQoFeedback(null);
                  }}
                  className="w-full px-3 py-2.5 bg-white dark:bg-[#0F1A14] border border-[#D4CBB4] dark:border-[#24382E] rounded-xl text-sm font-medium text-[#161B18] dark:text-[#F0EDE4] focus:outline-none focus:border-[#163828] dark:focus:border-[#8FD8B0]"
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
                <span className="text-[#163828] dark:text-[#8FD8B0] font-semibold block mb-1.5">
                  {tr(lang, 'किती (प्रमाण)', 'कितना (मात्रा)', 'Quantity')}
                </span>
                <div className="flex items-center justify-between bg-white dark:bg-[#0F1A14] border border-[#D4CBB4] dark:border-[#24382E] rounded-xl overflow-hidden h-[42px]">
                  <button
                    type="button"
                    onClick={() => setQoQty((q) => Math.max(1, q - 1))}
                    aria-label={tr(lang, 'प्रमाण कमी करा', 'मात्रा कम करें', 'Decrease quantity')}
                    className="w-11 h-full flex items-center justify-center text-[#161B18] dark:text-[#F0EDE4] hover:bg-[#F5F1E6] dark:hover:bg-[#1B2D24] cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#161B18] dark:text-[#F0EDE4]">{qoQty}</span>
                  <button
                    type="button"
                    onClick={() => setQoQty((q) => Math.min(20, q + 1))}
                    aria-label={tr(lang, 'प्रमाण वाढवा', 'मात्रा बढ़ाएं', 'Increase quantity')}
                    className="w-11 h-full flex items-center justify-center text-[#161B18] dark:text-[#F0EDE4] hover:bg-[#F5F1E6] dark:hover:bg-[#1B2D24] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* 4. Purchase Type */}
              <label className="lg:col-span-2 block text-xs">
                <span className="text-[#163828] dark:text-[#8FD8B0] font-semibold block mb-1.5">
                  {tr(lang, 'खरेदी प्रकार', 'खरीद प्रकार', 'Purchase Type')}
                </span>
                <select
                  value={effectiveQoPurchaseType}
                  onChange={(e) => setQoPurchaseType(e.target.value as PurchaseType)}
                  className="w-full px-3 py-2.5 bg-white dark:bg-[#0F1A14] border border-[#D4CBB4] dark:border-[#24382E] rounded-xl text-sm text-[#161B18] dark:text-[#F0EDE4] focus:outline-none focus:border-[#163828] dark:focus:border-[#8FD8B0]"
                >
                  <option value="ONE_TIME">{t.oneTime}</option>
                  {qoProduct.subscriptionEnabled && (
                    <option value="SUBSCRIPTION">{t.subscription}</option>
                  )}
                </select>
              </label>

              {/* 5. Packaging */}
              <label className="lg:col-span-3 block text-xs">
                <span className="text-[#163828] dark:text-[#8FD8B0] font-semibold block mb-1.5">
                  {tr(lang, 'पॅकिंग निवडा', 'पैकिंग चुनें', 'Packaging')}
                </span>
                <select
                  value={effectiveQoPkg}
                  onChange={(e) => setQoPackaging(e.target.value as PackagingCode)}
                  className="w-full px-3 py-2.5 bg-white dark:bg-[#0F1A14] border border-[#D4CBB4] dark:border-[#24382E] rounded-xl text-sm text-[#161B18] dark:text-[#F0EDE4] focus:outline-none focus:border-[#163828] dark:focus:border-[#8FD8B0]"
                >
                  {qoPkgList.map((pkgCode) => {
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
            <div className="bg-white dark:bg-[#0F1A14] border border-[#E0D6BC] dark:border-[#24382E] rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F5F1E6] dark:bg-[#1B2D24] text-[#4A544E] dark:text-[#B2BDB7] border-b border-[#E0D6BC] dark:border-[#24382E]">
                  <tr>
                    <th className="py-2 px-3">{tr(lang, 'निवडलेले उत्पादन', 'चुना गया उत्पाद', 'Item')}</th>
                    <th className="py-2 px-3">{tr(lang, 'एकक', 'इकाई', 'Unit')}</th>
                    <th className="py-2 px-3 text-right">{tr(lang, 'नग', 'मात्रा', 'Qty')}</th>
                    <th className="py-2 px-3 text-right">{tr(lang, 'किंमत', 'कीमत', 'Amount')}</th>
                    <th className="py-2 px-3 text-right">{tr(lang, 'काढा', 'हटाएं', 'Remove')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE2] dark:divide-[#1E2F26] text-[#161B18] dark:text-[#F0EDE4]">
                  {qoLines.map((l) => (
                    <tr key={l.key}>
                      <td className="py-2 px-3 font-medium">
                        {getLocalizedName(l.product, lang)}
                        <span className="text-[#6A746E] dark:text-[#8A9991] font-normal ml-1.5">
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
                          className="text-[#991B1B] dark:text-[#FCA5A5] p-1 cursor-pointer"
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
          <div className="bg-white dark:bg-[#0F1A14] border border-[#E0D6BC] dark:border-[#24382E] rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1 text-xs">
              {qoLines.length === 0 && currentLine ? (
                <p className="text-[#4A544E] dark:text-[#B2BDB7]">
                  <strong className="text-[#161B18] dark:text-[#F0EDE4] text-sm">{getLocalizedName(currentLine.product, lang)}</strong>
                  {' · '}{currentLine.unitLabel} × <span className="font-mono font-semibold">{currentLine.quantity}</span>
                  {' · '}{tr(lang, 'दर', 'दर', 'Rate')}: <span className="font-mono font-semibold">{formatINR(currentLine.unitPrice)}</span>
                </p>
              ) : (
                <p className="text-[#4A544E] dark:text-[#B2BDB7]">
                  {tr(lang, `${qoLines.length} निवडलेल्या वस्तूंची एकत्रित किंमत`, `${qoLines.length} चुनी गई वस्तुओं की कुल कीमत`, `Combined total for ${qoLines.length} selected items`)}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#4A544E] dark:text-[#B2BDB7]">
                <span>{tr(lang, 'वस्तूंची किंमत', 'वस्तु कीमत', 'Items')}: <strong className="font-mono tabular-nums text-[#161B18] dark:text-[#F0EDE4]">{formatINR(qoSubtotal)}</strong></span>
                {qoDeposits > 0 && (
                  <span className="text-[#92400E] dark:text-[#E8C56C]">{t.bottleDeposit}: <strong className="font-mono tabular-nums">+ {formatINR(qoDeposits)}</strong></span>
                )}
                {qoTaxes > 0 && (
                  <span>{t.taxes}: <strong className="font-mono tabular-nums">+ {formatINR(qoTaxes)}</strong></span>
                )}
                <span>{t.deliveryCharges}: <strong className="font-mono tabular-nums">{qoDeliveryFee === 0 ? t.free : `+ ${formatINR(qoDeliveryFee)}`}</strong></span>
                <span className="text-sm font-semibold text-[#163828] dark:text-[#8FD8B0]">
                  {tr(lang, 'एकूण किंमत', 'कुल कीमत', 'Total')}: <strong className="font-mono text-lg tabular-nums">{formatINR(qoGrandTotal)}</strong>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleAddQuickLine}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-[#EFECE2] dark:bg-[#1B2D24] text-[#161B18] dark:text-[#F0EDE4] text-xs font-semibold rounded-xl hover:bg-[#E0D6BC] dark:hover:bg-[#24382E] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                {tr(lang, 'अजून वस्तू जोडा', 'और वस्तु जोड़ें', 'Add Item to List')}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (qoProduct) {
                    onAddToCart(qoProduct, effectiveQoPurchaseType, effectiveQoPkg, qoQty);
                    setJustAdded('quick-bar');
                    setTimeout(() => setJustAdded((cur) => (cur === 'quick-bar' ? null : cur)), 1200);
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 border border-[#163828] dark:border-[#8FD8B0]/60 text-[#163828] dark:text-[#8FD8B0] text-xs font-semibold rounded-xl hover:bg-[#163828]/5 dark:hover:bg-[#1B2D24] cursor-pointer whitespace-nowrap"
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
                className="col-span-2 inline-flex items-center justify-center gap-1.5 px-5 py-3 sm:py-2.5 bg-[#163828] dark:bg-[#23543D] text-white text-xs font-semibold rounded-xl hover:bg-[#1F4B36] dark:hover:bg-[#2B664A] cursor-pointer whitespace-nowrap"
              >
                {tr(lang, 'ऑर्डर कन्फर्म करा', 'ऑर्डर कन्फर्म करें', 'Confirm Order')}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Inline Delivery & Order Confirmation Form */}
          {qoConfirmOpen && (
            <form onSubmit={handleQuickSubmitOrder} className="bg-white dark:bg-[#0F1A14] border border-[#163828]/30 dark:border-[#2C4639] rounded-xl p-4 sm:p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE2] dark:border-[#1E2F26] pb-2.5">
                <h3 className="text-sm font-semibold text-[#163828] dark:text-[#8FD8B0]">
                  {tr(lang, 'डिलिव्हरी तपशील भरा व ऑर्डर प्लेस करा', 'डिलीवरी विवरण भरें और ऑर्डर करें', 'Enter Delivery Details & Place Order')}
                </h3>
                <span className="font-mono font-semibold text-[#163828] dark:text-[#8FD8B0]">
                  {tr(lang, 'एकूण देय', 'कुल देय', 'Total Payable')}: {formatINR(qoGrandTotal)}
                </span>
              </div>

              {/* Customer Name Dropdown + Auto-Selected Subscriber / Random Toggle */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-3.5 rounded-xl bg-[#FBF8F0] dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E]">
                <label className="md:col-span-6 block">
                  <span className="block font-medium text-[#4A544E] dark:text-[#B2BDB7] mb-1">
                    {tr(lang, 'ग्राहकाचे नाव निवडा (सबस्क्रायबर / रँडम)', 'ग्राहक का नाम चुनें (सब्सक्राइबर / रैंडम)', 'Select Customer (Subscriber / Random)')}
                  </span>
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => handleSelectCustomerOption(e.target.value)}
                    className="w-full px-3 py-2.5 border border-[#D4CBB4] dark:border-[#24382E] rounded-lg bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] text-xs"
                  >
                    <option value="__NEW_RANDOM__">
                      {tr(lang, '+ नवीन रँडम ग्राहक (नाव खाली लिहा)', '+ नया रैंडम ग्राहक (नाम नीचे लिखें)', '+ New Random Customer (Type name below)')}
                    </option>
                    {subscriberOptions.length > 0 && (
                      <optgroup label={tr(lang, 'सबस्क्रायबर (नियमित ग्राहक)', 'सब्सक्राइबर (नियमित ग्राहक)', 'Subscribers (Regular)')}>
                        {subscriberOptions.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}{c.village ? ` · ${c.village}` : ''}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {randomOptions.length > 0 && (
                      <optgroup label={tr(lang, 'जतन केलेले रँडम ग्राहक', 'सहेजे गए रैंडम ग्राहक', 'Saved Random Customers')}>
                        {randomOptions.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}{c.village ? ` · ${c.village}` : ''}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </label>

                <div className="md:col-span-6 flex flex-col justify-end">
                  <span className="block font-medium text-[#4A544E] dark:text-[#B2BDB7] mb-1">
                    {tr(lang, 'ग्राहक प्रकार (आपोआप निवडला जातो)', 'ग्राहक प्रकार (स्वतः चुना जाता है)', 'Customer Type (Auto-selected)')}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setQoCustomerType('REGULAR');
                        setQoPurchaseType('SUBSCRIPTION');
                        setQoPayment('COD');
                      }}
                      className={`py-2.5 px-3 rounded-lg font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                        qoCustomerType === 'REGULAR'
                          ? 'bg-[#163828] dark:bg-[#23543D] text-white border-[#163828] dark:border-[#23543D]'
                          : 'bg-white dark:bg-[#0F1A14] text-[#4A544E] dark:text-[#B2BDB7] border-[#D4CBB4] dark:border-[#24382E]'
                      }`}
                    >
                      {tr(lang, 'सबस्क्रायबर', 'सब्सक्राइबर', 'Subscriber')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQoCustomerType('RANDOM');
                        setQoPurchaseType('ONE_TIME');
                      }}
                      className={`py-2.5 px-3 rounded-lg font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                        qoCustomerType === 'RANDOM'
                          ? 'bg-[#92400E] text-white border-[#92400E]'
                          : 'bg-white dark:bg-[#0F1A14] text-[#4A544E] dark:text-[#B2BDB7] border-[#D4CBB4] dark:border-[#24382E]'
                      }`}
                    >
                      {tr(lang, 'रँडम ग्राहक', 'रैंडम ग्राहक', 'Random')}
                    </button>
                  </div>
                </div>

                {qoCustomerType === 'REGULAR' && (
                  <p className="md:col-span-12 text-[#166534] dark:text-[#8FD8B0] bg-[#ECFDF5] dark:bg-[#112A1F] border border-[#A7F3D0] dark:border-[#1E563B] rounded-md px-3 py-2 font-medium">
                    {tr(
                      lang,
                      'सबस्क्रायबर निवडले आहे — या ऑर्डरचे बिल थेट त्यांच्या मासिक बिलिंगमध्ये जोडले जाईल (सबस्क्रिप्शन दराने).',
                      'सब्सक्राइबर चुना गया है — इस ऑर्डर का बिल सीधे उनके मासिक बिलिंग में जोड़ा जाएगा।',
                      'Subscriber selected — this order will be added directly to their monthly billing at subscriber rate.'
                    )}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <VoiceField lang={lang} value={qoName} onChangeText={setQoName} mode="replace">
                  <input
                    type="text"
                    required
                    value={qoName}
                    onChange={(e) => setQoName(e.target.value)}
                    placeholder={tr(lang, 'ग्राहकाचे नाव *', 'ग्राहक का नाम *', 'Customer Name *')}
                    className="w-full pl-3 pr-9 py-2.5 bg-white dark:bg-[#14211B] text-[#161B18] dark:text-[#F0EDE4] placeholder:text-[#8A9991] border border-[#D4CBB4] dark:border-[#24382E] rounded-lg"
                  />
                </VoiceField>
                <VoiceField lang={lang} value={qoPhone} onChangeText={(v) => setQoPhone(v.replace(/[^0-9+\-\s]/g, ''))} mode="replace">
                  <input
                    type="tel"
                    required={qoCustomerType === 'RANDOM'}
                    value={qoPhone}
                    onChange={(e) => setQoPhone(e.target.value)}
                    placeholder={qoCustomerType === 'REGULAR'
                      ? tr(lang, 'WhatsApp मोबाईल (ऐच्छिक)', 'WhatsApp मोबाइल (वैकल्पिक)', 'WhatsApp Mobile (optional)')
                      : tr(lang, 'WhatsApp मोबाईल *', 'WhatsApp मोबाइल *', 'WhatsApp Mobile *')}
                    className="w-full pl-3 pr-9 py-2.5 bg-white dark:bg-[#14211B] text-[#161B18] dark:text-[#F0EDE4] placeholder:text-[#8A9991] border border-[#D4CBB4] dark:border-[#24382E] rounded-lg font-mono"
                  />
                </VoiceField>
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
                  className="px-3 py-2.5 border border-[#D4CBB4] dark:border-[#24382E] rounded-lg bg-white dark:bg-[#14211B] text-[#161B18] dark:text-[#F0EDE4]"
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
                  className="px-3 py-2.5 bg-white dark:bg-[#14211B] text-[#161B18] dark:text-[#F0EDE4] placeholder:text-[#8A9991] border border-[#D4CBB4] dark:border-[#24382E] rounded-lg font-mono"
                />
                <VoiceField lang={lang} value={qoAddress} onChangeText={setQoAddress} className="sm:col-span-2">
                  <input
                    type="text"
                    required={qoCustomerType === 'RANDOM'}
                    value={qoAddress}
                    onChange={(e) => setQoAddress(e.target.value)}
                    placeholder={qoCustomerType === 'REGULAR'
                      ? tr(lang, 'पत्ता (ऐच्छिक — जतन केलेला पत्ता वापरला जाईल)', 'पता (वैकल्पिक — सहेजा हुआ पता उपयोग होगा)', 'Address (optional — saved address used)')
                      : tr(lang, 'फ्लॅट, इमारत, सोसायटी, रस्ता *', 'फ्लैट, बिल्डिंग, सोसायटी, पता *', 'Flat, Building, Society *')}
                    className="w-full pl-3 pr-9 py-2.5 bg-white dark:bg-[#14211B] text-[#161B18] dark:text-[#F0EDE4] placeholder:text-[#8A9991] border border-[#D4CBB4] dark:border-[#24382E] rounded-lg"
                  />
                </VoiceField>
                <select
                  value={qoCustomerType === 'REGULAR' ? 'COD' : qoPayment}
                  disabled={qoCustomerType === 'REGULAR'}
                  onChange={(e) => setQoPayment(e.target.value as PaymentMethod)}
                  className="px-3 py-2.5 border border-[#D4CBB4] dark:border-[#24382E] rounded-lg bg-white dark:bg-[#14211B] text-[#161B18] dark:text-[#F0EDE4] disabled:bg-[#F3F1EC] dark:disabled:bg-[#1B2D24]"
                >
                  {qoCustomerType === 'REGULAR' ? (
                    <option value="COD">{tr(lang, 'मासिक बिलिंगमध्ये जमा', 'मासिक बिल में जोड़ें', 'Add to Monthly Bill')}</option>
                  ) : (
                    <>
                      <option value="COD">{t.cod}</option>
                      <option value="ONLINE_UPI">{t.onlineUpi}</option>
                    </>
                  )}
                </select>
                <button
                  type="submit"
                  disabled={qoSubmitting}
                  className="px-5 py-3 sm:py-2.5 bg-[#C99A2E] text-[#10291D] font-semibold rounded-xl hover:bg-[#D8AB3E] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  {qoSubmitting
                    ? tr(lang, 'ऑर्डर नोंदवत आहे…', 'ऑर्डर दर्ज हो रहा है…', 'Placing Order…')
                    : qoCustomerType === 'REGULAR'
                    ? tr(lang, `बिलिंगमध्ये जोडा · ${formatINR(qoGrandTotal)}`, `बिल में जोड़ें · ${formatINR(qoGrandTotal)}`, `Add to Bill · ${formatINR(qoGrandTotal)}`)
                    : tr(lang, `ऑर्डर प्लेस करा · ${formatINR(qoGrandTotal)}`, `ऑर्डर करें · ${formatINR(qoGrandTotal)}`, `Place Order · ${formatINR(qoGrandTotal)}`)}
                </button>
              </div>

              {pinResult && (
                <p className={pinResult.ok ? 'text-[#166534] dark:text-[#8FD8B0]' : 'text-[#991B1B] dark:text-[#FCA5A5]'}>{pinResult.text}</p>
              )}
            </form>
          )}

          {qoFeedback && (
            <div
              className={`text-xs px-4 py-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                qoFeedback.ok
                  ? 'bg-[#ECFDF5] dark:bg-[#112A1F] text-[#166534] dark:text-[#8FD8B0] border-[#A7F3D0] dark:border-[#1E563B]'
                  : 'bg-[#FEF2F2] dark:bg-[#2F1616] text-[#991B1B] dark:text-[#FCA5A5] border-[#FECACA] dark:border-[#5C2323]'
              }`}
            >
              <span>{qoFeedback.text}</span>
              {qoFeedback.ok && lastQuickOrder && (() => {
                const msg = buildOrderBillMessage(lastQuickOrder, settings, lang);
                const waUrl = buildWhatsAppUrl(lastQuickOrder.customerPhone, msg) || buildWhatsAppShareUrl(msg);
                return (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#15803D] text-white font-semibold rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="w-4 h-4" />
                    {tr(lang, 'बिल थेट WhatsApp वर पाठवा', 'बिल सीधे WhatsApp पर भेजें', 'Send Bill on WhatsApp')}
                  </a>
                );
              })()}
            </div>
          )}
        </div>
      </section>

      {/* Section 3: Editable Product Categories + Dual Pricing Catalog */}
      <section id="catalog" className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 space-y-7 sm:space-y-9">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-4 border-b border-[#E2D9C2] dark:border-[#22352B]">
          <div>
            <p className="text-[11px] font-mono tracking-wider uppercase text-[#9E7828] dark:text-[#E8C56C] mb-1.5">
              {tr(lang, '०२ · शुद्ध गोशाळा उत्पादने', '02 · शुद्ध गोशाला उत्पाद', '02 · Fresh Goshala Collection')}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#112F22] dark:text-[#F0EDE4] tracking-tight [text-wrap:balance]">
              {t.dualPricingTitle}
            </h2>
            <p className="text-sm text-[#4A544E] dark:text-[#B2BDB7] mt-1.5 max-w-xl">
              {tr(
                lang,
                'एकदा खरेदी किंवा सबस्क्रिप्शन दर निवडा आणि उपलब्ध पॅकिंग पहा.',
                'एकमुश्त या सब्सक्रिप्शन दर चुनें और उपलब्ध पैकिंग देखें।',
                'Best-selling daily fresh milk and traditional dairy products crafted in small batches.'
              )}
            </p>
          </div>
          <VoiceField lang={lang} value={searchQuery} onChangeText={setSearchQuery} mode="replace" className="w-full md:w-72">
            <Search className="w-4 h-4 text-[#6A746E] dark:text-[#8A9991] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tr(lang, 'उत्पादन शोधा...', 'उत्पाद खोजें...', 'Search products...')}
              className="w-full pl-9 pr-9 py-2.5 bg-[#FFFDF8] dark:bg-[#121E18] text-[#161B18] dark:text-[#F0EDE4] placeholder:text-[#8A9991] border border-[#D4CBB4] dark:border-[#24382E] rounded-sm text-xs focus:outline-none focus:border-[#C99A2E]"
            />
          </VoiceField>
        </div>

        {/* 8 Editable Category Tabs — refined underline rail */}
        <div className="flex items-center gap-2 sm:gap-5 border-b border-[#E2D9C2] dark:border-[#22352B] overflow-x-auto no-scrollbar">
          <button
            onClick={() => setCategory('ALL')}
            className={`pb-3 px-1.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              category === 'ALL'
                ? 'border-[#C99A2E] text-[#112F22] dark:text-[#F0EDE4] font-semibold'
                : 'border-transparent text-[#6A746E] dark:text-[#98A8A0] hover:text-[#112F22] dark:hover:text-[#F0EDE4]'
            }`}
          >
            {t.categoryAll}
          </button>
          {categories.filter((c) => c.active).map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategory(cat.slug)}
              className={`pb-3 px-1.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                category === cat.slug
                  ? 'border-[#C99A2E] text-[#112F22] dark:text-[#F0EDE4] font-semibold'
                  : 'border-transparent text-[#6A746E] dark:text-[#98A8A0] hover:text-[#112F22] dark:hover:text-[#F0EDE4]'
              }`}
            >
              {getLocalizedName(cat, lang)}
            </button>
          ))}
        </div>

        {activeProducts.length === 0 ? (
          <div className="bg-[#FFFDF8] dark:bg-[#121E18] border border-[#E2D9C2] dark:border-[#24382E] rounded-sm p-12 text-center text-sm text-[#6A746E] dark:text-[#8A9991]">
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
                  className="group flex flex-col bg-[#FFFDF8] dark:bg-[#121E18] border border-[#E2D9C2] dark:border-[#24382E] hover:border-[#C99A2E]/75 dark:hover:border-[#C99A2E]/60 rounded-sm overflow-hidden transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-[#0E271C]/6 dark:hover:shadow-black/30"
                >
                  <div className="relative aspect-[4/3] w-full bg-[#EFE9DC] dark:bg-[#0D1712] overflow-hidden border-b border-[#EAE2CE] dark:border-[#1E2F26]">
                    <ProductVisual product={product} alt={getLocalizedName(product, lang)} />
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(product.id)}
                      aria-label={isSaved ? tr(lang, 'विशलिस्ट मधून काढा', 'पसंदीदा से हटाएं', 'Remove from wishlist') : tr(lang, 'विशलिस्ट मध्ये जतन करा', 'पसंदीदा में सहेजें', 'Save to wishlist')}
                      className="absolute top-3 right-3 w-9 h-9 rounded-full bg-[#FFFDF8]/92 dark:bg-[#121E18]/90 backdrop-blur-sm flex items-center justify-center border border-[#D9CFAF] dark:border-[#2A4035] hover:border-[#C99A2E] transition-colors cursor-pointer"
                    >
                      <Heart className={`w-4 h-4 ${isSaved ? 'fill-[#991B1B] text-[#991B1B] dark:fill-[#F87171] dark:text-[#F87171]' : 'text-[#4A544E] dark:text-[#B2BDB7]'}`} />
                    </button>
                  </div>

                  <div className="flex-1 flex flex-col p-5 sm:p-6">
                    <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[#9E7828] dark:text-[#E8C56C] mb-1.5">
                      <span>{formatCategoryCode(product.category, lang)}</span>
                      <span className="tabular-nums text-[#6A746E] dark:text-[#8A9991]">{product.variantLabel}</span>
                    </div>

                    <h3 className="font-display text-xl font-semibold text-[#112F22] dark:text-[#F0EDE4] leading-snug">
                      {getLocalizedName(product, lang)}
                    </h3>
                    <p className="text-xs text-[#4A544E] dark:text-[#B2BDB7] mt-1.5 mb-4 line-clamp-2 min-h-[2.25rem] leading-relaxed">
                      {getLocalizedDesc(product, lang)}
                    </p>

                    <div className="flex items-baseline justify-between pb-3.5 mb-3.5 border-b border-[#EAE2CE] dark:border-[#1E2F26] text-xs">
                      <span className="text-[#4A544E] dark:text-[#B2BDB7]">
                        {t.oneTime}: <strong className="font-mono text-[#112F22] dark:text-[#F0EDE4] tabular-nums">{formatINR(product.oneTimePrice)}</strong>
                      </span>
                      {product.subscriptionEnabled && (
                        <span className="text-[#166534] dark:text-[#8FD8B0]">
                          {t.subscription}: <strong className="font-mono tabular-nums">{formatINR(product.subscriptionPrice)}</strong>
                          {savings > 0 ? ` (${t.save} ${formatINR(savings)})` : ''}
                        </span>
                      )}
                    </div>

                    <div className="mb-3">
                      <div className="grid grid-cols-2 gap-1 p-1 bg-[#F3ECE0] dark:bg-[#0D1712] rounded-sm border border-[#E6DEC8] dark:border-[#1E2F26]">
                        <button
                          type="button"
                          onClick={() => setSelectedType((prev) => ({ ...prev, [product.id]: 'ONE_TIME' }))}
                          className={`py-2 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                            pType === 'ONE_TIME' ? 'bg-[#FFFDF8] dark:bg-[#1B2D24] text-[#112F22] dark:text-[#F0EDE4] shadow-sm font-semibold' : 'text-[#4A544E] dark:text-[#8A9991]'
                          }`}
                        >
                          {t.oneTime}
                        </button>
                        <button
                          type="button"
                          disabled={!product.subscriptionEnabled}
                          onClick={() => setSelectedType((prev) => ({ ...prev, [product.id]: 'SUBSCRIPTION' }))}
                          className={`py-2 text-xs font-medium rounded-sm transition-colors whitespace-nowrap ${
                            !product.subscriptionEnabled
                              ? 'text-[#A0A7A2] dark:text-[#4D5D55] cursor-not-allowed'
                              : pType === 'SUBSCRIPTION'
                              ? 'bg-[#112F22] dark:bg-[#23543D] text-[#FAF6EC] shadow-sm cursor-pointer font-semibold'
                              : 'text-[#4A544E] dark:text-[#8A9991] cursor-pointer'
                          }`}
                        >
                          {t.subscription}
                        </button>
                      </div>
                    </div>

                    <div className="mb-4 flex flex-wrap gap-1.5">
                      {getSupportedPackaging(product).map((pkgCode) => {
                        const info = pkgMap[pkgCode];
                        const isSelected = pkg === pkgCode;
                        const label = info ? getLocalizedName(info, lang) : pkgCode;
                        const dep = pkgCode === 'GLASS_BOTTLE' ? (info?.depositAmount ?? glassDeposit) : 0;
                        return (
                          <button
                            key={pkgCode}
                            type="button"
                            onClick={() => setSelectedPkg((prev) => ({ ...prev, [product.id]: pkgCode }))}
                            className={`flex-1 min-w-[115px] px-2.5 py-2 text-left rounded-sm border text-xs transition-colors cursor-pointer ${
                              isSelected
                                ? 'border-[#C99A2E] dark:border-[#E8C56C] bg-[#FAF4E4] dark:bg-[#17281F] text-[#112F22] dark:text-[#F0EDE4]'
                                : 'border-[#E2D9C2] dark:border-[#24382E] bg-[#FFFDF8] dark:bg-[#0D1712] text-[#4A544E] dark:text-[#B2BDB7] hover:border-[#C99A2E]/60'
                            }`}
                          >
                            <div className="font-medium truncate">{label}</div>
                            <div className="text-[11px] font-mono tabular-nums text-[#6A746E] dark:text-[#8A9991] mt-0.5">
                              {dep > 0 ? `+ ₹${dep} ${t.depositLabel}` : t.noDeposit}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-auto pt-4 border-t border-[#E2D9C2] dark:border-[#24382E] flex items-center justify-between gap-3">
                      <div>
                        <div className="font-mono text-xl font-semibold tabular-nums text-[#112F22] dark:text-[#F0EDE4]">
                          {formatINR(activeUnitPrice)}
                        </div>
                        <div className="text-[11px] text-[#6A746E] dark:text-[#8A9991] font-mono tabular-nums">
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
                        className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-sm text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          justAdded === product.id
                            ? 'bg-[#166534] text-white'
                            : 'bg-[#112F22] dark:bg-[#23543D] text-[#FAF6EC] border border-[#C99A2E]/35 hover:bg-[#194230] dark:hover:bg-[#2B664A]'
                        }`}
                      >
                        {justAdded === product.id ? <Check className="w-3.5 h-3.5 text-[#E8C56C]" /> : null}
                        {justAdded === product.id ? t.added : t.addToCart}
                      </button>
                    </div>

                    {pType === 'SUBSCRIPTION' && product.subscriptionEnabled && (
                      <button
                        type="button"
                        onClick={() => onGoToSubscribe(product)}
                        className="mt-2.5 w-full py-2.5 text-xs font-medium text-[#112F22] dark:text-[#8FD8B0] border border-[#C99A2E]/50 dark:border-[#2C6B4D] rounded-sm hover:bg-[#FAF4E4] dark:hover:bg-[#1B2D24] transition-colors cursor-pointer"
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

      {/* Section 4: Editorial Dual Packaging Showcase */}
      <section id="packaging" className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch bg-[#FFFDF8] dark:bg-[#121E18] border border-[#D9CFAF] dark:border-[#263C31] rounded-sm overflow-hidden">
          <div className="lg:col-span-6 bg-[#EFE9DC] dark:bg-[#0D1712] overflow-hidden">
            <img
              src={ASSETS.packagingCompare}
              alt="Milk pouch compared side by side with reusable glass bottle"
              referrerPolicy="no-referrer"
              loading="lazy"
              className="w-full h-72 sm:h-80 lg:h-full object-cover"
            />
          </div>
          <div className="lg:col-span-6 p-7 sm:p-11 flex flex-col justify-center">
            <p className="text-[11px] font-mono tracking-wider uppercase text-[#9E7828] dark:text-[#E8C56C] mb-2">
              {tr(lang, '०३ · पॅकिंग पारदर्शकता', '03 · पैकिंग पारदर्शिता', '03 · Dual Packaging Standard')}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#112F22] dark:text-[#F0EDE4] mb-3 tracking-tight [text-wrap:balance]">
              {t.dualPackagingTitle}
            </h2>
            <p className="text-sm text-[#4A544E] dark:text-[#B2BDB7] mb-7 leading-relaxed">{t.depositNote}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6 border-t border-[#E2D9C2] dark:border-[#24382E]">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-[#112F22] dark:text-[#F0EDE4] mb-2">
                  <Package className="w-4 h-4 text-[#163828] dark:text-[#8FD8B0]" />
                  <span>{t.milkPouch}</span>
                </div>
                <p className="text-xs text-[#4A544E] dark:text-[#B2BDB7] leading-relaxed">
                  {tr(
                    lang,
                    'स्वच्छ व सुरक्षित एकवेळचे मिल्क पाउच; कोणतीही अतिरिक्त अनामत रक्कम नाही आणि स्वतंत्र साठा नोंद.',
                    'स्वच्छ सिंगल-यूज़ मिल्क पाउच; कोई अतिरिक्त जमा राशि नहीं और अलग स्टॉक ट्रैकिंग।',
                    'Hygienic single-use pouch with zero refundable deposit and dedicated inventory SKU tracking.'
                  )}
                </p>
              </div>
              <div className="sm:border-l sm:border-[#E2D9C2] dark:sm:border-[#24382E] sm:pl-6">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#112F22] dark:text-[#F0EDE4] mb-2">
                  <RefreshCw className="w-4 h-4 text-[#C99A2E] dark:text-[#E8C56C]" />
                  <span>{t.glassBottle}</span>
                </div>
                <p className="text-xs text-[#4A544E] dark:text-[#B2BDB7] leading-relaxed">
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
      <section id="our-goshala" className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div>
              <p className="text-[11px] font-mono tracking-wider uppercase text-[#9E7828] dark:text-[#E8C56C] mb-2">
                {lang === 'mr' ? '०४ · गोसेवा आणि शुद्धता' : lang === 'hi' ? '04 · गोसेवा और शुद्धता' : '04 · Our Heritage & Goshala'}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#112F22] dark:text-[#F0EDE4] tracking-tight [text-wrap:balance]">
                {lang === 'mr'
                  ? 'माऊली गोवर्धन गोशाळा का निवडावी?'
                  : lang === 'hi'
                  ? 'माऊली गोवर्धन गोशाला क्यों चुनें?'
                  : 'Why Choose Mauli Govardhan Goshala?'}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6 pt-4 border-t border-[#E2D9C2] dark:border-[#24382E]">
              <div className="pb-5 border-b border-[#E8E0CB] dark:border-[#1E2F26]">
                <Sun className="w-4 h-4 text-[#C99A2E] dark:text-[#E8C56C] mb-2.5" />
                <h3 className="font-display text-base font-semibold text-[#112F22] dark:text-[#F0EDE4]">
                  {tr(lang, 'देशी गीर गाय संगोपन', 'देसी गिर गाय पालन', 'Native Gir Cow Herd')}
                </h3>
                <p className="text-xs text-[#4A544E] dark:text-[#B2BDB7] mt-1.5 leading-relaxed">
                  {tr(
                    lang,
                    'हॉर्मोन किंवा प्रतिजैविके न वापरता नैसर्गिक हिरवा चारा खाणाऱ्या देशी गीर गाईंचे शुद्ध दूध.',
                    'बिना हार्मोन या एंटीबायोटिक के प्राकृतिक हरा चारा खाने वाली देसी गिर गायों का शुद्ध दूध।',
                    'Free-grazing desi Gir cows fed green fodder without hormones or antibiotics.'
                  )}
                </p>
              </div>
              <div className="pb-5 border-b border-[#E8E0CB] dark:border-[#1E2F26]">
                <ShieldCheck className="w-4 h-4 text-[#163828] dark:text-[#8FD8B0] mb-2.5" />
                <h3 className="font-display text-base font-semibold text-[#112F22] dark:text-[#F0EDE4]">
                  {tr(lang, 'पारदर्शक किंमत प्रणाली', 'पारदर्शी कीमत प्रणाली', 'Transparent Pricing')}
                </h3>
                <p className="text-xs text-[#4A544E] dark:text-[#B2BDB7] mt-1.5 leading-relaxed">
                  {tr(
                    lang,
                    'एकदा खरेदी व सबस्क्रिप्शन दरांमधील स्पष्ट फरक आणि काचेच्या बाटल्यांचे स्वतंत्र अनामत लेजर.',
                    'एकमुश्त व सब्सक्रिप्शन दरों में स्पष्ट अंतर और कांच की बोतलों का अलग जमा लेजर।',
                    'Clear One Time vs Subscription prices and refundable bottle deposit ledger.'
                  )}
                </p>
              </div>
              <div className="pb-5 sm:pb-0 sm:border-b-0 border-b border-[#E8E0CB] dark:border-[#1E2F26]">
                <RefreshCw className="w-4 h-4 text-[#163828] dark:text-[#8FD8B0] mb-2.5" />
                <h3 className="font-display text-base font-semibold text-[#112F22] dark:text-[#F0EDE4]">
                  {tr(lang, 'पारंपरिक शुद्ध देशी पद्धत', 'पारंपरिक शुद्ध देसी पद्धति', 'Pure Deshi Tradition')}
                </h3>
                <p className="text-xs text-[#4A544E] dark:text-[#B2BDB7] mt-1.5 leading-relaxed">
                  {tr(
                    lang,
                    'पूर्ण दूधाच्या दह्यातून लाकडी रवीने सावकाश घुसळून तयार केलेले शुद्ध देशी तूप व ताजे पांढरे लोणी.',
                    'दही से लकड़ी की मथनी द्वारा धीरे-धीरे मथकर बनाया गया शुद्ध देसी घी और सफेद मक्खन।',
                    'Ghee and white butter hand-churned slowly from cultured whole-milk curd.'
                  )}
                </p>
              </div>
              <div>
                <MapPin className="w-4 h-4 text-[#C99A2E] dark:text-[#E8C56C] mb-2.5" />
                <h3 className="font-display text-base font-semibold text-[#112F22] dark:text-[#F0EDE4]">
                  {tr(lang, 'फक्त महाराष्ट्रात सेवा', 'केवल महाराष्ट्र में सेवा', 'Maharashtra Only')}
                </h3>
                <p className="text-xs text-[#4A544E] dark:text-[#B2BDB7] mt-1.5 leading-relaxed">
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

          <div className="lg:col-span-6">
            <div className="brass-corner mx-1 sm:mx-2">
              <div className="rounded-sm overflow-hidden bg-[#EFE9DC] dark:bg-[#121E18] border border-[#D9CFAF] dark:border-[#263C31]">
                <img
                  src={ASSETS.ourGoshala}
                  alt={tr(lang, 'माऊली गोवर्धन गोशाळेचे आवार आणि हिरवा चारा खाणाऱ्या गीर गाई', 'माऊली गोवर्धन गोशाला का आंगन और हरा चारा खाती गिर गायें', 'Mauli Govardhan Goshala village courtyard with Gir cows eating fresh green fodder')}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="w-full aspect-[4/3] object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 6: Editorial Pull-Quote Testimonials */}
      <section className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <div className="brass-rule max-w-[140px] mx-auto mb-3" aria-hidden="true" />
          <p className="text-[11px] font-mono tracking-wider uppercase text-[#9E7828] dark:text-[#E8C56C]">
            {tr(lang, '०५ · परिवार विश्वास', '05 · परिवार विश्वास', '05 · Family Voices')}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#112F22] dark:text-[#F0EDE4]">
            {tr(lang, 'ग्राहकांचे अनुभव', 'ग्राहकों के अनुभव', 'Trusted by Families Across Maharashtra')}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {(Array.isArray(settings.testimonials) && settings.testimonials.filter((x) => x.name || x.quote).length > 0
            ? settings.testimonials.filter((x) => x.name || x.quote)
            : [
                {
                  id: 'default-1',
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
                  id: 'default-2',
                  quote: tr(
                    lang,
                    'शुद्ध देशी तुपाला अगदी गावाकडचा अस्सल सुगंध आहे. एकदा खरेदी आणि सबस्क्रिप्शनचे दर स्पष्ट असल्याने महिन्याचे बजेट सोपे जाते.',
                    'शुद्ध देसी घी में बिल्कुल गांव जैसी शुद्ध खुशबू है। एकमुश्त और सब्सक्रिप्शन दरें स्पष्ट होने से मासिक बजट आसान रहता है।',
                    'The Shuddh Deshi cow ghee has the exact aroma we remember from our village. Having clear Subscription vs One Time pricing makes monthly budgeting easy.'
                  ),
                  name: tr(lang, 'राजेश कुलकर्णी', 'राजेश कुलकर्णी', 'Rajesh Kulkarni'),
                  meta: tr(lang, 'वांद्रे, मुंबई (400050) · नियमित ग्राहक', 'बांद्रा, मुंबई (400050) · नियमित ग्राहक', 'Bandra, Mumbai (400050) · Regular Customer')
                },
                {
                  id: 'default-3',
                  quote: tr(
                    lang,
                    'प्रत्यक्ष रोख घेतल्याशिवाय COD पेमेंट पूर्ण होत नाही आणि प्रत्येक पावतीवर बाटलीची अनामत रक्कम वेगळी दिसते, हे आम्हाला खूप आवडले.',
                    'नकद प्राप्त हुए बिना COD भुगतान पूर्ण नहीं माना जाता और हर रसीद में बोतल जमा राशि अलग दिखती है — यह बहुत पारदर्शी है।',
                    'We appreciate that COD stays marked due until cash is actually collected and every order invoice separates refundable bottle deposit cleanly.'
                  ),
                  name: tr(lang, 'स्नेहल जोशी', 'स्नेहल जोशी', 'Snehal Joshi'),
                  meta: tr(lang, 'नाशिक (422001) · एक दिवसाआड ग्राहक', 'नाशिक (422001) · एक दिन छोड़कर ग्राहक', 'Nashik (422001) · Alternate-Day Subscriber')
                }
              ]
          ).map((item, idx) => (
            <figure
              key={item.id || `${item.name}-${idx}`}
              className="bg-[#FFFDF8] dark:bg-[#121E18] border border-[#E2D9C2] dark:border-[#24382E] border-t-2 border-t-[#C99A2E]/75 rounded-sm p-6 sm:p-7 flex flex-col justify-between"
            >
              <div>
                <span aria-hidden="true" className="font-display text-4xl leading-none text-[#C99A2E]/70 block mb-2">“</span>
                <blockquote className="text-sm text-[#3F4A44] dark:text-[#BCC8C1] leading-relaxed mb-6">
                  {item.quote}
                </blockquote>
              </div>
              <figcaption className="pt-4 border-t border-[#EAE2CE] dark:border-[#1E2F26]">
                <p className="font-display text-base font-semibold text-[#112F22] dark:text-[#F0EDE4]">{item.name}</p>
                {item.meta && <p className="text-xs text-[#6A746E] dark:text-[#8A9991] mt-0.5">{item.meta}</p>}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
};
