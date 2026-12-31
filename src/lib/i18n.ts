import { LangCode } from './types';

export const TRANSLATIONS: Record<LangCode, Record<string, string>> = {
  mr: {
    brand: 'माऊली गोवर्धन गोशाळा',
    taglineDefault: 'शुद्धतेची परंपरा, विश्वासाची चव!',
    navShop: 'स्टोअर',
    navSubscribe: 'सबस्क्रिप्शन',
    navBottles: 'बाटली लेजर',
    navOrders: 'ऑर्डर्स',
    navDelivery: 'डिलिव्हरी',
    navAdmin: 'अॅडमिन',
    account: 'खाते',
    cart: 'बॅग',
    signIn: 'लॉगिन',
    signOut: 'लॉगआउट',
    heroKicker: 'महाराष्ट्र · देशी गीर गाय गोशाळा',
    heroTitle: 'शुद्ध गीर गाय दूध आणि पारंपरिक दुग्धजन्य पदार्थ',
    heroSub: 'दररोज सकाळी थेट गोशाळेतून घरपोच डिलिव्हरी. एकदा खरेदी किंवा सबस्क्रिप्शन किंमत निवडा, मिल्क पाउच किंवा पुन्हा वापरता येणारी काचेची बाटली निवडा.',
    shopNow: 'खरेदी सुरू करा',
    comparePlans: 'पॅकिंग व दर पहा',
    oneTime: 'एकदा खरेदी',
    subscription: 'सबस्क्रिप्शन',
    perUnit: 'प्रति युनिट',
    save: 'बचत',
    added: 'जोडले',
    monthlyEstimate: '३० दिवसांचा अंदाज',
    choosePurchaseType: 'खरेदी प्रकार निवडा',
    choosePackaging: 'पॅकिंग निवडा',
    milkPouch: 'मिल्क पाउच',
    glassBottle: 'काचेची बाटली',
    noDeposit: '₹० अतिरिक्त अनामत',
    refundableDeposit: 'परत करण्यायोग्य अनामत',
    depositLabel: 'अनामत',
    addToCart: 'बॅगमध्ये जोडा',
    subscribeNow: 'सबस्क्रिप्शन सुरू करा',
    productPrice: 'उत्पादनाची किंमत',
    packagingCharges: 'पॅकिंग शुल्क',
    bottleDeposit: 'काचेची बाटली अनामत (परतावा योग्य)',
    deliveryCharges: 'डिलिव्हरी शुल्क',
    free: 'मोफत',
    taxes: 'लागू कर (GST)',
    discount: 'सवलत',
    walletCredit: 'वॉलेट क्रेडिट',
    finalPayable: 'एकूण देय रक्कम',
    depositNote: 'बाटलीची अनामत रक्कम दूध विक्री उत्पन्नात मोजली जात नाही. रिकामी बाटली तपासणीनंतरच वॉलेटमध्ये जमा केली जाईल.',
    paymentMethod: 'पेमेंट पद्धत',
    onlineUpi: 'ऑनलाइन पेमेंट (UPI / Razorpay)',
    cod: 'कॅश ऑन डिलिव्हरी (रोख रक्कम)',
    codRuleNote: 'डिलिव्हरी पार्टनरने प्रत्यक्ष रोख घेतल्यानंतरच COD पेमेंट पूर्ण मानले जाईल.',
    placeOrder: 'ऑर्डर निश्चित करा',
    emptyCart: 'तुमची बॅग रिकामी आहे',
    requestReturn: 'रिकाम्या बाटल्या परत करा',
    bottlesWithYou: 'तुमच्याकडील बाटल्या',
    bottlesReturned: 'परत केलेल्या बाटल्या',
    depositBalance: 'अनामत शिल्लक',
    walletBalance: 'वॉलेट क्रेडिट शिल्लक',
    downloadInvoice: 'पावती पहा',
    categoryAll: 'सर्व उत्पादने',
    categoryMilk: 'दूध',
    categoryGhee: 'तूप',
    categoryCurd: 'दही',
    categoryButtermilk: 'ताक',
    categoryPaneer: 'पनीर',
    categoryButter: 'लोणी',
    dualPricingTitle: 'दुहेरी किंमत प्रणाली',
    dualPackagingTitle: 'मिल्क पाउच की काचेची बाटली?',
    bottleLedgerTitle: 'काचेच्या बाटल्यांचा हिशोब व परत करण्याची प्रक्रिया',
    checkoutTitle: 'चेकआउट आणि बिल तपशील',
    fullName: 'पूर्ण नाव',
    phone: 'मोबाईल क्रमांक',
    address: 'पूर्ण पत्ता (महाराष्ट्र)',
    pincode: 'पिनकोड',
    couponPlaceholder: 'कूपन कोड (उदा. GOSHALA5)',
    apply: 'लागू करा',
    instructions: 'डिलिव्हरी सूचना',
    billingCycle: 'बिलिंग पद्धत',
    frequency: 'डिलिव्हरी वारंवारता',
    startDate: 'सुरू होण्याची तारीख',
    qtyPerDelivery: 'दररोजचे प्रमाण',
    pause: 'थांबवा',
    resume: 'पुन्हा सुरू',
    cancel: 'रद्द करा',
    collectCash: 'रोख जमा करा',
    collectBottles: 'बाटल्या घ्या',
    approveRefund: 'तपासा आणि अनामत जमा करा',
    exportCsv: 'CSV डाउनलोड',
    seedCatalog: 'डेमो उत्पादन कॅटलॉग लोड करा',
    signInRequired: 'कृपया पुढे जाण्यासाठी Google खात्याने साइन इन करा.',
    orderPlacedSuccess: 'ऑर्डर यशस्वीरित्या नोंदवली गेली!',
    returnRequestedSuccess: 'बाटली परत करण्याची विनंती नोंदवली गेली.',
    priceSaved: 'नवीन किंमत व इतिहास जतन केला.',
    deliveryMode: 'डिलिव्हरी प्रकार',
    footerCopy: '© २०२६ माऊली गोवर्धन गोशाळा · महाराष्ट्र, भारत · सर्व रकमा INR (₹) मध्ये.',
    stateMaharashtra: 'महाराष्ट्र',
    stateOther: 'इतर राज्य'
  },
  hi: {
    brand: 'माऊली गोवर्धन गोशाला',
    taglineDefault: 'शुद्धता की परंपरा, विश्वास का स्वाद!',
    navShop: 'स्टोर',
    navSubscribe: 'सब्सक्रिप्शन',
    navBottles: 'बोतल लेजर',
    navOrders: 'ऑर्डर्स',
    navDelivery: 'डिलीवरी',
    navAdmin: 'एडमिन',
    account: 'खाता',
    cart: 'बैग',
    signIn: 'लॉगिन',
    signOut: 'लॉगआउट',
    heroKicker: 'महाराष्ट्र · देसी गिर गाय गोशाला',
    heroTitle: 'शुद्ध गिर गाय दूध और पारंपरिक डेयरी उत्पाद',
    heroSub: 'हर सुबह सीधे गोशाला से ताज़ा डिलीवरी। एकमुश्त या सब्सक्रिप्शन कीमत चुनें, मिल्क पाउच या पुनः उपयोगी कांच की बोतल चुनें।',
    shopNow: 'खरीदारी शुरू करें',
    comparePlans: 'पैकिंग व दर देखें',
    oneTime: 'एकमुश्त खरीद',
    subscription: 'सब्सक्रिप्शन',
    perUnit: 'प्रति यूनिट',
    save: 'बचत',
    added: 'जोड़ा गया',
    monthlyEstimate: '30 दिन का अनुमान',
    choosePurchaseType: 'खरीद प्रकार चुनें',
    choosePackaging: 'पैकिंग चुनें',
    milkPouch: 'मिल्क पाउच',
    glassBottle: 'कांच की बोतल',
    noDeposit: '₹0 अतिरिक्त जमा',
    refundableDeposit: 'रिफंडेबल जमा',
    depositLabel: 'जमा राशि',
    addToCart: 'बैग में जोड़ें',
    subscribeNow: 'सब्सक्रिप्शन शुरू करें',
    productPrice: 'उत्पाद मूल्य',
    packagingCharges: 'पैकिंग शुल्क',
    bottleDeposit: 'कांच की बोतल जमा (रिफंडेबल)',
    deliveryCharges: 'डिलीवरी शुल्क',
    free: 'निःशुल्क',
    taxes: 'लागू कर (GST)',
    discount: 'छूट',
    walletCredit: 'वॉलेट क्रेडिट',
    finalPayable: 'कुल देय राशि',
    depositNote: 'बोतल जमा राशि उत्पाद बिक्री राजस्व में नहीं जोड़ी जाती। जांच के बाद ही क्रेडिट जारी होगा।',
    paymentMethod: 'भुगतान विधि',
    onlineUpi: 'ऑनलाइन भुगतान (UPI / Razorpay)',
    cod: 'कैश ऑन डिलीवरी (नकद)',
    codRuleNote: 'डिलीवरी पार्टनर द्वारा नकद प्राप्त करने पर ही COD भुगतान पूर्ण माना जाएगा।',
    placeOrder: 'ऑर्डर कन्फर्म करें',
    emptyCart: 'आपका बैग खाली है',
    requestReturn: 'खाली बोतलें वापस करें',
    bottlesWithYou: 'आपके पास बोतलें',
    bottlesReturned: 'वापस की गई बोतलें',
    depositBalance: 'जमा शेष',
    walletBalance: 'वॉलेट क्रेडिट शेष',
    downloadInvoice: 'रसीद देखें',
    categoryAll: 'सभी उत्पाद',
    categoryMilk: 'दूध',
    categoryGhee: 'घी',
    categoryCurd: 'दही',
    categoryButtermilk: 'छाछ',
    categoryPaneer: 'पनीर',
    categoryButter: 'मक्खन',
    dualPricingTitle: 'दोहरी कीमत प्रणाली',
    dualPackagingTitle: 'मिल्क पाउच या कांच की बोतल?',
    bottleLedgerTitle: 'कांच की बोतल लेजर और वापसी प्रक्रिया',
    checkoutTitle: 'चेकआउट और बिल विवरण',
    fullName: 'पूरा नाम',
    phone: 'मोबाइल नंबर',
    address: 'पूरा पता (महाराष्ट्र)',
    pincode: 'पिनकोड',
    couponPlaceholder: 'कूपन कोड (जैसे GOSHALA5)',
    apply: 'लागू करें',
    instructions: 'डिलीवरी निर्देश',
    billingCycle: 'बिलिंग विधि',
    frequency: 'डिलीवरी आवृत्ति',
    startDate: 'प्रारंभ तिथि',
    qtyPerDelivery: 'प्रति डिलीवरी मात्रा',
    pause: 'रोकें',
    resume: 'फिर शुरू करें',
    cancel: 'रद्द करें',
    collectCash: 'नकद जमा करें',
    collectBottles: 'बोतलें लें',
    approveRefund: 'जांचें और जमा क्रेडिट करें',
    exportCsv: 'CSV डाउनलोड',
    seedCatalog: 'डेमो उत्पाद कैटलॉग लोड करें',
    signInRequired: 'कृपया आगे बढ़ने के लिए Google से साइन इन करें।',
    orderPlacedSuccess: 'ऑर्डर सफलतापूर्वक दर्ज हो गया!',
    returnRequestedSuccess: 'बोतल वापसी अनुरोध दर्ज हो गया।',
    priceSaved: 'नई कीमत व इतिहास सहेजा गया।',
    deliveryMode: 'डिलीवरी प्रकार',
    footerCopy: '© 2026 माऊली गोवर्धन गोशाला · महाराष्ट्र, भारत · सभी राशियाँ INR (₹) में।',
    stateMaharashtra: 'महाराष्ट्र',
    stateOther: 'अन्य राज्य'
  },
  en: {
    brand: 'Mauli Govardhan Goshala',
    taglineDefault: 'Pure Gir Cow Dairy Products',
    navShop: 'Shop',
    navSubscribe: 'Subscribe',
    navBottles: 'Bottle Ledger',
    navOrders: 'Orders',
    navDelivery: 'Delivery',
    navAdmin: 'Admin',
    account: 'Account',
    cart: 'Bag',
    signIn: 'Login',
    signOut: 'Logout',
    heroKicker: 'Maharashtra · Native Gir Cow Dairy',
    heroTitle: 'Pure Gir Cow Milk and Traditional Dairy Essentials',
    heroSub: 'Delivered fresh every morning across Maharashtra. Choose One Time or Subscription pricing with hygienic Milk Pouch or Reusable Glass Bottle packaging.',
    shopNow: 'Browse Store',
    comparePlans: 'Packaging & Pricing',
    oneTime: 'One Time',
    subscription: 'Subscription',
    perUnit: 'per unit',
    save: 'Save',
    added: 'Added',
    monthlyEstimate: '30-day estimate',
    choosePurchaseType: 'Purchase Type',
    choosePackaging: 'Choose Packaging',
    milkPouch: 'Milk Pouch',
    glassBottle: 'Glass Bottle',
    noDeposit: '₹0 extra deposit',
    refundableDeposit: 'refundable deposit',
    depositLabel: 'Deposit',
    addToCart: 'Add to Bag',
    subscribeNow: 'Start Subscription',
    productPrice: 'Product Subtotal',
    packagingCharges: 'Packaging Charges',
    bottleDeposit: 'Glass Bottle Deposit (Refundable)',
    deliveryCharges: 'Delivery Charges',
    free: 'Free',
    taxes: 'Applicable Taxes (GST)',
    discount: 'Discount',
    walletCredit: 'Wallet Credit Applied',
    finalPayable: 'Final Payable Amount',
    depositNote: 'Refundable bottle deposits are excluded from product revenue and credited only after inspection.',
    paymentMethod: 'Payment Method',
    onlineUpi: 'Online Payment (UPI / Razorpay)',
    cod: 'Cash on Delivery',
    codRuleNote: 'COD orders remain unpaid (COD Due) until cash is physically collected by the delivery partner.',
    placeOrder: 'Confirm Order',
    emptyCart: 'Your bag is empty',
    requestReturn: 'Request Bottle Return',
    bottlesWithYou: 'Bottles with You',
    bottlesReturned: 'Bottles Returned',
    depositBalance: 'Deposit Balance',
    walletBalance: 'Wallet Credit Balance',
    downloadInvoice: 'View Invoice',
    categoryAll: 'All Products',
    categoryMilk: 'Milk',
    categoryGhee: 'Ghee',
    categoryCurd: 'Curd',
    categoryButtermilk: 'Buttermilk',
    categoryPaneer: 'Paneer',
    categoryButter: 'Butter',
    dualPricingTitle: 'Dual Pricing Model',
    dualPackagingTitle: 'Milk Pouch or Glass Bottle?',
    bottleLedgerTitle: 'Glass Bottle Deposit Ledger & Returns',
    checkoutTitle: 'Checkout & Price Breakdown',
    fullName: 'Full Name',
    phone: 'Phone Number',
    address: 'Full Address (Maharashtra)',
    pincode: 'PIN Code',
    couponPlaceholder: 'Coupon code (e.g. GOSHALA5)',
    apply: 'Apply',
    instructions: 'Delivery Instructions',
    billingCycle: 'Billing Method',
    frequency: 'Frequency',
    startDate: 'Start Date',
    qtyPerDelivery: 'Qty per Delivery',
    pause: 'Pause',
    resume: 'Resume',
    cancel: 'Cancel',
    collectCash: 'Confirm Cash Collected',
    collectBottles: 'Record Bottles Collected',
    approveRefund: 'Inspect & Credit Deposit',
    exportCsv: 'Export CSV',
    seedCatalog: 'Seed Initial Dairy Catalog',
    signInRequired: 'Please sign in with Google to continue.',
    orderPlacedSuccess: 'Order placed successfully!',
    returnRequestedSuccess: 'Bottle return request recorded.',
    priceSaved: 'Price revision saved to history.',
    deliveryMode: 'Delivery Mode',
    footerCopy: '© 2026 Mauli Govardhan Goshala · Maharashtra, India · All prices in INR (₹).',
    stateMaharashtra: 'Maharashtra',
    stateOther: 'Other State'
  }
};

