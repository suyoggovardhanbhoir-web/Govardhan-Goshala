import React, { useState } from 'react';
import { Calendar, Pause, Play, XCircle } from 'lucide-react';
import { BusinessSettings, LangCode, Product, SubscriptionRecord } from '../lib/types';
import { UNIT_OPTIONS } from '../lib/defaults';
import { formatBillingMethod, formatINR, formatPackaging, formatStatus, getLocalizedName, tr, TRANSLATIONS } from '../lib/i18n';
import { getOrCreateGuestId } from '../lib/guestSession';
import { VoiceField } from './VoiceInputButton';

interface Props {
  lang: LangCode;
  products: Product[];
  initialProductId?: string;
  settings: BusinessSettings;
  subscriptions: SubscriptionRecord[];
  user: { uid: string; email: string | null; displayName: string | null } | null;
  onSignIn: () => Promise<void>;
  onCreate: (sub: SubscriptionRecord) => Promise<void>;
  onUpdateStatus: (id: string, status: 'ACTIVE' | 'PAUSED' | 'CANCELLED') => Promise<void>;
}

export const SubscriptionView: React.FC<Props> = ({
  lang,
  products,
  initialProductId,
  settings,
  subscriptions,
  user,
  onCreate,
  onUpdateStatus
}) => {
  const t = TRANSLATIONS[lang];
  const eligible = products.filter((p) => p.subscriptionEnabled && p.active);
  const [productId, setProductId] = useState(initialProductId || eligible[0]?.id || 'gir-cow-milk-1l');
  const [selectedUnit, setSelectedUnit] = useState(
    (eligible.find((p) => p.id === (initialProductId || eligible[0]?.id)) || eligible[0])?.variantLabel || '1 Litre'
  );
  const [packagingType, setPackagingType] = useState<'MILK_POUCH' | 'GLASS_BOTTLE'>('GLASS_BOTTLE');
  const [qty, setQty] = useState(1);
  const [frequency, setFrequency] = useState<'DAILY' | 'ALTERNATE' | 'WEEKDAYS'>('DAILY');
  const [billingMethod, setBillingMethod] = useState<SubscriptionRecord['billingMethod']>('PREPAID_MONTHLY');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [address, setAddress] = useState('');
  const [pincode, setPincode] = useState('421201');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const product = eligible.find((p) => p.id === productId) || eligible[0];
  const deliveriesPerCycle = frequency === 'DAILY' ? (billingMethod === 'PREPAID_WEEKLY' ? 7 : 30) : frequency === 'WEEKDAYS' ? 22 : 15;
  const depositPerUnit = packagingType === 'GLASS_BOTTLE' ? settings.defaultBottleDeposit : 0;
  const cycleProductTotal = (product?.subscriptionPrice || 0) * qty * deliveriesPerCycle;
  const initialDeposit = depositPerUnit * qty;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = (customerName.trim() || user?.displayName || '').trim();
    if (!product || !finalName || !address.trim()) {
      setMsg(tr(lang, 'कृपया तुमचे नाव आणि डिलिव्हरी पत्ता भरा.', 'कृपया अपना नाम और डिलीवरी पता भरें।', 'Please provide your name and delivery address.'));
      return;
    }
    setSaving(true);
    setMsg('');
    try {
      const now = new Date().toISOString();
      const sub: SubscriptionRecord = {
        id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId: user?.uid || getOrCreateGuestId(),
        customerName: finalName.slice(0, 120),
        productId: product.id,
        productName: product.nameEn,
        packagingType,
        quantityPerDelivery: qty,
        frequency,
        billingMethod,
        unitSubscriptionPrice: product.subscriptionPrice,
        bottleDepositPerUnit: depositPerUnit,
        deliveriesPerCycle,
        cycleAmount: cycleProductTotal,
        paidAmount: 0,
        outstandingAmount: cycleProductTotal + initialDeposit,
        paymentStatus: billingMethod === 'PAY_PER_DELIVERY' ? 'COD_DUE' : 'PENDING',
        status: 'ACTIVE',
        startDate,
        address: address.trim().slice(0, 400),
        pincode: pincode.trim().slice(0, 10),
        createdAt: now,
        updatedAt: now
      };
      await onCreate(sub);
      setMsg(tr(lang, 'सबस्क्रिप्शन योजना यशस्वीरित्या सुरू झाली.', 'सब्सक्रिप्शन योजना सक्रिय हो गई।', 'Subscription plan activated.'));
      setAddress('');
    } finally {
      setSaving(false);
    }
  };

  const fieldCls =
    'w-full px-3 py-2.5 border border-[#D8D3C8] dark:border-[#2E483C] rounded-xl bg-white dark:bg-[#0F1914] text-sm text-[#161B18] dark:text-[#ECF1EE] focus:outline-none focus:border-[#163828] dark:focus:border-[#C99A2E]';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-10 sm:space-y-12">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#161B18] dark:text-[#ECF1EE] tracking-tight">
          {t.navSubscribe}
        </h1>
        <p className="text-xs sm:text-sm text-[#4A544E] dark:text-[#A9B7AF] mt-1.5">
          {tr(
            lang,
            'दररोज, एक दिवसाआड किंवा सोमवार-शुक्रवारसाठी पात्र सबस्क्रिप्शन किंमत निवडा.',
            'रोज़ाना, एक दिन छोड़कर या सप्ताह के दिनों के लिए सब्सक्रिप्शन चुनें।',
            'Lock in lower subscription rates with configurable prepaid or pay-per-delivery billing.'
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
        <form onSubmit={handleSubmit} className="lg:col-span-7 bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-2xl p-5 sm:p-8 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-xs">
              <span className="text-[#4A544E] dark:text-[#B4C2BA] font-medium block mb-1.5">{tr(lang, 'उत्पादन निवडा', 'उत्पाद चुनें', 'Product')}</span>
              <select
                value={productId}
                onChange={(e) => {
                  const pid = e.target.value;
                  setProductId(pid);
                  const found = eligible.find((p) => p.id === pid);
                  if (found?.variantLabel) setSelectedUnit(found.variantLabel);
                }}
                className={fieldCls}
              >
                {eligible.map((p) => (
                  <option key={p.id} value={p.id}>
                    {getLocalizedName(p, lang)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs">
              <span className="text-[#4A544E] dark:text-[#B4C2BA] font-medium block mb-1.5">{tr(lang, 'एकक निवडा', 'इकाई चुनें', 'Select Unit')}</span>
              <select
                value={selectedUnit}
                onChange={(e) => setSelectedUnit(e.target.value)}
                className={fieldCls}
              >
                {UNIT_OPTIONS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {lang === 'mr' ? u.labelMr : lang === 'hi' ? u.labelHi : u.labelEn}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs">
              <span className="text-[#4A544E] dark:text-[#B4C2BA] font-medium block mb-1.5">{t.choosePackaging}</span>
              <select
                value={packagingType}
                onChange={(e) => setPackagingType(e.target.value as 'MILK_POUCH' | 'GLASS_BOTTLE')}
                className={fieldCls}
              >
                <option value="GLASS_BOTTLE">{t.glassBottle} (+₹{settings.defaultBottleDeposit} {t.depositLabel})</option>
                <option value="MILK_POUCH">{t.milkPouch} (₹0 {t.depositLabel})</option>
              </select>
            </label>

            <label className="block text-xs">
              <span className="text-[#4A544E] dark:text-[#B4C2BA] font-medium block mb-1.5">{t.frequency}</span>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as SubscriptionRecord['frequency'])}
                className={fieldCls}
              >
                <option value="DAILY">{tr(lang, 'दररोज (महिन्यात ३० डिलिव्हरी)', 'रोज़ाना (30 डिलीवरी / माह)', 'Daily (30 deliveries / mo)')}</option>
                <option value="ALTERNATE">{tr(lang, 'एक दिवसाआड (महिन्यात १५)', 'एक दिन छोड़कर (15 / माह)', 'Alternate Days (15 / mo)')}</option>
                <option value="WEEKDAYS">{tr(lang, 'सोम–शुक्र (महिन्यात २२)', 'सोम–शुक्र (22 / माह)', 'Weekdays Mon–Fri (22 / mo)')}</option>
              </select>
            </label>

            <label className="block text-xs">
              <span className="text-[#4A544E] dark:text-[#B4C2BA] font-medium block mb-1.5">{t.billingCycle}</span>
              <select
                value={billingMethod}
                onChange={(e) => setBillingMethod(e.target.value as SubscriptionRecord['billingMethod'])}
                className={fieldCls}
              >
                <option value="PREPAID_MONTHLY">{formatBillingMethod('PREPAID_MONTHLY', lang)}</option>
                <option value="PREPAID_WEEKLY">{formatBillingMethod('PREPAID_WEEKLY', lang)}</option>
                <option value="MONTHLY_BILLING">{formatBillingMethod('MONTHLY_BILLING', lang)}</option>
                <option value="PAY_PER_DELIVERY">{formatBillingMethod('PAY_PER_DELIVERY', lang)}</option>
                <option value="AUTHORIZED_MANDATE">{formatBillingMethod('AUTHORIZED_MANDATE', lang)}</option>
              </select>
            </label>

            <label className="block text-xs">
              <span className="text-[#4A544E] dark:text-[#B4C2BA] font-medium block mb-1.5">{t.qtyPerDelivery}</span>
              <input
                type="number"
                min={1}
                max={20}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Number(e.target.value)))}
                className={`${fieldCls} font-mono tabular-nums`}
              />
            </label>

            <label className="block text-xs">
              <span className="text-[#4A544E] dark:text-[#B4C2BA] font-medium block mb-1.5">{t.startDate}</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={`${fieldCls} font-mono`}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block text-xs sm:col-span-3">
              <span className="text-[#4A544E] dark:text-[#B4C2BA] font-medium block mb-1.5">{t.fullName}</span>
              <VoiceField lang={lang} value={customerName} onChangeText={setCustomerName} mode="replace">
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={tr(lang, 'उदा. राजेश पाटील', 'जैसे राजेश पाटिल', 'e.g., Rajesh Patil')}
                  className={`${fieldCls} pr-10`}
                />
              </VoiceField>
            </label>
            <label className="block text-xs sm:col-span-2">
              <span className="text-[#4A544E] dark:text-[#B4C2BA] font-medium block mb-1.5">{t.address}</span>
              <VoiceField lang={lang} value={address} onChangeText={setAddress}>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={tr(lang, 'फ्लॅट, सोसायटी, रस्ता, शहर', 'फ्लैट, सोसायटी, सड़क, शहर', 'Flat, Society, Road, City')}
                  className={`${fieldCls} pr-10`}
                />
              </VoiceField>
            </label>
            <label className="block text-xs">
              <span className="text-[#4A544E] dark:text-[#B4C2BA] font-medium block mb-1.5">{t.pincode}</span>
              <input
                type="text"
                required
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                className={`${fieldCls} font-mono`}
              />
            </label>
          </div>

          {msg && (
            <p className="text-xs text-[#166534] dark:text-[#6EE7B7] bg-[#ECFDF5] dark:bg-[#0E2B1E] border border-[#A7F3D0] dark:border-[#1F5E41] p-3 rounded-xl">
              {msg}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto min-h-[44px] px-6 py-3 bg-[#1D352B] dark:bg-[#C99A2E] text-white dark:text-[#10291D] text-sm font-semibold rounded-xl hover:opacity-95 cursor-pointer"
          >
            {saving ? tr(lang, 'जतन होत आहे…', 'सहेजा जा रहा है…', 'Saving…') : t.subscribeNow}
          </button>
        </form>

        {/* Live Subscription Billing Summary */}
        <aside className="lg:col-span-5 bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-2xl p-5 sm:p-8 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#161B18] dark:text-[#ECF1EE]">
              <Calendar className="w-4 h-4 text-[#1D352B] dark:text-[#8FD8B0]" />
              <span>{tr(lang, 'बिलिंग कालावधीचा अंदाज', 'बिलिंग चक्र अनुमान', 'Billing Cycle Estimate')}</span>
            </div>

            {product && (
              <div className="space-y-3 text-sm pt-2 border-t border-[#EFECE6] dark:border-[#1E3128] text-[#161B18] dark:text-[#ECF1EE]">
                <div className="flex justify-between gap-2">
                  <span className="text-[#4A544E] dark:text-[#B4C2BA]">{tr(lang, 'निवडलेले उत्पादन', 'चुना गया उत्पाद', 'Selected Product')}</span>
                  <span className="font-medium text-right">{getLocalizedName(product, lang)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4A544E] dark:text-[#B4C2BA]">{tr(lang, 'सबस्क्रिप्शन दर', 'सब्सक्रिप्शन दर', 'Subscription Unit Rate')}</span>
                  <span className="font-mono tabular-nums text-[#166534] dark:text-[#6EE7B7] font-semibold">
                    {formatINR(product.subscriptionPrice)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4A544E] dark:text-[#B4C2BA]">{tr(lang, 'एकूण डिलिव्हरी दिवस', 'कुल डिलीवरी दिन', 'Cycle Deliveries')}</span>
                  <span className="font-mono tabular-nums">{deliveriesPerCycle} {tr(lang, 'दिवस', 'दिन', 'days')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4A544E] dark:text-[#B4C2BA]">{tr(lang, 'अंदाजित दुधाची रक्कम', 'अनुमानित दूध मूल्य', 'Estimated Milk Subtotal')}</span>
                  <span className="font-mono tabular-nums font-semibold">{formatINR(cycleProductTotal)}</span>
                </div>
                <div className="flex justify-between text-[#92400E] dark:text-[#FCD34D]">
                  <span>{t.bottleDeposit}</span>
                  <span className="font-mono tabular-nums">{formatINR(initialDeposit)}</span>
                </div>
                <div className="pt-3 border-t border-[#E2DED5] dark:border-[#24382E] flex justify-between text-base font-semibold">
                  <span>{tr(lang, 'एकूण प्रारंभिक देय', 'प्रारंभिक कुल देय', 'Initial Cycle Payable')}</span>
                  <span className="font-mono tabular-nums text-[#1D352B] dark:text-[#8FD8B0]">
                    {formatINR(cycleProductTotal + initialDeposit)}
                  </span>
                </div>
              </div>
            )}
          </div>

          <p className="text-xs text-[#6A746E] dark:text-[#8FA197] mt-6 leading-relaxed">
            {tr(
              lang,
              'कोणत्याही ग्राहकाकडून मंजूर मँडेटशिवाय आपोआप पैसे कापले जात नाहीत. सुट्टी, थांबवलेले व वगळलेले दिवस अंतिम बिल लेजरमध्ये समायोजित केले जातात.',
              'बिना अधिकृत मैंडेट के किसी ग्राहक से ऑटो-पे नहीं लिया जाता। छुट्टी, रोके और छोड़े गए दिन अंतिम बिल लेजर में समायोजित होते हैं।',
              'No customer is ever auto-charged without an explicitly authorized mandate. Holidays, Pause, and Skip days are adjusted against the final billing ledger.'
            )}
          </p>
        </aside>
      </div>

      {/* Customer Subscriptions Ledger */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#161B18] dark:text-[#ECF1EE]">
          {tr(lang, 'तुमची चालू आणि मागील सबस्क्रिप्शन्स', 'आपके सक्रिय और पुराने सब्सक्रिप्शन', 'Your Active & Past Subscriptions')}
        </h2>
        {subscriptions.length === 0 ? (
          <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-2xl p-8 text-center text-sm text-[#6A746E] dark:text-[#8FA197]">
            {tr(lang, 'अद्याप कोणतेही सबस्क्रिप्शन सुरू केलेले नाही. वरून तुमची दैनंदिन योजना सुरू करा.', 'अभी तक कोई सब्सक्रिप्शन शुरू नहीं किया गया है।', 'No subscriptions created yet. Start your daily Gir cow milk plan above.')}
          </div>
        ) : (
          <div className="overflow-x-auto bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2DED5] dark:border-[#24382E] bg-[#F8F8F6] dark:bg-[#192921] text-[#4A544E] dark:text-[#B4C2BA]">
                <tr>
                  <th className="py-3 px-4 font-medium">{tr(lang, 'उत्पादन', 'उत्पाद', 'Product')}</th>
                  <th className="py-3 px-4 font-medium">{tr(lang, 'पॅकिंग', 'पैकिंग', 'Packaging')}</th>
                  <th className="py-3 px-4 font-medium">{t.billingCycle}</th>
                  <th className="py-3 px-4 font-medium text-right">{tr(lang, 'दर', 'दर', 'Unit Rate')}</th>
                  <th className="py-3 px-4 font-medium text-right">{tr(lang, 'कालावधी एकूण', 'चक्र कुल', 'Cycle Total')}</th>
                  <th className="py-3 px-4 font-medium">{tr(lang, 'स्थिती', 'स्थिति', 'Status')}</th>
                  <th className="py-3 px-4 font-medium text-right">{tr(lang, 'कृती', 'कार्रवाई', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6] dark:divide-[#1E3128] text-[#161B18] dark:text-[#ECF1EE]">
                {subscriptions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-[#FAF9F6] dark:hover:bg-[#1A2A22]">
                    <td className="py-3 px-4 font-medium">
                      {sub.productName} · x{sub.quantityPerDelivery}
                    </td>
                    <td className="py-3 px-4 text-[#4A544E] dark:text-[#B4C2BA]">{formatPackaging(sub.packagingType, lang)}</td>
                    <td className="py-3 px-4 text-[#4A544E] dark:text-[#B4C2BA]">{formatBillingMethod(sub.billingMethod, lang)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatINR(sub.unitSubscriptionPrice)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatINR(sub.cycleAmount)}</td>
                    <td className="py-3 px-4 font-medium">
                      <span className={sub.status === 'ACTIVE' ? 'text-[#166534] dark:text-[#6EE7B7]' : sub.status === 'PAUSED' ? 'text-[#92400E] dark:text-[#FCD34D]' : 'text-[#991B1B] dark:text-[#FCA5A5]'}>
                        {formatStatus(sub.status, lang)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      {user ? (
                        <>
                          {sub.status === 'ACTIVE' && (
                            <button
                              onClick={() => onUpdateStatus(sub.id, 'PAUSED')}
                              className="inline-flex items-center gap-1 text-[#92400E] dark:text-[#FCD34D] hover:underline cursor-pointer"
                            >
                              <Pause className="w-3.5 h-3.5" /> {t.pause}
                            </button>
                          )}
                          {sub.status === 'PAUSED' && (
                            <button
                              onClick={() => onUpdateStatus(sub.id, 'ACTIVE')}
                              className="inline-flex items-center gap-1 text-[#166534] dark:text-[#6EE7B7] hover:underline cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5" /> {t.resume}
                            </button>
                          )}
                          {sub.status !== 'CANCELLED' && (
                            <button
                              onClick={() => onUpdateStatus(sub.id, 'CANCELLED')}
                              className="inline-flex items-center gap-1 text-[#991B1B] dark:text-[#FCA5A5] hover:underline cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" /> {t.cancel}
                            </button>
                          )}
                        </>
                      ) : (
                        <span className="text-[11px] text-[#6A746E] dark:text-[#8FA197]">
                          {tr(lang, 'बदलासाठी गोशाळेशी संपर्क साधा', 'बदलाव हेतु गोशाला से संपर्क करें', 'Contact Goshala to change')}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
