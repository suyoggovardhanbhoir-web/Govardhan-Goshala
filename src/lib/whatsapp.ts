import {
  BusinessSettings,
  CouponRecord,
  CustomerRecord,
  InvoiceRecord,
  LangCode,
  OrderRecord,
  Product
} from './types';
import { formatINR, formatPackaging, formatPaymentMethod, formatStatus, getLocalizedName } from './i18n';

/**
 * Strips non-digits and normalizes Indian phone numbers to `91XXXXXXXXXX`.
 * Returns '' if invalid (fewer than 10 digits or more than 15 digits).
 */
export function normalizeIndianPhone(raw: string | undefined | null): string {
  if (!raw) return '';
  const digits = String(raw).replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  if (digits.length >= 10 && digits.length <= 15) return digits;
  return '';
}

/**
 * Last 10 digits key for deduplicating phone numbers across orders, leads & customers.
 */
export function phoneKey10(raw: string | undefined | null): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length < 10) return '';
  return digits.slice(-10);
}

/**
 * Builds a strictly sanitized https://wa.me/... URL.
 * Always encodes message text and blocks any non-digit phone injection.
 */
export function buildWhatsAppUrl(phone: string | undefined | null, message: string): string | null {
  const normalized = normalizeIndianPhone(phone);
  if (!normalized) return null;
  const safeText = encodeURIComponent(String(message || '').slice(0, 3500));
  return `https://wa.me/${normalized}?text=${safeText}`;
}

/**
 * Builds a share-only WhatsApp link (lets user pick a contact in WhatsApp if phone wasn't entered).
 */
export function buildWhatsAppShareUrl(message: string): string {
  const safeText = encodeURIComponent(String(message || '').slice(0, 3500));
  return `https://wa.me/?text=${safeText}`;
}

