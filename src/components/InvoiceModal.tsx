import React from 'react';
import { MessageCircle, Printer, X } from 'lucide-react';
import { BusinessSettings, InvoiceRecord, LangCode } from '../lib/types';
import { formatINR, formatPaymentMethod, formatStatus, tr, TRANSLATIONS } from '../lib/i18n';
import { buildInvoiceWhatsAppMessage, buildWhatsAppShareUrl, buildWhatsAppUrl } from '../lib/whatsapp';

interface Props {
  lang: LangCode;
  settings: BusinessSettings;
  customerPhone?: string;
  invoice: InvoiceRecord | null;
  onClose: () => void;
}

export const InvoiceModal: React.FC<Props> = ({ lang, settings, customerPhone, invoice, onClose }) => {
  if (!invoice) return null;
  const t = TRANSLATIONS[lang];
  const waMessage = buildInvoiceWhatsAppMessage(invoice, settings, lang);
  const waUrl = buildWhatsAppUrl(customerPhone, waMessage) || buildWhatsAppShareUrl(waMessage);

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4">
      <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-t-3xl sm:rounded-2xl max-w-lg w-full p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto pb-safe">
        <div className="sm:hidden w-10 h-1.5 bg-[#D4CBB4] dark:bg-[#2F4A3D] rounded-full mx-auto -mt-2 mb-4 no-print" />
        <div className="flex items-start justify-between border-b border-[#E2DED5] dark:border-[#24382E] pb-4 mb-5">
          <div>
            <p className="font-display text-xl font-semibold text-[#1D352B] dark:text-[#8FD8B0]">{t.brand}</p>
            <p className="text-xs text-[#6A746E] dark:text-[#8FA197]">{tr(lang, 'गीर गाय शुद्ध दूध · महाराष्ट्र, भारत', 'गिर गाय शुद्ध दूध · महाराष्ट्र, भारत', 'Pure Gir Cow Dairy · Maharashtra, India')}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#4A544E] dark:text-[#B4C2BA] hover:text-[#161B18] dark:hover:text-white no-print cursor-pointer"
            aria-label={tr(lang, 'पावती बंद करा', 'रसीद बंद करें', 'Close invoice')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 text-xs mb-6">
          <div>
            <p className="text-[#6A746E] dark:text-[#8FA197]">{tr(lang, 'पावती क्र.', 'रसीद क्र.', 'Invoice No.')}</p>
            <p className="font-mono font-semibold text-[#161B18] dark:text-[#ECF1EE] mt-0.5">{invoice.invoiceNumber}</p>
          </div>
          <div className="text-right">
            <p className="text-[#6A746E] dark:text-[#8FA197]">{tr(lang, 'तारीख', 'तिथि', 'Issued Date')}</p>
            <p className="font-mono text-[#161B18] dark:text-[#ECF1EE] mt-0.5">
              {new Date(invoice.issuedAt).toLocaleDateString(lang === 'mr' ? 'mr-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN', {
                timeZone: 'Asia/Kolkata',
                day: '2-digit',
                month: 'short',
                year: 'numeric'
              })}
            </p>
          </div>
          <div>
            <p className="text-[#6A746E] dark:text-[#8FA197]">{tr(lang, 'ग्राहक', 'ग्राहक', 'Customer')}</p>
            <p className="font-medium text-[#161B18] dark:text-[#ECF1EE] mt-0.5">{invoice.customerName}</p>
          </div>
          <div className="text-right">
            <p className="text-[#6A746E] dark:text-[#8FA197]">{tr(lang, 'पेमेंट स्थिती', 'भुगतान स्थिति', 'Payment Status')}</p>
            <p className="font-semibold text-[#1D352B] dark:text-[#8FD8B0] mt-0.5">
              {formatPaymentMethod(invoice.paymentMethod, lang)} · {formatStatus(invoice.paymentStatus, lang)}
            </p>
          </div>
        </div>

        <div className="border-t border-b border-[#E2DED5] dark:border-[#24382E] py-4 space-y-2.5 text-sm text-[#161B18] dark:text-[#ECF1EE]">
          <div className="flex justify-between">
            <span className="text-[#4A544E] dark:text-[#B4C2BA]">{t.productPrice}</span>
            <span className="font-mono tabular-nums">{formatINR(invoice.productSubtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#4A544E] dark:text-[#B4C2BA]">{t.packagingCharges}</span>
            <span className="font-mono tabular-nums">{formatINR(invoice.packagingCharges)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#4A544E] dark:text-[#B4C2BA]">{t.deliveryCharges}</span>
            <span className="font-mono tabular-nums">{formatINR(invoice.deliveryCharges)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#4A544E] dark:text-[#B4C2BA]">{t.taxes}</span>
            <span className="font-mono tabular-nums">{formatINR(invoice.taxes)}</span>
          </div>
          <div className="flex justify-between text-[#166534] dark:text-[#6EE7B7]">
            <span>{t.discount}</span>
            <span className="font-mono tabular-nums">-{formatINR(invoice.discount)}</span>
          </div>
          <div className="pt-2 border-t border-dashed border-[#D8D3C8] dark:border-[#2E483C] flex justify-between text-[#92400E] dark:text-[#FCD34D]">
            <span>{tr(lang, 'काचेची बाटली अनामत (उत्पन्नापासून वेगळी)', 'कांच की बोतल जमा (राजस्व से अलग)', 'Refundable Glass Bottle Deposit (Excluded from Revenue)')}</span>
            <span className="font-mono tabular-nums">{formatINR(invoice.bottleDeposits)}</span>
          </div>
          {invoice.walletCreditApplied > 0 && (
            <div className="flex justify-between text-[#166534] dark:text-[#6EE7B7]">
              <span>{t.walletCredit}</span>
              <span className="font-mono tabular-nums">-{formatINR(invoice.walletCreditApplied)}</span>
            </div>
          )}
        </div>

        <div className="flex justify-between items-center pt-4 mb-6">
          <span className="text-base font-semibold text-[#161B18] dark:text-[#ECF1EE]">{t.finalPayable}</span>
          <span className="font-mono text-xl font-semibold tabular-nums text-[#1D352B] dark:text-[#8FD8B0]">
            {formatINR(invoice.finalPayable)}
          </span>
        </div>

        <p className="text-xs text-[#6A746E] dark:text-[#8FA197] mb-6">
          {tr(
            lang,
            'टीप: बाटलीची अनामत रक्कम ग्राहक बाटली लेजरमध्ये स्वतंत्रपणे नोंदवली जाते आणि तपासणीनंतरच जमा होते. निश्चित केलेल्या पावत्या कायमस्वरूपी अपरिवर्तनीय राहतात.',
            'नोट: बोतल जमा राशि ग्राहक बोतल लेजर में अलग दर्ज होती है और जांच के बाद क्रेडिट की जाती है। कन्फर्म रसीदें स्थायी रहती हैं।',
            'Note: Bottle deposits are tracked separately in the Customer Bottle Ledger and credited after empty bottle inspection. Confirmed invoices are immutable.'
          )}
        </p>

        <div className="flex flex-wrap justify-end gap-2.5 no-print">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-sm text-[#4A544E] dark:text-[#B4C2BA] border border-[#D8D3C8] dark:border-[#2E483C] rounded-xl hover:bg-[#F3F1EC] dark:hover:bg-[#1B2D24] cursor-pointer"
          >
            {tr(lang, 'बंद करा', 'बंद करें', 'Close')}
          </button>
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#15803D] rounded-xl hover:bg-[#166534] transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" />
            {tr(lang, 'WhatsApp वर पाठवा', 'WhatsApp पर भेजें', 'Send on WhatsApp')}
          </a>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1D352B] dark:bg-[#224738] rounded-xl hover:bg-[#274639] cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            {tr(lang, 'प्रिंट / PDF', 'प्रिंट / PDF', 'Print / PDF')}
          </button>
        </div>
      </div>
    </div>
  );
};
