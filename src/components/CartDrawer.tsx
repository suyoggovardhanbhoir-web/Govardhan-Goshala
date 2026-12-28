import React, { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import {
  BusinessSettings,
  CartItem,
  CustomerWallet,
  LangCode,
  OrderRecord,
  PackagingCode,
  PackagingType,
  PaymentMethod
} from '../lib/types';
import { DOMBIVLI_VILLAGES } from '../lib/defaults';
import { formatINR, getLocalizedName, tr, TRANSLATIONS } from '../lib/i18n';

interface Props {
  open: boolean;
  onClose: () => void;
  lang: LangCode;
  cart: CartItem[];
  packagingTypes: PackagingType[];
  settings: BusinessSettings;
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

  useEffect(() => {
    if (user?.displayName && !customerName) {
      setCustomerName(user.displayName);
    }
  }, [user?.displayName, customerName]);

  useEffect(() => {
    if (!open) return;
    fetch('/api/payments/config')
      .then((r) => r.json())
      .then((d) => setRazorpayConfigured(Boolean(d.razorpayConfigured)))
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
          ? item.product.subscriptionPrice
          : item.product.oneTimePrice;
        const pkgInfo = pkgMap[item.packagingType];
        return {
          productId: item.product.id,
          productName: item.product.nameEn,
          purchaseType: item.purchaseType,
          unitPrice,
          quantity: item.quantity,
          packagingType: item.packagingType,
          packagingChargePerUnit: pkgInfo?.packagingCharge ?? 0,
          depositPerUnit: item.packagingType === 'GLASS_BOTTLE' ? (pkgInfo?.depositAmount ?? settings.defaultBottleDeposit) : 0,
          taxRatePercent: item.product.taxRatePercent ?? 0
        };
      }),
      couponCode: appliedCouponCode,
      walletCreditRequested: useWallet ? (wallet?.balance ?? 0) : 0,
      deliveryFee: settings.deliveryFee,
      freeDeliveryAbove: settings.freeDeliveryAbove
    };

    fetch('/api/pricing/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && !data.error) setCalc(data);
      })
      .catch(() => {
        if (!cancelled) setFeedback({ type: 'error', text: tr(lang, 'सर्व्हरवरून किंमत पडताळता आली नाही.', 'सर्वर से कीमत सत्यापित नहीं हो सकी।', 'Could not verify price breakdown from server.') });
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
    if (pincode && settings.allowedPincodes.length > 0 && !settings.allowedPincodes.includes(pincode.trim())) {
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

    if (!user) {
      await onSignIn();
      return;
    }

    if (!calc || cart.length === 0) return;

    if (!customerName.trim() || !customerPhone.trim() || !address.trim() || !pincode.trim()) {
      setFeedback({ type: 'error', text: tr(lang, 'कृपया नाव, मोबाईल, पत्ता आणि पिनकोड भरा.', 'कृपया नाम, मोबाइल, पता और पिनकोड भरें।', 'Please fill Name, Phone, Address, and PIN Code.') });
      return;
    }

    if (paymentMethod === 'COD' && !codAllowedForOrder.ok) {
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
        const payRes = await fetch('/api/payments/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amountInr: calc.finalPayable,
            receipt: orderNumber,
            idempotencyKey: `idem-${orderId}`
          })
        });
        const payData = await payRes.json();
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
      }

        const selectedVillage = DOMBIVLI_VILLAGES.find((v) => v.id === selectedVillageId);
      const villagePrefix = selectedVillage && selectedVillage.id !== 'other'
        ? `${lang === 'mr' ? selectedVillage.nameMr : lang === 'hi' ? selectedVillage.nameHi : selectedVillage.nameEn} - `
        : '';
      const newOrder: OrderRecord = {
        id: orderId,
        orderNumber,
        userId: user.uid,
        customerName: customerName.trim().slice(0, 120),
        customerPhone: customerPhone.trim().slice(0, 20),
        address: `${villagePrefix}${address.trim()}`.slice(0, 400),
        pincode: pincode.trim().slice(0, 10),
        purchaseType: cart.some((c) => c.purchaseType === 'SUBSCRIPTION') ? 'SUBSCRIPTION' : 'ONE_TIME',
        paymentMethod,
        paymentStatus,
        deliveryStatus: 'PLACED',
        deliveryMode: settings.deliveryMode,
        deliveryInstructions: instructions.trim().slice(0, 300),
        productSubtotal: calc.productSubtotal,
        packagingCharges: calc.packagingCharges,
        bottleDeposits: calc.bottleDeposits,
        deliveryCharges: calc.deliveryCharges,
        taxes: calc.taxes,
        discount: calc.discount,
        walletCreditApplied: calc.walletCreditApplied,
        finalPayable: calc.finalPayable,
        bottleCountIssued: calc.bottleCountIssued,
        itemSummary: cart.map((c) => `${c.product.nameEn} x${c.quantity}`).join(', ').slice(0, 400),
        packagingSummary: [...new Set(cart.map((c) => c.packagingType))].join(', ').slice(0, 200),
        items: calc.normalizedItems,
        createdAt: now,
        updatedAt: now
      };

      await onPlaceOrder(newOrder);
      setFeedback({ type: 'success', text: `${t.orderPlacedSuccess} (${orderNumber})` });
      setInstructions('');
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Order failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45">
      <div className="bg-white w-full max-w-md h-full flex flex-col shadow-2xl border-l border-[#E2DED5]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2DED5]">
          <h2 className="font-display text-xl font-semibold text-[#161B18]">{t.checkoutTitle}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#4A544E] hover:text-[#161B18] cursor-pointer"
            aria-label={tr(lang, 'बॅग बंद करा', 'बैग बंद करें', 'Close bag')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {cart.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm text-[#6A746E] mb-4">{t.emptyCart}</p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-[#1D352B] text-white text-sm font-medium rounded-lg cursor-pointer"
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
                    <div key={item.key} className="flex items-start justify-between gap-3 pb-4 border-b border-[#EFECE6]">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#161B18] truncate">
                          {getLocalizedName(item.product, lang)}
                        </p>
                        <p className="text-xs text-[#6A746E] mt-0.5">
                          {item.purchaseType === 'SUBSCRIPTION' ? t.subscription : t.oneTime} · {pkgInfo ? getLocalizedName(pkgInfo, lang) : item.packagingType}
                        </p>
                        <p className="text-xs font-mono tabular-nums text-[#4A544E] mt-1">
                          {formatINR(unitPrice)} × {item.quantity}
                          {dep > 0 ? ` · +${formatINR(dep * item.quantity)} ${t.depositLabel}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, -1)}
                          className="w-7 h-7 flex items-center justify-center rounded border border-[#D8D3C8] hover:bg-[#F3F1EC] cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-mono tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, 1)}
                          className="w-7 h-7 flex items-center justify-center rounded border border-[#D8D3C8] hover:bg-[#F3F1EC] cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.key)}
                          className="ml-1 p-1.5 text-[#991B1B] hover:bg-[#FEF2F2] rounded cursor-pointer"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Coupon */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder={t.couponPlaceholder}
                  className="flex-1 px-3 py-2 text-xs border border-[#D8D3C8] rounded-lg focus:outline-none focus:border-[#1D352B]"
                />
                <button
                  type="button"
                  onClick={() => setAppliedCouponCode(couponInput.trim().toUpperCase())}
                  className="px-4 py-2 text-xs font-medium bg-[#EFECE6] text-[#161B18] rounded-lg hover:bg-[#E2DED5] cursor-pointer"
                >
                  {t.apply}
                </button>
              </div>

              {/* Wallet Credit Toggle */}
              {wallet && wallet.balance > 0 && (
                <label className="flex items-center justify-between p-3 bg-[#F3F6F4] border border-[#D4DFD9] rounded-lg text-xs cursor-pointer">
                  <span>
                    {t.walletCredit} ({formatINR(wallet.balance)} {tr(lang, 'उपलब्ध', 'उपलब्ध', 'available')})
                  </span>
                  <input
                    type="checkbox"
                    checked={useWallet}
                    onChange={(e) => setUseWallet(e.target.checked)}
                    className="accent-[#1D352B] w-4 h-4"
                  />
                </label>
              )}

              {/* Server-Verified Breakdown */}
              <div className="bg-[#F8F8F6] border border-[#E2DED5] rounded-lg p-4 space-y-2 text-xs">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#1D352B] mb-2">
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
                      <span className="text-[#4A544E]">{t.productPrice}</span>
                      <span className="font-mono tabular-nums">{formatINR(calc.productSubtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#4A544E]">{t.packagingCharges}</span>
                      <span className="font-mono tabular-nums">{formatINR(calc.packagingCharges)}</span>
                    </div>
                    <div className="flex justify-between text-[#92400E]">
                      <span>{t.bottleDeposit}</span>
                      <span className="font-mono tabular-nums">{formatINR(calc.bottleDeposits)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#4A544E]">{t.deliveryCharges}</span>
                      <span className="font-mono tabular-nums">{calc.deliveryCharges === 0 ? t.free : formatINR(calc.deliveryCharges)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#4A544E]">{t.taxes}</span>
                      <span className="font-mono tabular-nums">{formatINR(calc.taxes)}</span>
                    </div>
                    {calc.discount > 0 && (
                      <div className="flex justify-between text-[#166534]">
                        <span>{t.discount} ({calc.appliedCoupon})</span>
                        <span className="font-mono tabular-nums">-{formatINR(calc.discount)}</span>
                      </div>
                    )}
                    {calc.walletCreditApplied > 0 && (
                      <div className="flex justify-between text-[#166534]">
                        <span>{t.walletCredit}</span>
                        <span className="font-mono tabular-nums">-{formatINR(calc.walletCreditApplied)}</span>
                      </div>
                    )}
                    <div className="pt-2.5 mt-2 border-t border-[#D8D3C8] flex justify-between items-baseline text-sm font-semibold text-[#161B18]">
                      <span>{t.finalPayable}</span>
                      <span className="font-mono tabular-nums text-base text-[#1D352B]">{formatINR(calc.finalPayable)}</span>
                    </div>
                    <p className="text-[11px] text-[#6A746E] pt-1">
                      {t.depositNote}
                    </p>
                  </>
                )}
              </div>

              {/* Delivery Details */}
              <div className="space-y-3">
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={t.fullName}
                  className="w-full px-3 py-2 text-xs border border-[#D8D3C8] rounded-lg focus:outline-none focus:border-[#1D352B]"
                />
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
                    className="w-full px-2.5 py-2 text-xs border border-[#D8D3C8] rounded-lg bg-white focus:outline-none focus:border-[#1D352B]"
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
                    className="w-full px-3 py-2 text-xs border border-[#D8D3C8] rounded-lg font-mono focus:outline-none focus:border-[#1D352B]"
                  />
                </div>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder={t.phone}
                  className="w-full px-3 py-2 text-xs border border-[#D8D3C8] rounded-lg focus:outline-none focus:border-[#1D352B]"
                />
                <textarea
                  required
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={t.address}
                  className="w-full px-3 py-2 text-xs border border-[#D8D3C8] rounded-lg focus:outline-none focus:border-[#1D352B]"
                />
                <input
                  type="text"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder={t.instructions}
                  className="w-full px-3 py-2 text-xs border border-[#D8D3C8] rounded-lg focus:outline-none focus:border-[#1D352B]"
                />
              </div>

              {/* Dual Payment Selector */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#161B18]">{t.paymentMethod}</p>
                <label className={`flex items-start gap-2.5 p-3 border rounded-lg cursor-pointer text-xs ${paymentMethod === 'COD' ? 'border-[#1D352B] bg-[#1D352B]/5' : 'border-[#E2DED5]'}`}>
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'COD'}
                    onChange={() => setPaymentMethod('COD')}
                    className="mt-0.5 accent-[#1D352B]"
                  />
                  <div>
                    <div className="font-medium text-[#161B18]">{t.cod}</div>
                    <div className="text-[11px] text-[#6A746E] mt-0.5">{t.codRuleNote}</div>
                    {!codAllowedForOrder.ok && (
                      <div className="text-[11px] text-[#991B1B] mt-1">{codAllowedForOrder.reason}</div>
                    )}
                  </div>
                </label>

                <label className={`flex items-start gap-2.5 p-3 border rounded-lg cursor-pointer text-xs ${paymentMethod === 'ONLINE_UPI' ? 'border-[#1D352B] bg-[#1D352B]/5' : 'border-[#E2DED5]'}`}>
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'ONLINE_UPI'}
                    onChange={() => setPaymentMethod('ONLINE_UPI')}
                    className="mt-0.5 accent-[#1D352B]"
                  />
                  <div>
                    <div className="font-medium text-[#161B18]">{t.onlineUpi}</div>
                    <div className="text-[11px] text-[#6A746E] mt-0.5">
                      {razorpayConfigured
                        ? tr(lang, 'लाईव्ह Razorpay / UPI पेमेंट पडताळणी सुरू आहे.', 'लाइव Razorpay / UPI भुगतान सत्यापन सक्रिय है।', 'Live Razorpay/UPI signature verification enabled.')
                        : tr(lang, 'गेटवे कीज अद्याप जोडलेल्या नाहीत — पेमेंट पडताळणी होईपर्यंत ऑर्डर प्रलंबित राहील.', 'गेटवे कुंजियाँ अभी सेट नहीं हैं — सत्यापन होने तक ऑर्डर लंबित रहेगा।', 'Gateway keys not configured yet — orders stay PENDING until payment is verified.')}
                    </div>
                  </div>
                </label>
              </div>

              {feedback && (
                <div
                  className={`p-3 rounded-lg text-xs ${
                    feedback.type === 'error'
                      ? 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]'
                      : feedback.type === 'success'
                      ? 'bg-[#ECFDF5] text-[#166534] border border-[#A7F3D0]'
                      : 'bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]'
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
          <div className="px-6 py-4 border-t border-[#E2DED5] bg-white">
            <button
              type="submit"
              form="checkout-form"
              disabled={submitting || calcLoading}
              className="w-full py-3 bg-[#1D352B] text-white text-sm font-medium rounded-lg hover:bg-[#274639] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {!user
                ? t.signIn
                : submitting
                ? tr(lang, 'प्रक्रिया सुरू आहे…', 'प्रक्रिया चल रही है…', 'Processing…')
                : `${t.placeOrder}${calc ? ` · ${formatINR(calc.finalPayable)}` : ''}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
