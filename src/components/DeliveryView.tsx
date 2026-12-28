import React, { useState } from 'react';
import { Banknote, CheckCircle2, PackageCheck, RefreshCw } from 'lucide-react';
import { BottleReturn, CodCollection, LangCode, OrderRecord } from '../lib/types';
import { formatINR, formatPaymentMethod, formatStatus, tr, TRANSLATIONS } from '../lib/i18n';

interface Props {
  lang: LangCode;
  user: { uid: string; email: string | null; displayName: string | null } | null;
  orders: OrderRecord[];
  codCollections: CodCollection[];
  bottleReturns: BottleReturn[];
  onSignIn: () => Promise<void>;
  onConfirmCod: (cod: CodCollection) => Promise<void>;
  onRecordBottleCollection: (returnId: string, collectedQty: number, damagedQty: number, notes: string) => Promise<void>;
  onMarkDelivered: (order: OrderRecord) => Promise<void>;
}

export const DeliveryView: React.FC<Props> = ({
  lang,
  user,
  orders,
  codCollections,
  bottleReturns,
  onSignIn,
  onConfirmCod,
  onRecordBottleCollection,
  onMarkDelivered
}) => {
  const t = TRANSLATIONS[lang];
  const [collectedInputs, setCollectedInputs] = useState<Record<string, { collected: number; damaged: number; notes: string }>>({});
  const [statusMsg, setStatusMsg] = useState('');

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#161B18] dark:text-[#ECF1EE] mb-3">{t.navDelivery}</h1>
        <p className="text-sm text-[#4A544E] dark:text-[#A9B7AF] mb-6">{t.signInRequired}</p>
        <button onClick={onSignIn} className="px-6 py-3 bg-[#1D352B] dark:bg-[#C99A2E] text-white dark:text-[#10291D] text-sm font-semibold rounded-xl cursor-pointer">
          {t.signIn}
        </button>
      </div>
    );
  }

  const pendingDeliveries = orders.filter((o) => o.deliveryStatus !== 'DELIVERED' && o.deliveryStatus !== 'CANCELLED');
  const dueCods = codCollections.filter((c) => c.status === 'COD_DUE');
  const openReturns = bottleReturns.filter((r) => r.status === 'REQUESTED');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8 sm:space-y-10">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#161B18] dark:text-[#ECF1EE] tracking-tight">
          {tr(lang, 'डिलिव्हरी पार्टनर कार्यक्षेत्र', 'डिलीवरी पार्टनर कार्यक्षेत्र', 'Delivery Partner Workspace')}
        </h1>
        <p className="text-xs sm:text-sm text-[#4A544E] dark:text-[#A9B7AF] mt-1">
          {tr(
            lang,
            'दूध पाउच व काचेच्या बाटल्या पोहोचवा, रिकाम्या बाटल्या गोळा करा आणि प्रत्यक्ष रोख रक्कम घेतल्यानंतरच COD ऑर्डर जमा म्हणून नोंदवा.',
            'दूध पाउच और कांच की बोतलें पहुंचाएं, खाली बोतलें लें और नकद मिलने पर ही COD भुगतान पूर्ण चिह्नित करें।',
            'Deliver milk pouches and glass bottles, collect empty bottles, and verify physical cash collection before marking COD orders paid.'
          )}
        </p>
      </div>

      {statusMsg && (
        <div className="p-3 bg-[#ECFDF5] dark:bg-[#0E2B1E] border border-[#A7F3D0] dark:border-[#1F5E41] text-[#166534] dark:text-[#6EE7B7] rounded-xl text-xs">
          {statusMsg}
        </div>
      )}

      {/* Active Deliveries */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <PackageCheck className="w-4 h-4 text-[#1D352B] dark:text-[#8FD8B0]" />
          <h2 className="text-lg font-semibold text-[#161B18] dark:text-[#ECF1EE]">
            {tr(lang, `प्रलंबित डिलिव्हरी (${pendingDeliveries.length})`, `लंबित डिलीवरी (${pendingDeliveries.length})`, `Pending Deliveries (${pendingDeliveries.length})`)}
          </h2>
        </div>
        {pendingDeliveries.length === 0 ? (
          <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-2xl p-6 text-xs text-[#6A746E] dark:text-[#8FA197]">
            {tr(lang, 'सर्व ऑर्डर्स पोहोचवल्या आहेत.', 'सभी ऑर्डर वितरित हो चुके हैं।', 'All orders delivered.')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pendingDeliveries.map((ord) => (
              <div key={ord.id} className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-mono font-semibold text-[#161B18] dark:text-[#ECF1EE]">{ord.orderNumber}</span>
                    <span className="text-[#92400E] dark:text-[#FCD34D] font-medium">
                      {formatPaymentMethod(ord.paymentMethod, lang)} · {formatStatus(ord.paymentStatus, lang)}
                    </span>
                  </div>
                  <p className="font-semibold text-sm text-[#161B18] dark:text-[#ECF1EE]">{ord.customerName}</p>
                  <p className="text-[#4A544E] dark:text-[#B4C2BA]">{ord.address} · {t.pincode} {ord.pincode}</p>
                  <p className="text-[#4A544E] dark:text-[#B4C2BA]">{ord.itemSummary} ({ord.packagingSummary})</p>
                  {ord.bottleCountIssued > 0 && (
                    <p className="text-[#92400E] dark:text-[#FCD34D] font-medium">
                      {tr(lang, `द्यावयाच्या काचेच्या बाटल्या: ${ord.bottleCountIssued}`, `दी जाने वाली कांच की बोतलें: ${ord.bottleCountIssued}`, `Glass bottles to issue: ${ord.bottleCountIssued}`)}
                    </p>
                  )}
                  {ord.deliveryInstructions && (
                    <p className="text-[#6A746E] dark:text-[#8FA197]">{tr(lang, 'सूचना:', 'निर्देश:', 'Note:')} {ord.deliveryInstructions}</p>
                  )}
                </div>

                <button
                  onClick={async () => {
                    await onMarkDelivered(ord);
                    setStatusMsg(
                      tr(
                        lang,
                        `ऑर्डर ${ord.orderNumber} वितरित केली. बाटली लेजर अद्ययावत केले.`,
                        `ऑर्डर ${ord.orderNumber} वितरित। बोतल लेजर अपडेट किया गया।`,
                        `Order ${ord.orderNumber} delivered. Bottle ledger updated.`
                      )
                    );
                  }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[42px] py-2.5 bg-[#1D352B] dark:bg-[#224738] text-white text-xs font-medium rounded-xl hover:opacity-95 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {tr(lang, 'डिलिव्हरी निश्चित करा व बाटल्या नोंदवा', 'डिलीवरी कन्फर्म करें व बोतलें दर्ज करें', 'Confirm Delivery & Issue Bottles')}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* COD Cash Collection */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Banknote className="w-4 h-4 text-[#92400E] dark:text-[#FCD34D]" />
          <h2 className="text-lg font-semibold text-[#161B18] dark:text-[#ECF1EE]">
            {tr(lang, `रोख वसुली बाकी — COD (${dueCods.length})`, `नकद वसूली बाकी — COD (${dueCods.length})`, `COD Due — Physical Cash Collection (${dueCods.length})`)}
          </h2>
        </div>
        {dueCods.length === 0 ? (
          <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-2xl p-6 text-xs text-[#6A746E] dark:text-[#8FA197]">
            {tr(lang, 'कोणतीही COD रक्कम प्रलंबित नाही.', 'कोई लंबित COD संग्रह नहीं है।', 'No pending COD collections.')}
          </div>
        ) : (
          <div className="overflow-x-auto bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F6] dark:bg-[#192921] text-[#4A544E] dark:text-[#B4C2BA] border-b border-[#E2DED5] dark:border-[#24382E]">
                <tr>
                  <th className="py-3 px-4 font-medium">{tr(lang, 'ऑर्डर क्र.', 'ऑर्डर क्र.', 'Order')}</th>
                  <th className="py-3 px-4 font-medium">{tr(lang, 'ग्राहक', 'ग्राहक', 'Customer')}</th>
                  <th className="py-3 px-4 font-medium text-right">{tr(lang, 'देय रक्कम', 'देय राशि', 'Amount Due')}</th>
                  <th className="py-3 px-4 font-medium">{tr(lang, 'स्थिती', 'स्थिति', 'Status')}</th>
                  <th className="py-3 px-4 font-medium text-right">{tr(lang, 'कृती', 'कार्रवाई', 'Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6] dark:divide-[#1E3128] text-[#161B18] dark:text-[#ECF1EE]">
                {dueCods.map((cod) => (
                  <tr key={cod.id}>
                    <td className="py-3 px-4 font-mono">{cod.orderNumber}</td>
                    <td className="py-3 px-4">{cod.customerName}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">{formatINR(cod.amountDue)}</td>
                    <td className="py-3 px-4 text-[#92400E] dark:text-[#FCD34D] font-medium">{formatStatus(cod.status, lang)}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={async () => {
                          await onConfirmCod(cod);
                          setStatusMsg(
                            tr(
                              lang,
                              `${cod.orderNumber} साठी रोख रक्कम जमा केली. पावती तयार झाली.`,
                              `${cod.orderNumber} के लिए नकद प्राप्त। रसीद तैयार हुई।`,
                              `COD cash collected for ${cod.orderNumber}. Receipt generated.`
                            )
                          );
                        }}
                        className="px-3 py-1.5 bg-[#1D352B] dark:bg-[#224738] text-white rounded-lg text-xs font-medium hover:opacity-95 cursor-pointer"
                      >
                        {t.collectCash}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Empty Bottle Collection */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <RefreshCw className="w-4 h-4 text-[#1D352B] dark:text-[#8FD8B0]" />
          <h2 className="text-lg font-semibold text-[#161B18] dark:text-[#ECF1EE]">
            {tr(lang, `रिकाम्या काचेच्या बाटल्या संकलन (${openReturns.length})`, `खाली कांच की बोतल संग्रह (${openReturns.length})`, `Empty Glass Bottle Pickups (${openReturns.length})`)}
          </h2>
        </div>
        {openReturns.length === 0 ? (
          <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-2xl p-6 text-xs text-[#6A746E] dark:text-[#8FA197]">
            {tr(lang, 'कोणत्याही बाटल्या घेण्याची विनंती प्रलंबित नाही.', 'कोई लंबित बोतल पिकअप नहीं है।', 'No pending bottle return pickups.')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {openReturns.map((ret) => {
              const draft = collectedInputs[ret.id] || {
                collected: ret.requestedQty,
                damaged: 0,
                notes: ''
              };
              return (
                <div key={ret.id} className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-2xl p-5 space-y-3 text-xs">
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#161B18] dark:text-[#ECF1EE]">{ret.customerName}</span>
                    <span className="font-mono text-[#4A544E] dark:text-[#B4C2BA]">{tr(lang, `मागणी: ${ret.requestedQty}`, `अनुरोधित: ${ret.requestedQty}`, `Requested: ${ret.requestedQty}`)}</span>
                  </div>
                  <p className="text-[#4A544E] dark:text-[#B4C2BA]">{ret.address}</p>
                  <div className="grid grid-cols-2 gap-3">
                    <label>
                      <span className="text-[#6A746E] dark:text-[#8FA197] block mb-1">{tr(lang, 'गोळा केलेल्या बाटल्या', 'ली गई बोतलें', 'Collected Qty')}</span>
                      <input
                        type="number"
                        min={0}
                        value={draft.collected}
                        onChange={(e) =>
                          setCollectedInputs((prev) => ({
                            ...prev,
                            [ret.id]: { ...draft, collected: Number(e.target.value) }
                          }))
                        }
                        className="w-full px-2.5 py-2 border border-[#D8D3C8] dark:border-[#2E483C] bg-white dark:bg-[#0F1914] text-[#161B18] dark:text-[#ECF1EE] rounded-lg font-mono"
                      />
                    </label>
                    <label>
                      <span className="text-[#6A746E] dark:text-[#8FA197] block mb-1">{tr(lang, 'फुटलेल्या बाटल्या', 'क्षतिग्रस्त बोतलें', 'Damaged Qty')}</span>
                      <input
                        type="number"
                        min={0}
                        value={draft.damaged}
                        onChange={(e) =>
                          setCollectedInputs((prev) => ({
                            ...prev,
                            [ret.id]: { ...draft, damaged: Number(e.target.value) }
                          }))
                        }
                        className="w-full px-2.5 py-2 border border-[#D8D3C8] dark:border-[#2E483C] bg-white dark:bg-[#0F1914] text-[#161B18] dark:text-[#ECF1EE] rounded-lg font-mono"
                      />
                    </label>
                  </div>
                  <input
                    type="text"
                    value={draft.notes}
                    onChange={(e) =>
                      setCollectedInputs((prev) => ({
                        ...prev,
                        [ret.id]: { ...draft, notes: e.target.value }
                      }))
                    }
                    placeholder={tr(lang, 'बाटलीच्या स्थितीची नोंद (ऐच्छिक)', 'बोतल की स्थिति (वैकल्पिक)', 'Condition remarks (optional)')}
                    className="w-full px-2.5 py-2 border border-[#D8D3C8] dark:border-[#2E483C] bg-white dark:bg-[#0F1914] text-[#161B18] dark:text-[#ECF1EE] rounded-lg"
                  />
                  <button
                    onClick={async () => {
                      await onRecordBottleCollection(ret.id, draft.collected, draft.damaged, draft.notes);
                      setStatusMsg(
                        tr(
                          lang,
                          `${draft.collected} बाटल्या तपासणीसाठी नोंदवल्या (मंजुरीपूर्वी परतावा दिला जात नाही).`,
                          `${draft.collected} बोतलें जांच हेतु दर्ज की गईं (अनुमोदन से पहले रिफंड नहीं)।`,
                          `Recorded ${draft.collected} collected bottles for admin inspection (no refund issued before approval).`
                        )
                      );
                    }}
                    className="w-full min-h-[42px] py-2 bg-[#1D352B] dark:bg-[#224738] text-white rounded-xl font-medium hover:opacity-95 cursor-pointer"
                  >
                    {t.collectBottles} → {tr(lang, 'तपासणीसाठी पाठवा', 'जांच हेतु भेजें', 'Send to Inspection')}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