export function tr(lang: LangCode, mr: string, hi: string, en: string): string {
  if (lang === 'mr') return mr;
  if (lang === 'hi') return hi;
  return en;
}

export function formatINR(amount: number): string {
  return `₹${Number(amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function getLocalizedName(item: { nameEn: string; nameMr: string; nameHi: string }, lang: LangCode): string {
  if (lang === 'mr') return item.nameMr || item.nameEn;
  if (lang === 'hi') return item.nameHi || item.nameEn;
  return item.nameEn;
}

export function getLocalizedDesc(
  item: { descriptionEn: string; descriptionMr: string; descriptionHi: string },
  lang: LangCode
): string {
  if (lang === 'mr') return item.descriptionMr || item.descriptionEn;
  if (lang === 'hi') return item.descriptionHi || item.descriptionEn;
  return item.descriptionEn;
}

export function formatStatus(status: string, lang: LangCode): string {
  const map: Record<string, [string, string, string]> = {
    ACTIVE: ['सुरू', 'सक्रिय', 'ACTIVE'],
    PAUSED: ['थांबवले', 'रुका हुआ', 'PAUSED'],
    CANCELLED: ['रद्द', 'रद्द', 'CANCELLED'],
    PLACED: ['नोंदवली', 'दर्ज', 'PLACED'],
    CONFIRMED: ['कन्फर्म ऑर्डर', 'कन्फर्म ऑर्डर', 'CONFIRMED'],
    PACKED: ['पॅक केली', 'पैक किया', 'PACKED'],
    DELIVERED: ['वितरित', 'वितरित', 'DELIVERED'],
    OUT_FOR_DELIVERY: ['डिलिव्हरीसाठी निघाली', 'डिलीवरी हेतु निकला', 'OUT FOR DELIVERY'],
    PAID: ['जमा', 'भुगतान पूर्ण', 'PAID'],
    PENDING: ['प्रलंबित', 'लंबित', 'PENDING'],
    FAILED: ['अयशस्वी', 'विफल', 'FAILED'],
    COD_DUE: ['रोख बाकी', 'नकद बाकी', 'COD DUE'],
    COD_COLLECTED: ['रोख जमा', 'नकद प्राप्त', 'COD COLLECTED'],
    RECONCILED: ['ताळमेळ पूर्ण', 'मिलान पूर्ण', 'RECONCILED'],
    REQUESTED: ['विनंती केली', 'अनुरोधित', 'REQUESTED'],
    COLLECTED: ['बाटल्या घेतल्या', 'एकत्रित', 'COLLECTED'],
    INSPECTION_PENDING: ['तपासणी बाकी', 'जांच लंबित', 'INSPECTION PENDING'],
    CREDITED: ['जमा झाले', 'क्रेडिट किया', 'CREDITED'],
    COMPLETED: ['पूर्ण', 'पूर्ण', 'COMPLETED'],
    SCHEDULED: ['नियोजित', 'निर्धारित', 'SCHEDULED']
  };
  const hit = map[status];
  if (!hit) return status;
  return tr(lang, hit[0], hit[1], hit[2]);
}

export function formatPackaging(code: string, lang: LangCode): string {
  const map: Record<string, [string, string, string]> = {
    MILK_POUCH: ['मिल्क पाउच', 'मिल्क पाउच', 'Milk Pouch'],
    GLASS_BOTTLE: ['काचेची बाटली', 'कांच की बोतल', 'Glass Bottle'],
    JAR: ['काचेची बरणी', 'कांच का जार', 'Glass Jar'],
    MATKA: ['मातीचे मटके / डबा', 'मटका / कंटेनर', 'Matka / Container']
  };
  const hit = map[code];
  return hit ? tr(lang, hit[0], hit[1], hit[2]) : code;
}

export function formatCategoryCode(code: string, lang: LangCode): string {
  const map: Record<string, [string, string, string]> = {
    MILK: ['दूध', 'दूध', 'Milk'],
    A2_MILK: ['A2 दूध', 'A2 दूध', 'A2 Milk'],
    GHEE: ['तूप', 'घी', 'Ghee'],
    CURD: ['दही', 'दही', 'Curd'],
    PANEER: ['पनीर', 'पनीर', 'Paneer'],
    BUTTERMILK: ['ताक', 'छाछ', 'Buttermilk'],
    BUTTER: ['लोणी', 'मक्खन', 'Butter'],
    TRADITIONAL: ['पारंपरिक पदार्थ', 'पारंपरिक उत्पाद', 'Traditional']
  };
  const hit = map[code];
  return hit ? tr(lang, hit[0], hit[1], hit[2]) : code;
}

export function formatPaymentMethod(method: string, lang: LangCode): string {
  if (method === 'COD') return tr(lang, 'रोख (COD)', 'नकद (COD)', 'COD');
  if (method === 'ONLINE_UPI' || method === 'UPI') return tr(lang, 'ऑनलाइन / UPI', 'ऑनलाइन / UPI', 'Online / UPI');
  return method;
}

export function formatBillingMethod(method: string, lang: LangCode): string {
  const map: Record<string, [string, string, string]> = {
    PREPAID_MONTHLY: ['आगाऊ मासिक', 'प्रीपेड मासिक', 'Prepaid Monthly'],
    PREPAID_WEEKLY: ['आगाऊ साप्ताहिक', 'प्रीपेड साप्ताहिक', 'Prepaid Weekly'],
    MONTHLY_BILLING: ['मासिक बिल पावती', 'मासिक बिल चालान', 'Monthly Billing'],
    PAY_PER_DELIVERY: ['प्रत्येक डिलिव्हरीवर रोख (COD)', 'प्रति डिलीवरी नकद (COD)', 'Pay Per Delivery (COD)'],
    AUTHORIZED_MANDATE: ['मंजूर ऑटो-पे मँडेट', 'अधिकृत ऑटो-पे मैंडेट', 'Authorized Mandate']
  };
  const hit = map[method];
  return hit ? tr(lang, hit[0], hit[1], hit[2]) : method;
}

export function formatStaffRole(role: string, lang: LangCode): string {
  const map: Record<string, [string, string, string]> = {
    SUPER_ADMIN: ['मुख्य अॅडमिन', 'सुपर एडमिन', 'Super Admin'],
    MANAGER: ['व्यवस्थापक', 'प्रबंधक', 'Manager'],
    STAFF: ['कर्मचारी', 'स्टाफ', 'Staff'],
    DELIVERY_PARTNER: ['डिलिव्हरी पार्टनर', 'डिलीवरी पार्टनर', 'Delivery Partner']
  };
  const hit = map[role];
  return hit ? tr(lang, hit[0], hit[1], hit[2]) : role;
}
