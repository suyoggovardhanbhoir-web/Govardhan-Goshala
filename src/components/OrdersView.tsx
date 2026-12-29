import React from 'react';
import { FileText, MessageCircle } from 'lucide-react';
import { BusinessSettings, InvoiceRecord, LangCode, OrderRecord } from '../lib/types';
import { formatINR, formatPaymentMethod, formatStatus, tr, TRANSLATIONS } from '../lib/i18n';
import { buildOrderBillMessage, buildWhatsAppShareUrl, buildWhatsAppUrl } from '../lib/whatsapp';

interface Props {
  lang: LangCode;
  settings: BusinessSettings;
  orders: OrderRecord[];
  invoices: InvoiceRecord[];
  user: { uid: string; email: string | null; displayName: string | null } | null;
  onSignIn: () => Promise<void>;
  onViewInvoice: (invoice: InvoiceRecord) => void;
}

export const OrdersView: React.FC<Props> = ({ lang, settings, orders, invoices, onViewInvoice }) => {
  const t = TRANSLATIONS[lang];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#161B18] dark:text-[#ECF1EE] tracking-tight">
          {t.navOrders}
        </h1>
        <p className="text-xs sm:text-sm text-[#4A544E] dark:text-[#A9B7AF] mt-1">
          {tr(
            lang,
            'निश्चित झालेल्या ऑर्डरची मूळ किंमत कायमस्वरूपी सुरक्षित ठेवली जाते.',
            'कन्फर्म किए गए ऑर्डर की मूल कीमत स्थायी रूप से सुरक्षित रहती है।',
            'Confirmed orders retain their original price snapshot permanently.'
          )}
        </p>
      </div>

      {orders.length === 0 ? (
        <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-2xl p-10 text-center text-sm text-[#6A746E] dark:text-[#8FA197]">
          {tr(lang, 'तुम्ही अद्याप कोणतीही ऑर्डर केलेली नाही.', 'आपने अभी तक कोई ऑर्डर नहीं दिया है।', 'You have not placed any orders yet.')}
        </div>
      ) : (
        <>
          {/* Mobile App-Style Order Cards */}
          <div className="md:hidden space-y-3">
            {orders.map((ord) => {
              const inv = invoices.find((i) => i.orderId === ord.id);
              const msg = buildOrderBillMessage(ord, settings, lang);
              const waUrl = buildWhatsAppUrl(ord.customerPhone, msg) || buildWhatsAppShareUrl(msg);
              const paid = ord.paymentStatus === 'PAID' || ord.paymentStatus === 'COD_COLLECTED';
              const failed = ord.paymentStatus === 'FAILED';
              return (
                <article
                  key={ord.id}
                  className="bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-2xl p-4 space-y-3 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-sm font-semibold text-[#161B18] dark:text-[#ECF1EE]">{ord.orderNumber}</p>
                      <p className="text-xs font-medium text-[#161B18] dark:text-[#E2DED5] mt-0.5">
                        {ord.customerName}
                        {ord.customerPhone ? <span className="font-mono text-[11px] text-[#163828] dark:text-[#8FD8B0] ml-1.5">· {ord.customerPhone}</span> : null}
                      </p>
                      <p className="text-[11px] text-[#6A746E] dark:text-[#8FA197] mt-0.5">
                        {formatPaymentMethod(ord.paymentMethod, lang)} ·{' '}
                        <span className={paid ? 'text-[#166534] dark:text-[#6EE7B7] font-medium' : failed ? 'text-[#991B1B] dark:text-[#FCA5A5] font-medium' : 'text-[#92400E] dark:text-[#FCD34D] font-medium'}>
                          {formatStatus(ord.paymentStatus, lang)}
                        </span>
                      </p>
                    </div>
                    <p className="font-mono text-base font-semibold tabular-nums text-[#163828] dark:text-[#8FD8B0]">
                      {formatINR(ord.finalPayable)}
                    </p>
                  </div>

                  <p className="text-xs text-[#4A544E] dark:text-[#BAC7C0] leading-relaxed">
                    {ord.itemSummary} · {ord.packagingSummary}
                  </p>

                  <div className="flex items-center justify-between text-[11px] text-[#6A746E] dark:text-[#8FA197] pt-2 border-t border-[#EFECE6] dark:border-[#1E3128]">
                    <span>{t.depositLabel}: <strong className="font-mono text-[#92400E] dark:text-[#FCD34D]">{formatINR(ord.bottleDeposits)}</strong></span>
                    <span>{formatStatus(ord.deliveryStatus, lang)}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {inv ? (
                      <button
                        type="button"
                        onClick={() => onViewInvoice(inv)}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-[#D4CBB4] dark:border-[#2E483C] text-xs font-medium text-[#163828] dark:text-[#8FD8B0] hover:bg-[#F5F1E6] dark:hover:bg-[#1B2D24] cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" /> {t.downloadInvoice}
                      </button>
                    ) : (
                      <span className="inline-flex items-center justify-center min-h-[40px] text-xs text-[#6A746E] dark:text-[#8FA197]">—</span>
                    )}
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-[#15803D] text-white text-xs font-semibold hover:bg-[#166534] transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      {tr(lang, 'WhatsApp बिल', 'WhatsApp बिल', 'WhatsApp Bill')}
                    </a>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F6] dark:bg-[#192921] text-[#4A544E] dark:text-[#B4C2BA] border-b border-[#E2DED5] dark:border-[#24382E]">
                <tr>
                  <th className="py-3 px-4 font-medium">{tr(lang, 'ऑर्डर क्र.', 'ऑर्डर क्र.', 'Order')}</th>
                  <th className="py-3 px-4 font-medium">{tr(lang, 'नाव व मोबाईल', 'नाम व मोबाइल', 'Customer & Mobile')}</th>
                  <th className="py-3 px-4 font-medium">{tr(lang, 'उत्पादने व पॅकिंग', 'उत्पाद व पैकिंग', 'Items & Packaging')}</th>
                  <th className="py-3 px-4 font-medium text-right">{tr(lang, 'उपएकूण', 'उपयोग', 'Subtotal')}</th>
                  <th className="py-3 px-4 font-medium text-right">{t.depositLabel}</th>
                  <th className="py-3 px-4 font-medium text-right">{tr(lang, 'एकूण रक्कम', 'कुल राशि', 'Final')}</th>
                  <th className="py-3 px-4 font-medium">{tr(lang, 'पेमेंट स्थिती', 'भुगतान स्थिति', 'Payment Status')}</th>
                  <th className="py-3 px-4 font-medium">{tr(lang, 'डिलिव्हरी', 'डिलीवरी', 'Delivery')}</th>
                  <th className="py-3 px-4 font-medium text-right">{tr(lang, 'पावती व WhatsApp', 'रसीद व WhatsApp', 'Invoice & WhatsApp')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6] dark:divide-[#1E3128]">
                {orders.map((ord) => {
                  const inv = invoices.find((i) => i.orderId === ord.id);
                  const msg = buildOrderBillMessage(ord, settings, lang);
                  const waUrl = buildWhatsAppUrl(ord.customerPhone, msg) || buildWhatsAppShareUrl(msg);
                  return (
                    <tr key={ord.id} className="hover:bg-[#FAF9F6] dark:hover:bg-[#1A2A22]">
                      <td className="py-3 px-4 font-mono font-medium text-[#161B18] dark:text-[#ECF1EE]">{ord.orderNumber}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-medium text-[#161B18] dark:text-[#ECF1EE]">{ord.customerName}</p>
                        {ord.customerPhone && (
                          <p className="font-mono text-[11px] text-[#163828] dark:text-[#8FD8B0]">{ord.customerPhone}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#4A544E] dark:text-[#B4C2BA] max-w-[260px] truncate">{ord.itemSummary} · {ord.packagingSummary}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#161B18] dark:text-[#ECF1EE]">{formatINR(ord.productSubtotal)}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#92400E] dark:text-[#FCD34D]">{formatINR(ord.bottleDeposits)}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#161B18] dark:text-[#ECF1EE]">{formatINR(ord.finalPayable)}</td>
                      <td className="py-3 px-4 text-[11px]">
                        <span className={ord.paymentStatus === 'PAID' || ord.paymentStatus === 'COD_COLLECTED' ? 'text-[#166534] dark:text-[#6EE7B7] font-medium' : ord.paymentStatus === 'FAILED' ? 'text-[#991B1B] dark:text-[#FCA5A5] font-medium' : 'text-[#92400E] dark:text-[#FCD34D] font-medium'}>
                          {formatPaymentMethod(ord.paymentMethod, lang)} · {formatStatus(ord.paymentStatus, lang)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[11px] text-[#4A544E] dark:text-[#B4C2BA]">{formatStatus(ord.deliveryStatus, lang)}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {inv && (
                            <button
                              onClick={() => onViewInvoice(inv)}
                              className="inline-flex items-center gap-1 text-[#1D352B] dark:text-[#8FD8B0] font-medium hover:underline cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" /> {t.downloadInvoice}
                            </button>
                          )}
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#15803D] text-white text-[11px] font-semibold hover:bg-[#166534] transition-colors whitespace-nowrap"
                          >
                            <MessageCircle className="w-3 h-3" />
                            WhatsApp
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
