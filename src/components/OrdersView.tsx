import React from 'react';
import { FileText } from 'lucide-react';
import { InvoiceRecord, LangCode, OrderRecord } from '../lib/types';
import { formatINR, formatPaymentMethod, formatStatus, tr, TRANSLATIONS } from '../lib/i18n';

interface Props {
  lang: LangCode;
  orders: OrderRecord[];
  invoices: InvoiceRecord[];
  user: { uid: string; email: string | null; displayName: string | null } | null;
  onSignIn: () => Promise<void>;
  onViewInvoice: (invoice: InvoiceRecord) => void;
}

export const OrdersView: React.FC<Props> = ({ lang, orders, invoices, user, onSignIn, onViewInvoice }) => {
  const t = TRANSLATIONS[lang];

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#161B18] mb-3">{t.navOrders}</h1>
        <p className="text-sm text-[#4A544E] mb-6">{t.signInRequired}</p>
        <button onClick={onSignIn} className="px-6 py-3 bg-[#1D352B] text-white text-sm font-medium rounded-lg cursor-pointer">
          {t.signIn}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#161B18] tracking-tight">{t.navOrders}</h1>
        <p className="text-sm text-[#4A544E] mt-1">
          {tr(
            lang,
            'निश्चित झालेल्या ऑर्डरची मूळ किंमत कायमस्वरूपी सुरक्षित ठेवली जाते.',
            'कन्फर्म किए गए ऑर्डर की मूल कीमत स्थायी रूप से सुरक्षित रहती है।',
            'Confirmed orders retain their original price snapshot permanently.'
          )}
        </p>
      </div>

      {orders.length === 0 ? (
        <div className="bg-white border border-[#E2DED5] rounded-xl p-10 text-center text-sm text-[#6A746E]">
          {tr(lang, 'तुम्ही अद्याप कोणतीही ऑर्डर केलेली नाही.', 'आपने अभी तक कोई ऑर्डर नहीं दिया है।', 'You have not placed any orders yet.')}
        </div>
      ) : (
        <div className="overflow-x-auto bg-white border border-[#E2DED5] rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F8F6] text-[#4A544E] border-b border-[#E2DED5]">
              <tr>
                <th className="py-3 px-4 font-medium">{tr(lang, 'ऑर्डर क्र.', 'ऑर्डर क्र.', 'Order')}</th>
                <th className="py-3 px-4 font-medium">{tr(lang, 'उत्पादने व पॅकिंग', 'उत्पाद व पैकिंग', 'Items & Packaging')}</th>
                <th className="py-3 px-4 font-medium text-right">{tr(lang, 'उपएकूण', 'उपयोग', 'Subtotal')}</th>
                <th className="py-3 px-4 font-medium text-right">{t.depositLabel}</th>
                <th className="py-3 px-4 font-medium text-right">{tr(lang, 'एकूण रक्कम', 'कुल राशि', 'Final')}</th>
                <th className="py-3 px-4 font-medium">{tr(lang, 'पेमेंट स्थिती', 'भुगतान स्थिति', 'Payment Status')}</th>
                <th className="py-3 px-4 font-medium">{tr(lang, 'डिलिव्हरी', 'डिलीवरी', 'Delivery')}</th>
                <th className="py-3 px-4 font-medium text-right">{tr(lang, 'पावती', 'रसीद', 'Invoice')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6]">
              {orders.map((ord) => {
                const inv = invoices.find((i) => i.orderId === ord.id);
                return (
                  <tr key={ord.id} className="hover:bg-[#FAF9F6]">
                    <td className="py-3 px-4 font-mono font-medium text-[#161B18]">{ord.orderNumber}</td>
                    <td className="py-3 px-4 text-[#4A544E] max-w-[260px] truncate">{ord.itemSummary} · {ord.packagingSummary}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatINR(ord.productSubtotal)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#92400E]">{formatINR(ord.bottleDeposits)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#161B18]">{formatINR(ord.finalPayable)}</td>
                    <td className="py-3 px-4 text-[11px]">
                      <span className={ord.paymentStatus === 'PAID' || ord.paymentStatus === 'COD_COLLECTED' ? 'text-[#166534] font-medium' : ord.paymentStatus === 'FAILED' ? 'text-[#991B1B] font-medium' : 'text-[#92400E] font-medium'}>
                        {formatPaymentMethod(ord.paymentMethod, lang)} · {formatStatus(ord.paymentStatus, lang)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[11px]">{formatStatus(ord.deliveryStatus, lang)}</td>
                    <td className="py-3 px-4 text-right">
                      {inv ? (
                        <button
                          onClick={() => onViewInvoice(inv)}
                          className="inline-flex items-center gap-1 text-[#1D352B] font-medium hover:underline cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" /> {t.downloadInvoice}
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
