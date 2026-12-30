import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MessageCircle, Minus, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import {
  BusinessSettings,
  CartItem,
  CustomerDirectoryEntry,
  CustomerType,
  CustomerWallet,
  LangCode,
  OrderRecord,
  PackagingCode,
  PackagingType,
  PaymentMethod
} from '../lib/types';
import { DOMBIVLI_VILLAGES } from '../lib/defaults';
import { formatINR, getLocalizedName, tr, TRANSLATIONS } from '../lib/i18n';
import { getOrCreateGuestId, loadLocalRandomCustomers, saveLocalRandomCustomer } from '../lib/guestSession';
import { buildOrderBillMessage, buildWhatsAppShareUrl, buildWhatsAppUrl } from '../lib/whatsapp';
import { VoiceField } from './VoiceInputButton';

interface Props {
  open: boolean;
  onClose: () => void;
  lang: LangCode;
  cart: CartItem[];
  packagingTypes: PackagingType[];
  settings: BusinessSettings;
  customerDirectory: CustomerDirectoryEntry[];
  wallet: CustomerWallet | null;
  user: { uid: string; email: string | null; displayName: string | null } | null;
  onSignIn: () => Promise<void>;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onPlaceOrder: (order: OrderRecord) => Promise<void>;
}

interface CalcResult {
  productSubtotal: number;
  packagingCharges: number;
  bottleDeposits: number;
  deliveryCharges: number;
  taxes: number;
  discount: number;
  walletCreditApplied: number;
  finalPayable: number;
  bottleCountIssued: number;
  appliedCoupon: string | null;
  productRevenueOnly: number;
  refundableDepositLiability: number;
  normalizedItems: OrderRecord['items'];
}

