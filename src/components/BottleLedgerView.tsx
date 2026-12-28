import React, { useState } from 'react';
import { BottleLedger, BottleReturn, BusinessSettings, CustomerWallet, LangCode, WalletTransaction } from '../lib/types';
import { formatINR, formatStatus, tr, TRANSLATIONS } from '../lib/i18n';
import { getOrCreateGuestId } from '../lib/guestSession';
import { VoiceField } from './VoiceInputButton';

interface Props {
  lang: LangCode;
  settings: BusinessSettings;
  ledger: BottleLedger | null;
  returns: BottleReturn[];
  wallet: CustomerWallet | null;
  walletTxs: WalletTransaction[];
  user: { uid: string; email: string | null; displayName: string | null } | null;
  onSignIn: () => Promise<void>;
  onRequestReturn: (ret: BottleReturn) => Promise<void>;
}

export const BottleLedgerView: React.FC<Props> = ({
  lang,
  settings,
  ledger,
  returns,
  wallet,
  walletTxs,
  user,
  onRequestReturn
}) => {
  const t = TRANSLATIONS[lang];
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [requestedQty, setRequestedQty] = useState(1);
  const [address, setAddress] = useState('');
  const [refundMethod, setRefundMethod] = useState<'WALLET' | 'ORIGINAL_PAYMENT'>('WALLET');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = (customerName.trim() || user?.displayName || '').trim();
    if (!finalName || !address.trim()) return;
    setSubmitting(true);
    setMsg('');
    try {
      const now = new Date().toISOString();
      await onRequestReturn({
        id: `ret-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId: user?.uid || getOrCreateGuestId(),
        customerName: finalName.slice(0, 120),
        address: address.trim().slice(0, 400),
        requestedQty,
        collectedQty: 0,
        acceptedQty: 0,
        damagedQty: 0,
        depositPerBottle: settings.defaultBottleDeposit,
        damageChargePerBottle: settings.defaultBottleDamageCharge,
        refundAmount: 0,
        refundMethod,
        refundProcessed: false,
        status: 'REQUESTED',
        notes: notes.trim().slice(0, 300),
        createdAt: now,
        updatedAt: now
      });
      setMsg(t.returnRequestedSuccess);
      setAddress('');
      setNotes('');
    } finally {
      setSubmitting(false);
    }
  };

  const fieldCls =
    'w-full px-3 py-2.5 border border-[#D8D3C8] dark:border-[#2E483C] rounded-xl bg-white dark:bg-[#0F1914] text-sm text-[#161B18] dark:text-[#ECF1EE] focus:outline-none focus:border-[#163828] dark:focus:border-[#C99A2E]';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8 sm:space-y-10">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#161B18] dark:text-[#ECF1EE] tracking-tight">{t.bottleLedgerTitle}</h1>
        <p className="text-xs sm:text-sm text-[#4A544E] dark:text-[#A9B7AF] mt-1.5">{t.depositNote}</p>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-2xl p-5 sm:p-6">
        <div>
          <p className="text-xs text-[#6A746E] dark:text-[#8FA197]">{t.bottlesWithYou}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#161B18] dark:text-[#ECF1EE] mt-1">
            {ledger?.qtyOutstanding ?? 0}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#6A746E] dark:text-[#8FA197]">{t.bottlesReturned}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#166534] dark:text-[#6EE7B7] mt-1">
            {ledger?.qtyReturned ?? 0}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#6A746E] dark:text-[#8FA197]">{t.depositBalance}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#92400E] dark:text-[#FCD34D] mt-1">
            {formatINR(ledger?.currentDepositBalance ?? 0)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#6A746E] dark:text-[#8FA197]">{t.walletBalance}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#1D352B] dark:text-[#8FD8B0] mt-1">
            {formatINR(wallet?.balance ?? 0)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
        {/* Request Return Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-2xl p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#161B18] dark:text-[#ECF1EE]">{t.requestReturn}</h2>
          <p className="text-xs text-[#6A746E] dark:text-[#8FA197]">
            {tr(lang, 'स्वीकृत बाटलीसाठी अनामत:', 'स्वीकृत बोतल हेतु जमा:', 'Deposit per accepted bottle:')}{' '}
            <strong className="font-mono text-[#161B18] dark:text-[#ECF1EE]">{formatINR(settings.defaultBottleDeposit)}</strong> ·{' '}
            {tr(lang, 'फुटलेल्या बाटलीचे शुल्क:', 'क्षतिग्रस्त बोतल शुल्क:', 'Damage charge:')}{' '}
            <strong className="font-mono text-[#161B18] dark:text-[#ECF1EE]">{formatINR(settings.defaultBottleDamageCharge)}</strong>
          </p>
          <label className="block text-xs">
            <span className="text-[#4A544E] dark:text-[#B4C2BA] font-medium block mb-1">
              {t.fullName}
            </span>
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
          <label className="block text-xs">
            <span className="text-[#4A544E] dark:text-[#B4C2BA] font-medium block mb-1">
              {tr(lang, 'रिकाम्या बाटल्यांची संख्या', 'खाली बोतलों की संख्या', 'Empty Bottle Quantity')}
            </span>
            <input
              type="number"
              min={1}
              max={50}
              value={requestedQty}
              onChange={(e) => setRequestedQty(Math.max(1, Number(e.target.value)))}
              className={`${fieldCls} font-mono`}
            />
          </label>
          <label className="block text-xs">
            <span className="text-[#4A544E] dark:text-[#B4C2BA] font-medium block mb-1">
              {tr(lang, 'बाटल्या घेण्याचा पत्ता', 'बोतल लेने का पता', 'Pickup Address')}
            </span>
            <VoiceField lang={lang} value={address} onChangeText={setAddress} align="top">
              <textarea
                required
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={t.address}
                className={`${fieldCls} pr-10`}
              />
            </VoiceField>
          </label>
          <label className="block text-xs">
            <span className="text-[#4A544E] dark:text-[#B4C2BA] font-medium block mb-1">
              {tr(lang, 'परतावा पद्धत निवडा', 'रिफंड विधि चुनें', 'Preferred Refund Method')}
            </span>
            <select
              value={refundMethod}
              onChange={(e) => setRefundMethod(e.target.value as 'WALLET' | 'ORIGINAL_PAYMENT')}
              className={fieldCls}
            >
              <option value="WALLET">{tr(lang, 'ग्राहक वॉलेटमध्ये जमा करा', 'ग्राहक वॉलेट में क्रेडिट करें', 'Credit to Customer Wallet')}</option>
              <option value="ORIGINAL_PAYMENT">{tr(lang, 'मूळ पेमेंट पद्धतीवर परत करा', 'मूल भुगतान विधि में रिफंड करें', 'Refund to Original Payment Method')}</option>
            </select>
          </label>
          <label className="block text-xs">
            <span className="text-[#4A544E] dark:text-[#B4C2BA] font-medium block mb-1">
              {tr(lang, 'टीप (ऐच्छिक)', 'नोट (वैकल्पिक)', 'Notes (optional)')}
            </span>
            <VoiceField lang={lang} value={notes} onChangeText={setNotes}>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={tr(lang, 'उदा. सकाळी दरवाजाजवळ ठेवल्या आहेत', 'जैसे सुबह दरवाज़े के पास रखी हैं', 'e.g., Leave near door in morning')}
                className={`${fieldCls} pr-10`}
              />
            </VoiceField>
          </label>
          {msg && (
            <p className="text-xs text-[#166534] dark:text-[#6EE7B7] bg-[#ECFDF5] dark:bg-[#0E2B1E] border border-[#A7F3D0] dark:border-[#1F5E41] p-3 rounded-xl">
              {msg}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] py-2.5 bg-[#1D352B] dark:bg-[#C99A2E] text-white dark:text-[#10291D] text-sm font-semibold rounded-xl hover:opacity-95 cursor-pointer"
          >
            {submitting ? tr(lang, 'नोंदवत आहे…', 'दर्ज हो रहा है…', 'Submitting…') : t.requestReturn}
          </button>
        </form>

        {/* Return Requests Table + Wallet Ledger */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2DED5] dark:border-[#24382E]">
              <h2 className="text-base font-semibold text-[#161B18] dark:text-[#ECF1EE]">
                {tr(lang, 'बाटली परत करण्याचा इतिहास', 'बोतल वापसी इतिहास', 'Bottle Return History')}
              </h2>
            </div>
            {returns.length === 0 ? (
              <p className="p-6 text-xs text-[#6A746E] dark:text-[#8FA197]">
                {tr(lang, 'अद्याप कोणतीही बाटली परत करण्याची विनंती केलेली नाही.', 'अभी तक कोई बोतल वापसी अनुरोध नहीं है।', 'No empty bottle return requests yet.')}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8F8F6] dark:bg-[#192921] text-[#4A544E] dark:text-[#B4C2BA] border-b border-[#E2DED5] dark:border-[#24382E]">
                    <tr>
                      <th className="py-2.5 px-4 font-medium">{tr(lang, 'पावती', 'रसीद', 'Receipt')}</th>
                      <th className="py-2.5 px-4 font-medium text-right">{tr(lang, 'मागणी', 'अनुरोध', 'Requested')}</th>
                      <th className="py-2.5 px-4 font-medium text-right">{tr(lang, 'स्वीकृत', 'स्वीकृत', 'Accepted')}</th>
                      <th className="py-2.5 px-4 font-medium text-right">{tr(lang, 'परतावा', 'रिफंड', 'Refund')}</th>
                      <th className="py-2.5 px-4 font-medium">{tr(lang, 'स्थिती', 'स्थिति', 'Status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6] dark:divide-[#1E3128] text-[#161B18] dark:text-[#ECF1EE]">
                    {returns.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 px-4 font-mono">{r.receiptNumber || r.id.slice(0, 10)}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">{r.requestedQty}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">{r.acceptedQty}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#166534] dark:text-[#6EE7B7]">
                          {r.refundProcessed ? formatINR(r.refundAmount) : tr(lang, 'प्रलंबित', 'लंबित', 'Pending')}
                        </td>
                        <td className="py-2.5 px-4 text-[11px]">{formatStatus(r.status, lang)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2DED5] dark:border-[#24382E]">
              <h2 className="text-base font-semibold text-[#161B18] dark:text-[#ECF1EE]">
                {tr(lang, 'वॉलेट क्रेडिट लेजर', 'वॉलेट क्रेडिट लेजर', 'Wallet Credit Ledger')}
              </h2>
            </div>
            {walletTxs.length === 0 ? (
              <p className="p-6 text-xs text-[#6A746E] dark:text-[#8FA197]">
                {tr(lang, 'परत केलेल्या बाटल्यांच्या तपासणीनंतर क्रेडिट रक्कम येथे दिसेल.', 'बोतलों की जांच के बाद क्रेडिट राशि यहाँ दिखेगी।', 'Credits appear here once returned bottles pass staff inspection.')}
              </p>
            ) : (
              <div className="divide-y divide-[#EFECE6] dark:divide-[#1E3128] text-xs">
                {walletTxs.map((tx) => (
                  <div key={tx.id} className="px-5 py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-medium text-[#161B18] dark:text-[#ECF1EE]">{tx.description}</p>
                      <p className="text-[#6A746E] dark:text-[#8FA197] font-mono text-[11px]">
                        {tx.type} · {new Date(tx.createdAt).toLocaleDateString(lang === 'mr' ? 'mr-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN')}
                      </p>
                    </div>
                    <span className="font-mono font-semibold tabular-nums text-[#166534] dark:text-[#6EE7B7]">
                      +{formatINR(tx.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
