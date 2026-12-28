import React from 'react';
import { Printer, X } from 'lucide-react';
import { InvoiceRecord, LangCode } from '../lib/types';
import { formatINR, formatPaymentMethod, formatStatus, tr, TRANSLATIONS } from '../lib/i18n';

interface Props {
  lang: LangCode;
  invoice: InvoiceRecord | null;
  onClose: () => void;
}

export const InvoiceModal: React.FC<Props> = ({ lang, invoice, onClose }) => {
  if (!invoice) return null;
  const t = TRANSLATIONS[lang];

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white border border-[#E2DED5] rounded-xl max-w-lg w-full p-6 sm:p-8 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between border-b border-[#E2DED5] pb-4 mb-5">
          <div>
            <p className="font-display text-xl font-semibold text-[#1D352B]">{t.brand}</p>
            <p className="text-xs text-[#6A746E]">{tr(lang, 'गीर गाय शुद्ध दूध · महाराष्ट्र, भारत', 'गिर गाय शुद्ध दूध · महाराष्ट्र, भारत', 'Pure Gir Cow Dairy · Maharashtra, India')}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#4A544E] hover:text-[#161B18] no-print cursor-pointer"
            aria-label={tr(lang, 'पावती बंद करा', 'रसीद बंद करें', 'Close invoice')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 text-xs mb-6">
          <div>
            <p className="text-[#6A746E]">{tr(lang, 'पावती क्र.', 'रसीद क्र.', 'Invoice No.')}</p>
            <p className="font-mono font-semibold text-[#161B18] mt-0.5">{invoice.invoiceNumber}</p>
          </div>
          <div className="text-right">
            <p className="text-[#6A746E]">{tr(lang, 'तारीख', 'तिथि', 'Issued Date')}</p>
            <p className="font-mono text-[#161B18] mt-0.5">
              {new Date(invoice.issuedAt).toLocaleDateString(lang === 'mr' ? 'mr-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN', {
                timeZone: 'Asia/Kolkata',
                day: '2-digit',
                month: 'short',
                year: 'numeric'
              })}
            </p>
          </div>
          <div>
            <p className="text-[#6A746E]">{tr(lang, 'ग्राहक', 'ग्राहक', 'Customer')}</p>
            <p className="font-medium text-[#161B18] mt-0.5">{invoice.customerName}</p>
          </div>
          <div className="text-right">
            <p className="text-[#6A746E]">{tr(lang, 'पेमेंट स्थिती', 'भुगतान स्थिति', 'Payment Status')}</p>
            <p className="font-semibold text-[#1D352B] mt-0.5">
              {formatPaymentMethod(invoice.paymentMethod, lang)} · {formatStatus(invoice.paymentStatus, lang)}
            </p>
          </div>
        </div>

        <div className="border-t border-b border-[#E2DED5] py-4 space-y-2.5 text-sm">
          <div className="flex justify-between">
            <span className="text-[#4A544E]">{t.productPrice}</span>
            <span className="font-mono tabular-nums">{formatINR(invoice.productSubtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#4A544E]">{t.packagingCharges}</span>
            <span className="font-mono tabular-nums">{formatINR(invoice.packagingCharges)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#4A544E]">{t.deliveryCharges}</span>
            <span className="font-mono tabular-nums">{formatINR(invoice.deliveryCharges)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#4A544E]">{t.taxes}</span>
            <span className="font-mono tabular-nums">{formatINR(invoice.taxes)}</span>
          </div>
          <div className="flex justify-between text-[#166534]">
            <span>{t.discount}</span>
            <span className="font-mono tabular-nums">-{formatINR(invoice.discount)}</span>
          </div>
          <div className="pt-2 border-t border-dashed border-[#D8D3C8] flex justify-between text-[#92400E]">
            <span>{tr(lang, 'काचेची बाटली अनामत (उत्पन्नापासून वेगळी)', 'कांच की बोतल जमा (राजस्व से अलग)', 'Refundable Glass Bottle Deposit (Excluded from Revenue)')}</span>
            <span className="font-mono tabular-nums">{formatINR(invoice.bottleDeposits)}</span>
          </div>
          {invoice.walletCreditApplied > 0 && (
            <div className="flex justify-between text-[#166534]">
              <span>{t.walletCredit}</span>
              <span className="font-mono tabular-nums">-{formatINR(invoice.walletCreditApplied)}</span>
            </div>
          )}
        </div>

        <div className="flex justify-between items-center pt-4 mb-6">
          <span className="text-base font-semibold text-[#161B18]">{t.finalPayable}</span>
          <span className="font-mono text-xl font-semibold tabular-nums text-[#1D352B]">
            {formatINR(invoice.finalPayable)}
          </span>
        </div>

        <p className="text-xs text-[#6A746E] mb-6">
          {tr(
            lang,
            'टीप: बाटलीची अनामत रक्कम ग्राहक बाटली लेजरमध्ये स्वतंत्रपणे नोंदवली जाते आणि तपासणीनंतरच जमा होते. निश्चित केलेल्या पावत्या कायमस्वरूपी अपरिवर्तनीय राहतात.',
            'नोट: बोतल जमा राशि ग्राहक बोतल लेजर में अलग दर्ज होती है और जांच के बाद क्रेडिट की जाती है। कन्फर्म रसीदें स्थायी रहती हैं।',
            'Note: Bottle deposits are tracked separately in the Customer Bottle Ledger and credited after empty bottle inspection. Confirmed invoices are immutable.'
          )}
        </p>

        <div className="flex justify-end gap-3 no-print">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-[#4A544E] border border-[#D8D3C8] rounded-lg hover:bg-[#F3F1EC] cursor-pointer"
          >
            {tr(lang, 'बंद करा', 'बंद करें', 'Close')}
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-[#1D352B] rounded-lg hover:bg-[#274639] cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            {tr(lang, 'प्रिंट / PDF जतन करा', 'प्रिंट / PDF सहेजें', 'Print / Save PDF')}
          </button>
        </div>
      </div>
    </div>
  );
};