export const CartDrawer: React.FC<Props> = ({
  open,
  onClose,
  lang,
  cart,
  packagingTypes,
  settings,
  customerDirectory,
  wallet,
  user,
  onSignIn,
  onUpdateQty,
  onRemoveItem,
  onPlaceOrder
}) => {
  const t = TRANSLATIONS[lang];
  const pkgMap = useMemo(
    () => Object.fromEntries(packagingTypes.map((p) => [p.id, p])) as Record<PackagingCode, PackagingType>,
    [packagingTypes]
  );

  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [useWallet, setUseWallet] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('__NEW_RANDOM__');
  const [customerType, setCustomerType] = useState<CustomerType>('RANDOM');
  const [localRandomVersion, setLocalRandomVersion] = useState(0);
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [selectedVillageId, setSelectedVillageId] = useState('dombivli-east');
  const [address, setAddress] = useState('');
  const [pincode, setPincode] = useState('421201');
  const [instructions, setInstructions] = useState('');
  const [calc, setCalc] = useState<CalcResult | null>(null);
  const [calcLoading, setCalcLoading] = useState(false);
  const [razorpayConfigured, setRazorpayConfigured] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success' | 'info'; text: string } | null>(null);
  const [lastPlacedOrder, setLastPlacedOrder] = useState<OrderRecord | null>(null);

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
      setCustomerType('RANDOM');
      setCustomerName('');
      return;
    }
    const foundSub = subscriberOptions.find((c) => c.id === val);
    if (foundSub) {
      setCustomerType('REGULAR');
      setCustomerName(foundSub.name);
      setPaymentMethod('COD');
      if (foundSub.pincode) setPincode(foundSub.pincode);
      const matchVillage = DOMBIVLI_VILLAGES.find(
        (v) => v.nameMr === foundSub.village || v.nameHi === foundSub.village || v.nameEn === foundSub.village || v.pincode === foundSub.pincode
      );
      if (matchVillage) setSelectedVillageId(matchVillage.id);
      return;
    }
    const foundRand = randomOptions.find((c) => c.id === val);
    if (foundRand) {
      setCustomerType('RANDOM');
      setCustomerName(foundRand.name);
      const localMatch = localRandoms.find((l) => l.id === val || l.name.toLowerCase() === foundRand.name.toLowerCase());
      if (localMatch?.phone && !customerPhone) setCustomerPhone(localMatch.phone);
      if (foundRand.pincode) setPincode(foundRand.pincode);
      const matchVillage = DOMBIVLI_VILLAGES.find(
        (v) => v.nameMr === foundRand.village || v.nameHi === foundRand.village || v.nameEn === foundRand.village || v.pincode === foundRand.pincode
      );
      if (matchVillage) setSelectedVillageId(matchVillage.id);
    }
  };

  const didAutoFillNameRef = useRef(Boolean(user?.displayName));
  useEffect(() => {
    if (user?.displayName && !didAutoFillNameRef.current) {
      didAutoFillNameRef.current = true;
      setCustomerName((cur) => cur || user.displayName || '');
    }
  }, [user?.displayName]);

  useEffect(() => {
    if (!open) return;
    fetch('/api/payments/config')
      .then(async (r) => {
        const ct = r.headers.get('content-type') || '';
        if (!r.ok || !ct.includes('application/json')) return null;
        return r.json();
      })
      .then((d) => setRazorpayConfigured(Boolean(d?.razorpayConfigured)))
      .catch(() => setRazorpayConfigured(false));
  }, [open]);

  // Authoritative server-side price calculation on cart/coupon/wallet change
  useEffect(() => {
    if (!open || cart.length === 0) {
      setCalc(null);
      return;
    }
    let cancelled = false;
    setCalcLoading(true);

    const payload = {
      items: cart.map((item) => {
        const unitPrice = item.purchaseType === 'SUBSCRIPTION'
          ? (Number(item.product.subscriptionPrice) || 0)
          : (Number(item.product.oneTimePrice) || 0);
        const pkgInfo = pkgMap[item.packagingType];
        return {
          productId: String(item.product.id || '').slice(0, 128),
          productName: String(item.product.nameEn || item.product.nameMr || 'Product').slice(0, 120),
          purchaseType: item.purchaseType,
          unitPrice,
          quantity: Math.max(1, Math.min(100, Math.floor(Number(item.quantity) || 1))),
          packagingType: item.packagingType,
          packagingChargePerUnit: Number(pkgInfo?.packagingCharge) || 0,
          depositPerUnit: item.packagingType === 'GLASS_BOTTLE' ? (Number(pkgInfo?.depositAmount ?? settings.defaultBottleDeposit) || 0) : 0,
          taxRatePercent: Number(item.product.taxRatePercent) || 0
        };
      }),
      couponCode: appliedCouponCode,
      walletCreditRequested: useWallet ? (wallet?.balance ?? 0) : 0,
      deliveryFee: settings.deliveryFee,
      freeDeliveryAbove: settings.freeDeliveryAbove
    };

    const computeClientFallback = (): CalcResult => {
      const couponRules: Record<string, { type: 'PERCENT' | 'FLAT'; value: number; minSubtotal: number }> = {
        GOSHALA5: { type: 'PERCENT', value: 5, minSubtotal: 300 },
        MAHARASHTRA50: { type: 'FLAT', value: 50, minSubtotal: 500 },
        A2FRESH10: { type: 'PERCENT', value: 10, minSubtotal: 800 }
      };
      let productSubtotal = 0;
      let packagingCharges = 0;
      let bottleDeposits = 0;
      let taxes = 0;
      let bottleCountIssued = 0;

      const normalizedItems: OrderRecord['items'] = payload.items.map((item) => {
        const qty = Math.max(1, Math.min(100, Math.floor(Number(item.quantity) || 1)));
        const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
        const packCharge = Math.max(0, Number(item.packagingChargePerUnit) || 0);
        const isGlass = item.packagingType === 'GLASS_BOTTLE';
        const depPerUnit = isGlass ? Math.max(0, Number(item.depositPerUnit) || 0) : 0;
        const taxRate = Math.max(0, Math.min(28, Number(item.taxRatePercent) || 0));
        const lineSubtotal = unitPrice * qty;
        const linePack = packCharge * qty;
        const lineDeposit = depPerUnit * qty;
        const lineTax = Number((((lineSubtotal + linePack) * taxRate) / 100).toFixed(2));
        productSubtotal += lineSubtotal;
        packagingCharges += linePack;
        bottleDeposits += lineDeposit;
        taxes += lineTax;
        if (isGlass) bottleCountIssued += qty;
        return {
          productId: String(item.productId || '').slice(0, 128),
          productName: String(item.productName || '').slice(0, 120),
          purchaseType: item.purchaseType === 'SUBSCRIPTION' ? 'SUBSCRIPTION' : 'ONE_TIME',
          quantity: qty,
          unitPrice,
          packagingType: item.packagingType,
          packagingCharge: linePack,
          bottleDeposit: lineDeposit,
          taxAmount: lineTax,
          lineTotal: lineSubtotal + linePack + lineDeposit + lineTax
        };
      });

      const freeAbove = Math.max(0, Number(payload.freeDeliveryAbove ?? 500));
      const configuredFee = Math.max(0, Number(payload.deliveryFee ?? 30));
      const deliveryCharges = productSubtotal >= freeAbove || productSubtotal === 0 ? 0 : configuredFee;
      let discount = 0;
      let appliedCoupon: string | null = null;
      const rawCoupon = String(payload.couponCode || '').trim().toUpperCase();
      if (rawCoupon && couponRules[rawCoupon] && productSubtotal >= couponRules[rawCoupon].minSubtotal) {
        const rule = couponRules[rawCoupon];
        discount = rule.type === 'PERCENT'
          ? Math.round((productSubtotal * rule.value) / 100)
          : Math.min(rule.value, productSubtotal);
        appliedCoupon = rawCoupon;
      }
      const grossBeforeWallet = Math.max(0, productSubtotal + packagingCharges + bottleDeposits + deliveryCharges + taxes - discount);
      const walletCreditApplied = Math.min(Math.max(0, Number(payload.walletCreditRequested) || 0), grossBeforeWallet);
      const finalPayable = Math.max(0, Number((grossBeforeWallet - walletCreditApplied).toFixed(2)));
      return {
        productSubtotal: Number(productSubtotal.toFixed(2)),
        packagingCharges: Number(packagingCharges.toFixed(2)),
        bottleDeposits: Number(bottleDeposits.toFixed(2)),
        deliveryCharges: Number(deliveryCharges.toFixed(2)),
        taxes: Number(taxes.toFixed(2)),
        discount: Number(discount.toFixed(2)),
        walletCreditApplied: Number(walletCreditApplied.toFixed(2)),
        finalPayable,
        bottleCountIssued,
        appliedCoupon,
        productRevenueOnly: Number((productSubtotal - discount).toFixed(2)),
        refundableDepositLiability: Number(bottleDeposits.toFixed(2)),
        normalizedItems
      };
    };

    fetch('/api/pricing/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(async (r) => {
        const ct = r.headers.get('content-type') || '';
        if (!r.ok || !ct.includes('application/json')) return null;
        return r.json();
      })
      .then((data) => {
        if (cancelled) return;
        if (
          data &&
          !data.error &&
          typeof data.finalPayable === 'number' &&
          Array.isArray(data.normalizedItems)
        ) {
          setCalc(data);
        } else {
          setCalc(computeClientFallback());
        }
      })
      .catch(() => {
        if (!cancelled) setCalc(computeClientFallback());
      })
      .finally(() => {
        if (!cancelled) setCalcLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, cart, appliedCouponCode, useWallet, wallet?.balance, settings, pkgMap, lang]);

  if (!open) return null;

  const codAllowedForOrder = (() => {
    if (!settings.codEnabled) {
      return { ok: false, reason: tr(lang, 'कॅश ऑन डिलिव्हरी सध्या बंद आहे.', 'कैश ऑन डिलीवरी अभी बंद है।', 'Cash on Delivery is currently disabled by Admin.') };
    }
    if (cart.some((c) => !c.product.codAllowed)) {
      return { ok: false, reason: tr(lang, 'यातील काही उत्पादनांसाठी COD उपलब्ध नाही.', 'कुछ उत्पादों के लिए COD उपलब्ध नहीं है।', 'One or more items do not allow COD.') };
    }
    const allowedPins = Array.isArray(settings.allowedPincodes) ? settings.allowedPincodes : [];
    if (pincode && allowedPins.length > 0 && !allowedPins.includes(pincode.trim())) {
      return {
        ok: false,
        reason: tr(
          lang,
          `पिनकोड ${pincode} साठी COD उपलब्ध नाही. उदाहरण: 400050, 411001, 421301.`,
          `पिनकोड ${pincode} पर COD उपलब्ध नहीं है। उदाहरण: 400050, 411001, 421301.`,
          `COD not enabled for PIN ${pincode}. Try 400050, 411001, 421301.`
        )
      };
    }
    if (calc && calc.finalPayable < settings.codMinOrder) {
      return {
        ok: false,
        reason: tr(
          lang,
          `किमान COD ऑर्डर रक्कम ${formatINR(settings.codMinOrder)} आहे.`,
          `न्यूनतम COD ऑर्डर राशि ${formatINR(settings.codMinOrder)} है।`,
          `Minimum COD order value is ${formatINR(settings.codMinOrder)}.`
        )
      };
    }
    if (calc && calc.finalPayable > settings.codMaxOrder) {
      return {
        ok: false,
        reason: tr(
          lang,
          `कमाल COD ऑर्डर रक्कम ${formatINR(settings.codMaxOrder)} आहे.`,
          `अधिकतम COD ऑर्डर राशि ${formatINR(settings.codMaxOrder)} है।`,
          `Maximum COD order value is ${formatINR(settings.codMaxOrder)}.`
        )
      };
    }
    return { ok: true, reason: '' };
  })();

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!calc || cart.length === 0) return;

    const isSubscriberBilling = customerType === 'REGULAR';
    if (!customerName.trim() || (!isSubscriberBilling && (!customerPhone.trim() || !address.trim())) || !pincode.trim()) {
      setFeedback({
        type: 'error',
        text: isSubscriberBilling
          ? tr(lang, 'कृपया सबस्क्रायबरचे नाव निवडा.', 'कृपया सब्सक्राइबर का नाम चुनें।', 'Please select a subscriber name.')
          : tr(lang, 'कृपया नाव, मोबाईल, पत्ता आणि पिनकोड भरा.', 'कृपया नाम, मोबाइल, पता और पिनकोड भरें।', 'Please fill Name, Phone, Address, and PIN Code.')
      });
      return;
    }

    if (!isSubscriberBilling && paymentMethod === 'COD' && !codAllowedForOrder.ok) {
      setFeedback({ type: 'error', text: codAllowedForOrder.reason });
      return;
    }

    setSubmitting(true);
    try {
      const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const orderNumber = `GG-${Date.now().toString().slice(-6)}`;
      const now = new Date().toISOString();

      let paymentStatus: OrderRecord['paymentStatus'] = paymentMethod === 'COD' ? 'COD_DUE' : 'PENDING';

      if (paymentMethod !== 'COD') {
        try {
          const payRes = await fetch('/api/payments/create-order', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              amountInr: calc.finalPayable,
              receipt: orderNumber,
              idempotencyKey: `idem-${orderId}`
            })
          });
          const ct = payRes.headers.get('content-type') || '';
          const payData = payRes.ok && ct.includes('application/json') ? await payRes.json() : { configured: false };
          if (!payData.configured) {
            paymentStatus = 'PENDING';
            setFeedback({
              type: 'info',
              text: tr(
                lang,
                'लाईव्ह Razorpay कीज अद्याप जोडलेल्या नाहीत. ऑर्डर पेमेंट प्रलंबित (PENDING) म्हणून नोंदवली आहे.',
                'लाइव Razorpay कुंजियाँ अभी सेट नहीं हैं। ऑर्डर भुगतान लंबित (PENDING) के रूप में दर्ज किया गया है।',
                payData.message || 'Live Razorpay keys are not configured yet. Order recorded as Payment Pending (never falsely marked Paid).'
              )
            });
          }
        } catch {
          paymentStatus = 'PENDING';
        }
      }

      const selectedVillage = DOMBIVLI_VILLAGES.find((v) => v.id === selectedVillageId);
      const villagePrefix = selectedVillage && selectedVillage.id !== 'other'
        ? `${lang === 'mr' ? selectedVillage.nameMr : lang === 'hi' ? selectedVillage.nameHi : selectedVillage.nameEn} - `
        : '';
      const resolvedVillageName = selectedVillage
        ? (lang === 'mr' ? selectedVillage.nameMr : lang === 'hi' ? selectedVillage.nameHi : selectedVillage.nameEn)
        : '';
      const linkedCustomerId = selectedCustomerId !== '__NEW_RANDOM__' && !selectedCustomerId.startsWith('local-')
        ? selectedCustomerId
        : '';
      const newOrder: OrderRecord = {
        id: orderId,
        orderNumber,
        userId: user?.uid || getOrCreateGuestId(),
        ...(linkedCustomerId ? { customerId: linkedCustomerId } : {}),
        customerType,
        billingMode: isSubscriberBilling ? 'ADD_TO_BILL' : 'IMMEDIATE',
        customerName: customerName.trim().slice(0, 120),
        customerPhone: customerPhone.trim().slice(0, 20),
        address: (address.trim() ? `${villagePrefix}${address.trim()}` : `${resolvedVillageName} (${isSubscriberBilling ? 'Subscriber' : 'Random'})`).slice(0, 400),
        pincode: pincode.trim().slice(0, 10),
        purchaseType: isSubscriberBilling
          ? 'SUBSCRIPTION'
          : (cart.some((c) => c.purchaseType === 'SUBSCRIPTION') ? 'SUBSCRIPTION' : 'ONE_TIME'),
        paymentMethod: isSubscriberBilling ? 'COD' : paymentMethod,
        paymentStatus: isSubscriberBilling ? 'COD_DUE' : paymentStatus,
        deliveryStatus: 'PLACED',
        deliveryMode: settings.deliveryMode,
        deliveryInstructions: instructions.trim().slice(0, 300),
        productSubtotal: calc.productSubtotal,
        packagingCharges: calc.packagingCharges,
        bottleDeposits: calc.bottleDeposits,
        deliveryCharges: calc.deliveryCharges,
        taxes: calc.taxes,
        discount: calc.discount,
        walletCreditApplied: user ? calc.walletCreditApplied : 0,
        finalPayable: calc.finalPayable,
        bottleCountIssued: calc.bottleCountIssued,
        itemSummary: cart.map((c) => `${c.product.nameEn} x${c.quantity}`).join(', ').slice(0, 400),
        packagingSummary: [...new Set(cart.map((c) => c.packagingType))].join(', ').slice(0, 200),
        items: calc.normalizedItems,
        createdAt: now,
        updatedAt: now
      };

      await onPlaceOrder(newOrder);
      if (!isSubscriberBilling && customerName.trim()) {
        saveLocalRandomCustomer(customerName.trim(), resolvedVillageName, pincode.trim(), customerPhone.trim());
        setLocalRandomVersion((v) => v + 1);
      }
      setLastPlacedOrder(newOrder);
      setFeedback({
        type: 'success',
        text: isSubscriberBilling
          ? tr(lang, `ऑर्डर (${orderNumber}) ${customerName.trim()} यांच्या बिलिंगमध्ये जोडली गेली.`, `ऑर्डर (${orderNumber}) ${customerName.trim()} के बिल में जोड़ा गया।`, `Order ${orderNumber} added to ${customerName.trim()}'s billing.`)
          : `${t.orderPlacedSuccess} (${orderNumber})`
      });
      setInstructions('');
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Order failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end md:items-stretch justify-center md:justify-end bg-black/55 backdrop-blur-[2px]">
      <div className="bg-white dark:bg-[#14211B] w-full md:max-w-md h-[92vh] md:h-full rounded-t-3xl md:rounded-none flex flex-col shadow-2xl border-t md:border-t-0 md:border-l border-[#E2DED5] dark:border-[#24382E] overflow-hidden">
        {/* Mobile sheet drag handle */}
        <div className="md:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <div className="w-10 h-1 rounded-full bg-[#D8D3C8] dark:bg-[#2F473B]" />
        </div>
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 sm:py-4 border-b border-[#E2DED5] dark:border-[#24382E]">
          <h2 className="font-display text-lg sm:text-xl font-semibold text-[#161B18] dark:text-[#F0EDE4]">{t.checkoutTitle}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#4A544E] dark:text-[#B2BDB7] hover:text-[#161B18] dark:hover:text-[#F0EDE4] rounded-full hover:bg-[#F3F1EC] dark:hover:bg-[#1B2D24] cursor-pointer"
            aria-label={tr(lang, 'बॅग बंद करा', 'बैग बंद करें', 'Close bag')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {cart.length === 0 ? (
            <div className="py-12 text-center space-y-4">
              {lastPlacedOrder && (() => {
                const msg = buildOrderBillMessage(lastPlacedOrder, settings, lang);
                const waUrl = buildWhatsAppUrl(lastPlacedOrder.customerPhone, msg) || buildWhatsAppShareUrl(msg);
                return (
                  <div className="text-left bg-[#ECFDF5] dark:bg-[#112A1F] border border-[#A7F3D0] dark:border-[#1E563B] rounded-xl p-4 space-y-3">
                    <p className="text-xs font-semibold text-[#166534] dark:text-[#8FD8B0]">
                      {tr(lang, `ऑर्डर ${lastPlacedOrder.orderNumber} यशस्वीरित्या नोंदवली!`, `ऑर्डर ${lastPlacedOrder.orderNumber} सफलतापूर्वक दर्ज!`, `Order ${lastPlacedOrder.orderNumber} placed successfully!`)}
                    </p>
                    <p className="text-xs text-[#166534]/90 dark:text-[#B2BDB7]">
                      {tr(lang, `एकूण: ${formatINR(lastPlacedOrder.finalPayable)}`, `कुल: ${formatINR(lastPlacedOrder.finalPayable)}`, `Total: ${formatINR(lastPlacedOrder.finalPayable)}`)}
                      {lastPlacedOrder.billingMode === 'ADD_TO_BILL' ? ` · ${tr(lang, 'मासिक बिलिंगमध्ये जमा', 'मासिक बिल में जोड़ा गया', 'Added to monthly bill')}` : ''}
                    </p>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 px-4 py-2.5 bg-[#15803D] text-white text-xs font-semibold rounded-xl hover:bg-[#166534] transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      {tr(lang, 'बिल थेट WhatsApp वर पाठवा', 'बिल सीधे WhatsApp पर भेजें', 'Send Bill on WhatsApp')}
                    </a>
                  </div>
                );
              })()}
              <p className="text-sm text-[#6A746E] dark:text-[#8A9991]">{t.emptyCart}</p>
              <button
                type="button"
                onClick={() => {
                  setLastPlacedOrder(null);
                  onClose();
                }}
                className="px-5 py-2.5 bg-[#1D352B] dark:bg-[#23543D] text-white text-sm font-medium rounded-xl cursor-pointer"
              >
                {t.shopNow}
              </button>
            </div>
          ) : (
            <form id="checkout-form" onSubmit={handleCheckout} className="space-y-6">
              {/* Line Items */}
              <div className="space-y-4">
                {cart.map((item) => {
                  const unitPrice = item.purchaseType === 'SUBSCRIPTION'
                    ? item.product.subscriptionPrice
                    : item.product.oneTimePrice;
                  const pkgInfo = pkgMap[item.packagingType];
                  const dep = item.packagingType === 'GLASS_BOTTLE' ? (pkgInfo?.depositAmount ?? settings.defaultBottleDeposit) : 0;

                  return (
                    <div key={item.key} className="flex items-start justify-between gap-3 pb-4 border-b border-[#EFECE6] dark:border-[#1E2F26]">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#161B18] dark:text-[#F0EDE4] truncate">
                          {getLocalizedName(item.product, lang)}
                        </p>
                        <p className="text-xs text-[#6A746E] dark:text-[#8A9991] mt-0.5">
                          {item.purchaseType === 'SUBSCRIPTION' ? t.subscription : t.oneTime} · {pkgInfo ? getLocalizedName(pkgInfo, lang) : item.packagingType}
                        </p>
                        <p className="text-xs font-mono tabular-nums text-[#4A544E] dark:text-[#B2BDB7] mt-1">
                          {formatINR(unitPrice)} × {item.quantity}
                          {dep > 0 ? ` · +${formatINR(dep * item.quantity)} ${t.depositLabel}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, -1)}
                          className="w-8 h-8 flex items-center justify-center rounded-lg border border-[#D8D3C8] dark:border-[#24382E] text-[#161B18] dark:text-[#F0EDE4] hover:bg-[#F3F1EC] dark:hover:bg-[#1B2D24] cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-mono tabular-nums text-[#161B18] dark:text-[#F0EDE4]">{item.quantity}</span>
                        <button
                          type="button"
                          disabled={item.quantity >= 100}
                          onClick={() => onUpdateQty(item.key, 1)}
                          className="w-8 h-8 flex items-center justify-center rounded-lg border border-[#D8D3C8] dark:border-[#24382E] text-[#161B18] dark:text-[#F0EDE4] hover:bg-[#F3F1EC] dark:hover:bg-[#1B2D24] disabled:opacity-40 cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.key)}
                          className="ml-1 p-1.5 text-[#991B1B] dark:text-[#FCA5A5] hover:bg-[#FEF2F2] dark:hover:bg-[#2F1616] rounded-lg cursor-pointer"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Coupon with Voice Typing */}
              <div className="flex gap-2">
                <VoiceField lang={lang} value={couponInput} onChangeText={setCouponInput} mode="replace" className="flex-1">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder={t.couponPlaceholder}
                    className="w-full pl-3 pr-9 py-2.5 text-xs bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] placeholder:text-[#8A9991] border border-[#D8D3C8] dark:border-[#24382E] rounded-lg focus:outline-none focus:border-[#1D352B] dark:focus:border-[#8FD8B0]"
                  />
                </VoiceField>
                <button
                  type="button"
                  onClick={() => setAppliedCouponCode(couponInput.trim().toUpperCase())}
                  className="px-4 py-2.5 text-xs font-medium bg-[#EFECE6] dark:bg-[#1B2D24] text-[#161B18] dark:text-[#F0EDE4] rounded-lg hover:bg-[#E2DED5] dark:hover:bg-[#24382E] cursor-pointer whitespace-nowrap"
                >
                  {t.apply}
                </button>
              </div>

              {/* Wallet Credit Toggle */}
              {wallet && wallet.balance > 0 && (
                <label className="flex items-center justify-between p-3 bg-[#F3F6F4] dark:bg-[#112A1F] border border-[#D4DFD9] dark:border-[#1E563B] rounded-lg text-xs cursor-pointer text-[#161B18] dark:text-[#F0EDE4]">
                  <span>
                    {t.walletCredit} ({formatINR(wallet.balance)} {tr(lang, 'उपलब्ध', 'उपलब्ध', 'available')})
                  </span>
                  <input
                    type="checkbox"
                    checked={useWallet}
                    onChange={(e) => setUseWallet(e.target.checked)}
                    className="accent-[#1D352B] dark:accent-[#8FD8B0] w-4 h-4"
                  />
                </label>
              )}

              {/* Server-Verified Breakdown */}
              <div className="bg-[#F8F8F6] dark:bg-[#0F1A14] border border-[#E2DED5] dark:border-[#24382E] rounded-xl p-4 space-y-2 text-xs text-[#161B18] dark:text-[#F0EDE4]">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#1D352B] dark:text-[#8FD8B0] mb-2">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>
                    {calcLoading
                      ? tr(lang, 'सर्व्हरवरून किंमत पडताळली जात आहे…', 'सर्वर से कीमत सत्यापित की जा रही है…', 'Validating price on server…')
                      : tr(lang, 'सर्व्हर-पडताळलेले बिल तपशील', 'सर्वर-सत्यापित बिल विवरण', 'Server-verified price breakdown')}
                  </span>
                </div>
                {calc && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-[#4A544E] dark:text-[#B2BDB7]">{t.productPrice}</span>
                      <span className="font-mono tabular-nums">{formatINR(calc.productSubtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#4A544E] dark:text-[#B2BDB7]">{t.packagingCharges}</span>
                      <span className="font-mono tabular-nums">{formatINR(calc.packagingCharges)}</span>
                    </div>
                    <div className="flex justify-between text-[#92400E] dark:text-[#E8C56C]">
                      <span>{t.bottleDeposit}</span>
                      <span className="font-mono tabular-nums">{formatINR(calc.bottleDeposits)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#4A544E] dark:text-[#B2BDB7]">{t.deliveryCharges}</span>
                      <span className="font-mono tabular-nums">{calc.deliveryCharges === 0 ? t.free : formatINR(calc.deliveryCharges)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#4A544E] dark:text-[#B2BDB7]">{t.taxes}</span>
                      <span className="font-mono tabular-nums">{formatINR(calc.taxes)}</span>
                    </div>
                    {calc.discount > 0 && (
                      <div className="flex justify-between text-[#166534] dark:text-[#8FD8B0]">
                        <span>{t.discount} ({calc.appliedCoupon})</span>
                        <span className="font-mono tabular-nums">-{formatINR(calc.discount)}</span>
                      </div>
                    )}
                    {calc.walletCreditApplied > 0 && (
                      <div className="flex justify-between text-[#166534] dark:text-[#8FD8B0]">
                        <span>{t.walletCredit}</span>
                        <span className="font-mono tabular-nums">-{formatINR(calc.walletCreditApplied)}</span>
                      </div>
                    )}
                    <div className="pt-2.5 mt-2 border-t border-[#D8D3C8] dark:border-[#24382E] flex justify-between items-baseline text-sm font-semibold text-[#161B18] dark:text-[#F0EDE4]">
                      <span>{t.finalPayable}</span>
                      <span className="font-mono tabular-nums text-base text-[#1D352B] dark:text-[#8FD8B0]">{formatINR(calc.finalPayable)}</span>
                    </div>
                    <p className="text-[11px] text-[#6A746E] dark:text-[#8A9991] pt-1">
                      {t.depositNote}
                    </p>
                  </>
                )}
              </div>

              {/* Subscriber / Random Customer Dropdown + Auto Toggle */}
              <div className="p-3.5 rounded-xl bg-[#FBF8F0] dark:bg-[#0F1A14] border border-[#E0D6BC] dark:border-[#24382E] space-y-2.5 text-xs">
                <label className="block">
                  <span className="block font-medium text-[#4A544E] dark:text-[#B2BDB7] mb-1">
                    {tr(lang, 'ग्राहकाचे नाव निवडा (सबस्क्रायबर / रँडम)', 'ग्राहक का नाम चुनें (सब्सक्राइबर / रैंडम)', 'Select Customer (Subscriber / Random)')}
                  </span>
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => handleSelectCustomerOption(e.target.value)}
                    className="w-full px-3 py-2.5 border border-[#D4CBB4] dark:border-[#24382E] rounded-lg bg-white dark:bg-[#14211B] text-[#161B18] dark:text-[#F0EDE4] text-xs"
                  >
                    <option value="__NEW_RANDOM__">
                      {tr(lang, '+ नवीन रँडम ग्राहक (नाव खाली लिहा)', '+ नया रैंडम ग्राहक (नाम नीचे लिखें)', '+ New Random Customer')}
                    </option>
                    {subscriberOptions.length > 0 && (
                      <optgroup label={tr(lang, 'सबस्क्रायबर (नियमित)', 'सब्सक्राइबर (नियमित)', 'Subscribers (Regular)')}>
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

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerType('REGULAR');
                      setPaymentMethod('COD');
                    }}
                    className={`py-2.5 px-3 rounded-lg font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      customerType === 'REGULAR'
                        ? 'bg-[#163828] dark:bg-[#23543D] text-white border-[#163828] dark:border-[#23543D]'
                        : 'bg-white dark:bg-[#14211B] text-[#4A544E] dark:text-[#B2BDB7] border-[#D4CBB4] dark:border-[#24382E]'
                    }`}
                  >
                    {tr(lang, 'सबस्क्रायबर', 'सब्सक्राइबर', 'Subscriber')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomerType('RANDOM')}
                    className={`py-2.5 px-3 rounded-lg font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      customerType === 'RANDOM'
                        ? 'bg-[#92400E] text-white border-[#92400E]'
                        : 'bg-white dark:bg-[#14211B] text-[#4A544E] dark:text-[#B2BDB7] border-[#D4CBB4] dark:border-[#24382E]'
                    }`}
                  >
                    {tr(lang, 'रँडम ग्राहक', 'रैंडम ग्राहक', 'Random')}
                  </button>
                </div>

                {customerType === 'REGULAR' && (
                  <p className="text-[11px] text-[#166534] dark:text-[#8FD8B0] bg-[#ECFDF5] dark:bg-[#112A1F] border border-[#A7F3D0] dark:border-[#1E563B] rounded-md px-2.5 py-2 font-medium">
                    {tr(
                      lang,
                      'सबस्क्रायबर निवडले आहे — बिल थेट त्यांच्या मासिक बिलिंगमध्ये जोडले जाईल.',
                      'सब्सक्राइबर चुना गया — बिल सीधे उनके मासिक बिलिंग में जोड़ा जाएगा।',
                      'Subscriber selected — order will be added to their monthly billing.'
                    )}
                  </p>
                )}
              </div>

              {/* Delivery Details (with Voice Typing on text inputs) */}
              <div className="space-y-3">
                <VoiceField lang={lang} value={customerName} onChangeText={setCustomerName} mode="replace">
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={t.fullName}
                    className="w-full pl-3 pr-9 py-2.5 text-xs bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] placeholder:text-[#8A9991] border border-[#D8D3C8] dark:border-[#24382E] rounded-lg focus:outline-none focus:border-[#1D352B] dark:focus:border-[#8FD8B0]"
                  />
                </VoiceField>
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={selectedVillageId}
                    onChange={(e) => {
                      const vid = e.target.value;
                      setSelectedVillageId(vid);
                      const found = DOMBIVLI_VILLAGES.find((v) => v.id === vid);
                      if (found?.pincode) setPincode(found.pincode);
                    }}
                    aria-label={tr(lang, 'डोंबिवली परिसरातील गाव निवडा', 'डोंबिवली क्षेत्र का गांव चुनें', 'Select Dombivli nearby village')}
                    className="w-full px-2.5 py-2.5 text-xs border border-[#D8D3C8] dark:border-[#24382E] rounded-lg bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] focus:outline-none focus:border-[#1D352B] dark:focus:border-[#8FD8B0]"
                  >
                    {DOMBIVLI_VILLAGES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {lang === 'mr' ? v.nameMr : lang === 'hi' ? v.nameHi : v.nameEn}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder={t.pincode}
                    className="w-full px-3 py-2.5 text-xs bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] placeholder:text-[#8A9991] border border-[#D8D3C8] dark:border-[#24382E] rounded-lg font-mono focus:outline-none focus:border-[#1D352B] dark:focus:border-[#8FD8B0]"
                  />
                </div>
                <VoiceField lang={lang} value={customerPhone} onChangeText={(v) => setCustomerPhone(v.replace(/[^0-9+\-\s]/g, ''))} mode="replace">
                  <input
                    type="tel"
                    required={customerType === 'RANDOM'}
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder={customerType === 'REGULAR'
                      ? tr(lang, 'WhatsApp मोबाईल नंबर (ऐच्छिक)', 'WhatsApp मोबाइल नंबर (वैकल्पिक)', 'WhatsApp Mobile (optional)')
                      : tr(lang, 'WhatsApp मोबाईल नंबर * (बिल पाठवण्यासाठी)', 'WhatsApp मोबाइल नंबर * (बिल भेजने हेतु)', 'WhatsApp Mobile * (for bill)')}
                    className="w-full pl-3 pr-9 py-2.5 text-xs bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] placeholder:text-[#8A9991] border border-[#D8D3C8] dark:border-[#24382E] rounded-lg font-mono focus:outline-none focus:border-[#1D352B] dark:focus:border-[#8FD8B0]"
                  />
                </VoiceField>
                <VoiceField lang={lang} value={address} onChangeText={setAddress} align="top">
                  <textarea
                    required={customerType === 'RANDOM'}
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={customerType === 'REGULAR'
                      ? tr(lang, 'पत्ता (ऐच्छिक — जतन केलेला पत्ता वापरला जाईल)', 'पता (वैकल्पिक)', 'Address (optional — saved address used)')
                      : t.address}
                    className="w-full pl-3 pr-9 py-2.5 text-xs bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] placeholder:text-[#8A9991] border border-[#D8D3C8] dark:border-[#24382E] rounded-lg focus:outline-none focus:border-[#1D352B] dark:focus:border-[#8FD8B0]"
                  />
                </VoiceField>
                <VoiceField lang={lang} value={instructions} onChangeText={setInstructions}>
                  <input
                    type="text"
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder={t.instructions}
                    className="w-full pl-3 pr-9 py-2.5 text-xs bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] placeholder:text-[#8A9991] border border-[#D8D3C8] dark:border-[#24382E] rounded-lg focus:outline-none focus:border-[#1D352B] dark:focus:border-[#8FD8B0]"
                  />
                </VoiceField>
              </div>

              {/* Dual Payment Selector */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#161B18] dark:text-[#F0EDE4]">{t.paymentMethod}</p>
                {customerType === 'REGULAR' ? (
                  <div className="p-3 border border-[#163828] dark:border-[#2C6B4D] bg-[#163828]/5 dark:bg-[#112A1F] rounded-xl text-xs">
                    <div className="font-semibold text-[#163828] dark:text-[#8FD8B0]">
                      {tr(lang, 'मासिक बिलिंगमध्ये जमा', 'मासिक बिलिंग में जोड़ें', 'Add to Monthly Billing')}
                    </div>
                    <div className="text-[11px] text-[#4A544E] dark:text-[#B2BDB7] mt-0.5">
                      {tr(lang, 'या ऑर्डरची रक्कम सबस्क्रायबरच्या खात्यात जोडली जाईल व बिल WhatsApp वर पाठवता येईल.', 'इस ऑर्डर की राशि सब्सक्राइबर के खाते में जुड़ेगी।', 'Order total is added to the subscriber ledger and can be shared via WhatsApp.')}
                    </div>
                  </div>
                ) : (
                  <>
                    <label className={`flex items-start gap-2.5 p-3 border rounded-xl cursor-pointer text-xs ${paymentMethod === 'COD' ? 'border-[#1D352B] dark:border-[#8FD8B0] bg-[#1D352B]/5 dark:bg-[#112A1F]' : 'border-[#E2DED5] dark:border-[#24382E]'}`}>
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === 'COD'}
                        onChange={() => setPaymentMethod('COD')}
                        className="mt-0.5 accent-[#1D352B] dark:accent-[#8FD8B0]"
                      />
                      <div>
                        <div className="font-medium text-[#161B18] dark:text-[#F0EDE4]">{t.cod}</div>
                        <div className="text-[11px] text-[#6A746E] dark:text-[#8A9991] mt-0.5">{t.codRuleNote}</div>
                        {!codAllowedForOrder.ok && (
                          <div className="text-[11px] text-[#991B1B] dark:text-[#FCA5A5] mt-1">{codAllowedForOrder.reason}</div>
                        )}
                      </div>
                    </label>

                    <label className={`flex items-start gap-2.5 p-3 border rounded-xl cursor-pointer text-xs ${paymentMethod === 'ONLINE_UPI' ? 'border-[#1D352B] dark:border-[#8FD8B0] bg-[#1D352B]/5 dark:bg-[#112A1F]' : 'border-[#E2DED5] dark:border-[#24382E]'}`}>
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === 'ONLINE_UPI'}
                        onChange={() => setPaymentMethod('ONLINE_UPI')}
                        className="mt-0.5 accent-[#1D352B] dark:accent-[#8FD8B0]"
                      />
                      <div>
                        <div className="font-medium text-[#161B18] dark:text-[#F0EDE4]">{t.onlineUpi}</div>
                        <div className="text-[11px] text-[#6A746E] dark:text-[#8A9991] mt-0.5">
                          {razorpayConfigured
                            ? tr(lang, 'लाईव्ह Razorpay / UPI पेमेंट पडताळणी सुरू आहे.', 'लाइव Razorpay / UPI भुगतान सत्यापन सक्रिय है।', 'Live Razorpay/UPI signature verification enabled.')
                            : tr(lang, 'गेटवे कीज अद्याप जोडलेल्या नाहीत — पेमेंट पडताळणी होईपर्यंत ऑर्डर प्रलंबित राहील.', 'गेटवे कुंजियाँ अभी सेट नहीं हैं — सत्यापन होने तक ऑर्डर लंबित रहेगा।', 'Gateway keys not configured yet — orders stay PENDING until payment is verified.')}
                        </div>
                      </div>
                    </label>
                  </>
                )}
              </div>

              {feedback && (
                <div
                  className={`p-3 rounded-xl text-xs border ${
                    feedback.type === 'error'
                      ? 'bg-[#FEF2F2] dark:bg-[#2F1616] text-[#991B1B] dark:text-[#FCA5A5] border-[#FECACA] dark:border-[#5C2323]'
                      : feedback.type === 'success'
                      ? 'bg-[#ECFDF5] dark:bg-[#112A1F] text-[#166534] dark:text-[#8FD8B0] border-[#A7F3D0] dark:border-[#1E563B]'
                      : 'bg-[#FFFBEB] dark:bg-[#2A2210] text-[#92400E] dark:text-[#E8C56C] border-[#FDE68A] dark:border-[#5A471E]'
                  }`}
                >
                  {feedback.text}
                </div>
              )}
            </form>
          )}
        </div>

        {/* Footer CTA */}
        {cart.length > 0 && (
          <div className="px-5 sm:px-6 py-4 pb-safe border-t border-[#E2DED5] dark:border-[#24382E] bg-white dark:bg-[#14211B]">
            <button
              type="submit"
              form="checkout-form"
              disabled={submitting || calcLoading}
              className="w-full py-3.5 bg-[#1D352B] dark:bg-[#23543D] text-white text-sm font-semibold rounded-xl hover:bg-[#274639] dark:hover:bg-[#2B664A] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              {submitting
                ? tr(lang, 'प्रक्रिया सुरू आहे…', 'प्रक्रिया चल रही है…', 'Processing…')
                : customerType === 'REGULAR'
                ? tr(lang, `बिलिंगमध्ये जोडा${calc ? ` · ${formatINR(calc.finalPayable)}` : ''}`, `बिल में जोड़ें${calc ? ` · ${formatINR(calc.finalPayable)}` : ''}`, `Add to Bill${calc ? ` · ${formatINR(calc.finalPayable)}` : ''}`)
                : `${t.placeOrder}${calc ? ` · ${formatINR(calc.finalPayable)}` : ''}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
