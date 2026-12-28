import React, { useState } from 'react';
import { BottleLedger, BottleReturn, BusinessSettings, CustomerWallet, LangCode, WalletTransaction } from '../lib/types';
import { formatINR, formatStatus, tr, TRANSLATIONS } from '../lib/i18n';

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
  onSignIn,
  onRequestReturn
}) => {
  const t = TRANSLATIONS[lang];
  const [requestedQty, setRequestedQty] = useState(1);
  const [address, setAddress] = useState('');
  const [refundMethod, setRefundMethod] = useState<'WALLET' | 'ORIGINAL_PAYMENT'>('WALLET');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#161B18] mb-3">{t.bottleLedgerTitle}</h1>
        <p className="text-sm text-[#4A544E] mb-6">{t.signInRequired}</p>
        <button onClick={onSignIn} className="px-6 py-3 bg-[#1D352B] text-white text-sm font-medium rounded-lg cursor-pointer">
          {t.signIn}
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!address.trim()) return;
    setSubmitting(true);
    setMsg('');
    try {
      const now = new Date().toISOString();
      await onRequestReturn({
        id: `ret-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId: user.uid,
        customerName: (user.displayName || tr(lang, 'ग्राहक', 'ग्राहक', 'Customer')).slice(0, 120),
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#161B18] tracking-tight">{t.bottleLedgerTitle}</h1>
        <p className="text-sm text-[#4A544E] mt-1.5">{t.depositNote}</p>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 bg-white border border-[#E2DED5] rounded-xl p-6">
        <div>
          <p className="text-xs text-[#6A746E]">{t.bottlesWithYou}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#161B18] mt-1">
            {ledger?.qtyOutstanding ?? 0}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#6A746E]">{t.bottlesReturned}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#166534] mt-1">
            {ledger?.qtyReturned ?? 0}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#6A746E]">{t.depositBalance}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#92400E] mt-1">
            {formatINR(ledger?.currentDepositBalance ?? 0)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#6A746E]">{t.walletBalance}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#1D352B] mt-1">
            {formatINR(wallet?.balance ?? 0)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Request Return Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white border border-[#E2DED5] rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#161B18]">{t.requestReturn}</h2>
          <p className="text-xs text-[#6A746E]">
            {tr(lang, 'स्वीकृत बाटलीसाठी अनामत:', 'स्वीकृत बोतल हेतु जमा:', 'Deposit per accepted bottle:')}{' '}
            <strong className="font-mono">{formatINR(settings.defaultBottleDeposit)}</strong> ·{' '}
            {tr(lang, 'फुटलेल्या बाटलीचे शुल्क:', 'क्षतिग्रस्त बोतल शुल्क:', 'Damage charge:')}{' '}
            <strong className="font-mono">{formatINR(settings.defaultBottleDamageCharge)}</strong>
          </p>
          <label className="block text-xs">
            <span className="text-[#4A544E] font-medium block mb-1">
              {tr(lang, 'रिकाम्या बाटल्यांची संख्या', 'खाली बोतलों की संख्या', 'Empty Bottle Quantity')}
            </span>
            <input
              type="number"
              min={1}
              max={50}
              value={requestedQty}
              onChange={(e) => setRequestedQty(Math.max(1, Number(e.target.value)))}
              className="w-full px-3 py-2 border border-[#D8D3C8] rounded-lg font-mono text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="text-[#4A544E] font-medium block mb-1">
              {tr(lang, 'बाटल्या घेण्याचा पत्ता', 'बोतल लेने का पता', 'Pickup Address')}
            </span>
            <textarea
              required
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={t.address}
              className="w-full px-3 py-2 border border-[#D8D3C8] rounded-lg text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="text-[#4A544E] font-medium block mb-1">
              {tr(lang, 'परतावा पद्धत निवडा', 'रिफंड विधि चुनें', 'Preferred Refund Method')}
            </span>
            <select
              value={refundMethod}
              onChange={(e) => setRefundMethod(e.target.value as 'WALLET' | 'ORIGINAL_PAYMENT')}
              className="w-full px-3 py-2 border border-[#D8D3C8] rounded-lg bg-white text-sm"
            >
              <option value="WALLET">{tr(lang, 'ग्राहक वॉलेटमध्ये जमा करा', 'ग्राहक वॉलेट में क्रेडिट करें', 'Credit to Customer Wallet')}</option>
              <option value="ORIGINAL_PAYMENT">{tr(lang, 'मूळ पेमेंट पद्धतीवर परत करा', 'मूल भुगतान विधि में रिफंड करें', 'Refund to Original Payment Method')}</option>
            </select>
          </label>
          <label className="block text-xs">
            <span className="text-[#4A544E] font-medium block mb-1">
              {tr(lang, 'टीप (ऐच्छिक)', 'नोट (वैकल्पिक)', 'Notes (optional)')}
            </span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={tr(lang, 'उदा. सकाळी दरवाजाजवळ ठेवल्या आहेत', 'जैसे सुबह दरवाज़े के पास रखी हैं', 'e.g., Leave near door in morning')}
              className="w-full px-3 py-2 border border-[#D8D3C8] rounded-lg text-sm"
            />
          </label>
          {msg && <p className="text-xs text-[#166534] bg-[#ECFDF5] p-3 rounded-lg">{msg}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 bg-[#1D352B] text-white text-sm font-medium rounded-lg hover:bg-[#274639] cursor-pointer"
          >
            {submitting ? tr(lang, 'नोंदवत आहे…', 'दर्ज हो रहा है…', 'Submitting…') : t.requestReturn}
          </button>
        </form>

        {/* Return Requests Table + Wallet Ledger */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#E2DED5] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2DED5]">
              <h2 className="text-base font-semibold text-[#161B18]">
                {tr(lang, 'बाटली परत करण्याचा इतिहास', 'बोतल वापसी इतिहास', 'Bottle Return History')}
              </h2>
            </div>
            {returns.length === 0 ? (
              <p className="p-6 text-xs text-[#6A746E]">
                {tr(lang, 'अद्याप कोणतीही बाटली परत करण्याची विनंती केलेली नाही.', 'अभी तक कोई बोतल वापसी अनुरोध नहीं है।', 'No empty bottle return requests yet.')}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8F8F6] text-[#4A544E] border-b border-[#E2DED5]">
                    <tr>
                      <th className="py-2.5 px-4 font-medium">{tr(lang, 'पावती', 'रसीद', 'Receipt')}</th>
                      <th className="py-2.5 px-4 font-medium text-right">{tr(lang, 'मागणी', 'अनुरोध', 'Requested')}</th>
                      <th className="py-2.5 px-4 font-medium text-right">{tr(lang, 'स्वीकृत', 'स्वीकृत', 'Accepted')}</th>
                      <th className="py-2.5 px-4 font-medium text-right">{tr(lang, 'परतावा', 'रिफंड', 'Refund')}</th>
                      <th className="py-2.5 px-4 font-medium">{tr(lang, 'स्थिती', 'स्थिति', 'Status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6]">
                    {returns.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 px-4 font-mono">{r.receiptNumber || r.id.slice(0, 10)}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">{r.requestedQty}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">{r.acceptedQty}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#166534]">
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

          <div className="bg-white border border-[#E2DED5] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2DED5]">
              <h2 className="text-base font-semibold text-[#161B18]">
                {tr(lang, 'वॉलेट क्रेडिट लेजर', 'वॉलेट क्रेडिट लेजर', 'Wallet Credit Ledger')}
              </h2>
            </div>
            {walletTxs.length === 0 ? (
              <p className="p-6 text-xs text-[#6A746E]">
                {tr(lang, 'परत केलेल्या बाटल्यांच्या तपासणीनंतर क्रेडिट रक्कम येथे दिसेल.', 'बोतलों की जांच के बाद क्रेडिट राशि यहाँ दिखेगी।', 'Credits appear here once returned bottles pass staff inspection.')}
              </p>
            ) : (
              <div className="divide-y divide-[#EFECE6] text-xs">
                {walletTxs.map((tx) => (
                  <div key={tx.id} className="px-5 py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-medium text-[#161B18]">{tx.description}</p>
                      <p className="text-[#6A746E] font-mono text-[11px]">
                        {tx.type} · {new Date(tx.createdAt).toLocaleDateString(lang === 'mr' ? 'mr-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN')}
                      </p>
                    </div>
                    <span className="font-mono font-semibold tabular-nums text-[#166534]">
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