export function buildOrderBillMessage(
  order: OrderRecord,
  settings: BusinessSettings,
  lang: LangCode
): string {
  const dateStr = new Date(order.createdAt).toLocaleString(
    lang === 'mr' ? 'mr-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN',
    { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }
  );

  const brand = lang === 'en' ? 'Mauli Govardhan Goshala' : lang === 'hi' ? 'माऊली गोवर्धन गोशाला' : 'माऊली गोवर्धन गोशाळा';
  const tagline = lang === 'mr'
    ? (settings.taglineMr || 'शुद्धतेची परंपरा, विश्वासाची चव!')
    : lang === 'hi'
    ? (settings.taglineHi || 'शुद्धता की परंपरा, विश्वास का स्वाद!')
    : (settings.taglineEn || 'Pure Gir Cow Dairy Products');

  const isSubscriberBill = order.billingMode === 'ADD_TO_BILL' || order.customerType === 'REGULAR';
  const itemLines = order.items && order.items.length > 0
    ? order.items.map((it) => {
        const pkg = formatPackaging(it.packagingType, lang);
        const depNote = it.bottleDeposit > 0 ? ` (+${formatINR(it.bottleDeposit)} डिपॉझिट)` : '';
        return `• ${it.productName} × ${it.quantity} (${pkg}) — ${formatINR(it.lineTotal)}${depNote}`;
      }).join('\n')
    : `• ${order.itemSummary}`;

  if (lang === 'en') {
    return [
      `*${brand}*`,
      `_${tagline}_`,
      `------------------------`,
      `Bill / Order No: *${order.orderNumber}*`,
      `Date: ${dateStr}`,
      `Customer: *${order.customerName}* (${isSubscriberBill ? 'Subscriber - Added to Monthly Bill' : 'Random Customer'})`,
      order.address ? `Address: ${order.address}${order.pincode ? ` - ${order.pincode}` : ''}` : '',
      `------------------------`,
      `*Items:*`,
      itemLines,
      `------------------------`,
      `Subtotal: ${formatINR(order.productSubtotal)}`,
      order.packagingCharges > 0 ? `Packaging: ${formatINR(order.packagingCharges)}` : '',
      order.bottleDeposits > 0 ? `Bottle Deposit (Refundable): ${formatINR(order.bottleDeposits)}` : '',
      order.deliveryCharges > 0 ? `Delivery: ${formatINR(order.deliveryCharges)}` : '',
      order.taxes > 0 ? `Taxes: ${formatINR(order.taxes)}` : '',
      order.discount > 0 ? `Discount: -${formatINR(order.discount)}` : '',
      order.walletCreditApplied > 0 ? `Wallet Credit: -${formatINR(order.walletCreditApplied)}` : '',
      `*Total Payable: ${formatINR(order.finalPayable)}*`,
      `Payment: ${isSubscriberBill ? 'Added to Monthly Billing' : `${formatPaymentMethod(order.paymentMethod, lang)} (${formatStatus(order.paymentStatus, lang)})`}`,
      `------------------------`,
      `Thank you for supporting pure Desi Gir Cow dairy!`,
      settings.contactPhone ? `Support: ${settings.contactPhone}` : ''
    ].filter(Boolean).join('\n');
  }

  if (lang === 'hi') {
    return [
      `*${brand}*`,
      `_${tagline}_`,
      `------------------------`,
      `बिल / ऑर्डर क्र.: *${order.orderNumber}*`,
      `दिनांक: ${dateStr}`,
      `ग्राहक: *${order.customerName}* (${isSubscriberBill ? 'सब्सक्राइबर — मासिक बिल में जोड़ा गया' : 'रैंडम ग्राहक'})`,
      order.address ? `पता: ${order.address}${order.pincode ? ` - ${order.pincode}` : ''}` : '',
      `------------------------`,
      `*उत्पाद विवरण:*`,
      itemLines,
      `------------------------`,
      `वस्तु कुल: ${formatINR(order.productSubtotal)}`,
      order.packagingCharges > 0 ? `पैकिंग शुल्क: ${formatINR(order.packagingCharges)}` : '',
      order.bottleDeposits > 0 ? `बोतल जमा (रिफंडेबल): ${formatINR(order.bottleDeposits)}` : '',
      order.deliveryCharges > 0 ? `डिलीवरी शुल्क: ${formatINR(order.deliveryCharges)}` : '',
      order.taxes > 0 ? `टैक्स: ${formatINR(order.taxes)}` : '',
      order.discount > 0 ? `छूट: -${formatINR(order.discount)}` : '',
      order.walletCreditApplied > 0 ? `वॉलेट क्रेडिट: -${formatINR(order.walletCreditApplied)}` : '',
      `*कुल देय राशि: ${formatINR(order.finalPayable)}*`,
      `भुगतान: ${isSubscriberBill ? 'मासिक बिलिंग में जोड़ा गया' : `${formatPaymentMethod(order.paymentMethod, lang)} (${formatStatus(order.paymentStatus, lang)})`}`,
      `------------------------`,
      `माऊली गोवर्धन गोशाला से खरीदारी करने के लिए धन्यवाद!`,
      settings.contactPhone ? `संपर्क: ${settings.contactPhone}` : ''
    ].filter(Boolean).join('\n');
  }

  // Marathi default
  return [
    `*${brand}*`,
    `_${tagline}_`,
    `------------------------`,
    `बिल / ऑर्डर क्र.: *${order.orderNumber}*`,
    `तारीख: ${dateStr}`,
    `ग्राहक: *${order.customerName}* (${isSubscriberBill ? 'सबस्क्रायबर — मासिक बिलिंगमध्ये जमा' : 'रँडम ग्राहक'})`,
    order.address ? `पत्ता: ${order.address}${order.pincode ? ` - ${order.pincode}` : ''}` : '',
    `------------------------`,
    `*तपशील:*`,
    itemLines,
    `------------------------`,
    `वस्तूंची रक्कम: ${formatINR(order.productSubtotal)}`,
    order.packagingCharges > 0 ? `पॅकिंग शुल्क: ${formatINR(order.packagingCharges)}` : '',
    order.bottleDeposits > 0 ? `बाटली अनामत (परतावा योग्य): ${formatINR(order.bottleDeposits)}` : '',
    order.deliveryCharges > 0 ? `डिलिव्हरी शुल्क: ${formatINR(order.deliveryCharges)}` : '',
    order.taxes > 0 ? `कर: ${formatINR(order.taxes)}` : '',
    order.discount > 0 ? `सवलत: -${formatINR(order.discount)}` : '',
    order.walletCreditApplied > 0 ? `वॉलेट क्रेडिट: -${formatINR(order.walletCreditApplied)}` : '',
    `*एकूण देय रक्कम: ${formatINR(order.finalPayable)}*`,
    `पेमेंट: ${isSubscriberBill ? 'मासिक बिलिंगमध्ये जमा' : `${formatPaymentMethod(order.paymentMethod, lang)} (${formatStatus(order.paymentStatus, lang)})`}`,
    `------------------------`,
    `माऊली गोवर्धन गोशाळेतून शुद्ध गीर गायीचे उत्पादन खरेदी केल्याबद्दल धन्यवाद!`,
    settings.contactPhone ? `संपर्क: ${settings.contactPhone}` : ''
  ].filter(Boolean).join('\n');
}

export function buildInvoiceWhatsAppMessage(
  invoice: InvoiceRecord,
  settings: BusinessSettings,
  lang: LangCode
): string {
  const brand = lang === 'en' ? 'Mauli Govardhan Goshala' : lang === 'hi' ? 'माऊली गोवर्धन गोशाला' : 'माऊली गोवर्धन गोशाळा';
  const dateStr = new Date(invoice.issuedAt).toLocaleDateString(
    lang === 'mr' ? 'mr-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN',
    { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' }
  );

  return [
    `*${brand}*`,
    lang === 'en' ? `Invoice: *${invoice.invoiceNumber}*` : lang === 'hi' ? `रसीद क्र.: *${invoice.invoiceNumber}*` : `पावती क्र.: *${invoice.invoiceNumber}*`,
    lang === 'en' ? `Date: ${dateStr}` : lang === 'hi' ? `दिनांक: ${dateStr}` : `तारीख: ${dateStr}`,
    lang === 'en' ? `Customer: *${invoice.customerName}*` : `ग्राहक: *${invoice.customerName}*`,
    `------------------------`,
    `${lang === 'en' ? 'Product Total' : lang === 'hi' ? 'उत्पाद कुल' : 'वस्तूंची किंमत'}: ${formatINR(invoice.productSubtotal)}`,
    invoice.packagingCharges > 0 ? `${lang === 'en' ? 'Packaging' : 'पॅकिंग'}: ${formatINR(invoice.packagingCharges)}` : '',
    invoice.bottleDeposits > 0 ? `${lang === 'en' ? 'Bottle Deposit (Refundable)' : 'बाटली अनामत'}: ${formatINR(invoice.bottleDeposits)}` : '',
    invoice.deliveryCharges > 0 ? `${lang === 'en' ? 'Delivery' : 'डिलिव्हरी'}: ${formatINR(invoice.deliveryCharges)}` : '',
    invoice.taxes > 0 ? `${lang === 'en' ? 'Taxes' : 'कर'}: ${formatINR(invoice.taxes)}` : '',
    invoice.discount > 0 ? `${lang === 'en' ? 'Discount' : 'सवलत'}: -${formatINR(invoice.discount)}` : '',
    invoice.walletCreditApplied > 0 ? `${lang === 'en' ? 'Wallet Credit' : 'वॉलेट क्रेडिट'}: -${formatINR(invoice.walletCreditApplied)}` : '',
    `*${lang === 'en' ? 'Total Payable' : lang === 'hi' ? 'कुल देय' : 'एकूण देय'}: ${formatINR(invoice.finalPayable)}*`,
    `${lang === 'en' ? 'Status' : lang === 'hi' ? 'स्थिति' : 'स्थिती'}: ${formatPaymentMethod(invoice.paymentMethod, lang)} · ${formatStatus(invoice.paymentStatus, lang)}`,
    `------------------------`,
    settings.contactPhone ? `${lang === 'en' ? 'Support' : 'संपर्क'}: ${settings.contactPhone}` : ''
  ].filter(Boolean).join('\n');
}

export function buildCustomerStatementMessage(
  customer: Pick<CustomerRecord, 'name' | 'village' | 'pincode'>,
  pendingOrders: OrderRecord[],
  totalDue: number,
  settings: BusinessSettings,
  lang: LangCode
): string {
  const brand = lang === 'en' ? 'Mauli Govardhan Goshala' : lang === 'hi' ? 'माऊली गोवर्धन गोशाला' : 'माऊली गोवर्धन गोशाळा';
  const lines = pendingOrders.slice(0, 12).map((o) => {
    const dt = new Date(o.createdAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short' });
    return `• ${dt} (${o.orderNumber}): ${o.itemSummary} — *${formatINR(o.finalPayable)}*`;
  });

  if (lang === 'en') {
    return [
      `*${brand} — Billing Statement*`,
      `Hello *${customer.name}* ji,`,
      `Here is your pending billing summary:`,
      `------------------------`,
      lines.length > 0 ? lines.join('\n') : 'No pending orders right now.',
      `------------------------`,
      `*Total Pending Bill: ${formatINR(totalDue)}*`,
      settings.contactPhone ? `For payment / queries: ${settings.contactPhone}` : '',
      `Thank you!`
    ].filter(Boolean).join('\n');
  }

  return [
    `*${brand} — मासिक बिल तपशील*`,
    `नमस्कार *${customer.name}* जी,`,
    `आपले माऊली गोवर्धन गोशाळेकडील प्रलंबित बिल खालीलप्रमाणे आहे:`,
    `------------------------`,
    lines.length > 0 ? lines.join('\n') : 'सध्या कोणतीही बाकी ऑर्डर नाही.',
    `------------------------`,
    `*एकूण देय बिल: ${formatINR(totalDue)}*`,
    pendingOrders.length > 12 ? `(+ आणखी ${pendingOrders.length - 12} ऑर्डर्स)` : '',
    settings.contactPhone ? `पेमेंट / माहितीसाठी संपर्क: ${settings.contactPhone}` : '',
    `धन्यवाद!`
  ].filter(Boolean).join('\n');
}

export interface PromoTemplate {
  id: string;
  label: string;
  message: string;
}

export function buildPromoTemplates(params: {
  lang: LangCode;
  products: Product[];
  coupons: CouponRecord[];
  settings: BusinessSettings;
  selectedProductId?: string;
}): PromoTemplate[] {
  const { lang, products, coupons, settings, selectedProductId } = params;
  const prod = products.find((p) => p.id === selectedProductId) || products[0];
  const coupon = coupons.find((c) => c.active);
  const brand = lang === 'en' ? 'Mauli Govardhan Goshala' : lang === 'hi' ? 'माऊली गोवर्धन गोशाला' : 'माऊली गोवर्धन गोशाळा';
  const prodName = prod ? getLocalizedName(prod, lang) : 'देशी गीर गाय दूध';
  const oneTime = prod ? formatINR(prod.oneTimePrice) : '₹100';
  const subPrice = prod ? formatINR(prod.subscriptionPrice) : '₹90';
  const variant = prod?.variantLabel || '1 Litre';
  const phone = settings.contactPhone || '';
  const couponText = coupon ? `${coupon.code} (${coupon.type === 'PERCENT' ? `${coupon.value}%` : `₹${coupon.value}`})` : 'GOSHALA5 (5%)';

  if (lang === 'en') {
    return [
      {
        id: 'product',
        label: 'New Product Promo',
        message: `Namaste {{name}} ji! 🌿\n\n*${brand}* brings you fresh *${prodName}* (${variant}).\n• One-time rate: ${oneTime}\n• Subscriber rate: ${subPrice}\n\n100% pure Desi Gir Cow dairy delivered fresh every morning!\nOrder now or reply on WhatsApp.${phone ? `\nContact: ${phone}` : ''}`
      },
      {
        id: 'about',
        label: 'About Goshala',
        message: `Namaste {{name}} ji! 🙏\n\nWelcome to *${brand}* — _Pure Gir Cow Dairy Products_.\n✅ Free-grazing native Desi Gir cows\n✅ No hormones or preservatives\n✅ Hygienic reusable glass bottle delivery\n✅ Daily, alternate-day & one-time orders\n\nReply here to start your fresh milk subscription.${phone ? `\nContact: ${phone}` : ''}`
      },
      {
        id: 'offer',
        label: 'Special Offer',
        message: `Namaste {{name}} ji! 🎉\n\nSpecial offer from *${brand}*:\nUse promo code *${couponText}* on your next order!\nEnjoy pure Gir Cow Milk, Shuddh Deshi Ghee, Matka Curd & Paneer delivered to your doorstep.${phone ? `\nOrder / Call: ${phone}` : ''}`
      },
      {
        id: 'reminder',
        label: 'Monthly Bill Reminder',
        message: `Namaste {{name}} ji,\n\nGentle reminder from *${brand}* regarding your monthly dairy bill. Please reply if you would like your itemized bill statement or UPI details.\n\nThank you for your continued trust!${phone ? `\nContact: ${phone}` : ''}`
      }
    ];
  }

  return [
    {
      id: 'product',
      label: lang === 'hi' ? 'नया उत्पाद प्रचार' : 'नवीन उत्पादन जाहिरात',
      message: `नमस्कार {{name}} जी! 🌿\n\n*${brand}* आपल्यासाठी घेऊन आले आहे शुद्ध व ताजे *${prodName}* (${variant}).\n• एकदा खरेदी दर: ${oneTime}\n• सबस्क्रायबर दर: ${subPrice}\n\n१००% शुद्ध देशी गीर गायीचे उत्पादन — रोज सकाळी ताजी घरपोच डिलिव्हरी!\nऑर्डर करण्यासाठी या मेसेजला रिप्लाय करा.${phone ? `\nसंपर्क: ${phone}` : ''}`
    },
    {
      id: 'about',
      label: lang === 'hi' ? 'गोशाला परिचय' : 'कंपनी / गोशाळा परिचय',
      message: `नमस्कार {{name}} जी! 🙏\n\n*${brand}* — _शुद्धतेची परंपरा, विश्वासाची चव!_\n✅ नैसर्गिक चारा खाणाऱ्या देशी गीर गाईंचे शुद्ध दूध\n✅ कोणतेही रसायन किंवा भेसळ नाही\n✅ स्वच्छ काचेच्या बाटलीत ताजी सकाळची डिलिव्हरी\n✅ शुद्ध देशी तूप, मटका दही, ताक, पनीर व लोणी उपलब्ध\n\nरोजचे दूध सुरू करण्यासाठी आजच संपर्क साधा!${phone ? `\nसंपर्क: ${phone}` : ''}`
    },
    {
      id: 'offer',
      label: lang === 'hi' ? 'खास ऑफर' : 'खास सवलत ऑफर',
      message: `नमस्कार {{name}} जी! 🎉\n\n*${brand}* ची खास ऑफर!\nतुमच्या पुढील ऑर्डरवर *${couponText}* हा कूपन कोड वापरा आणि खास सवलत मिळवा.\nताजे गीर गाय दूध, शुद्ध देशी तूप, दही आणि पनीर घरपोच मागवा.${phone ? `\nऑर्डरसाठी संपर्क: ${phone}` : ''}`
    },
    {
      id: 'reminder',
      label: lang === 'hi' ? 'मासिक बिल सूचना' : 'मासिक बिल आठवण',
      message: `नमस्कार {{name}} जी,\n\n*${brand}* कडून आपल्या मासिक दूध बिलाची नम्र आठवण. आपल्याला संपूर्ण बिल तपशील हवा असल्यास कृपया या मेसेजला रिप्लाय करा.\n\nआपल्या विश्वासाबद्दल मनापासून धन्यवाद!${phone ? `\nसंपर्क: ${phone}` : ''}`
    }
  ];
}
