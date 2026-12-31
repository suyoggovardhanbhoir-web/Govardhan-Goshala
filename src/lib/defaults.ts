import {
  BottleInventory,
  BusinessSettings,
  CategoryRecord,
  CouponRecord,
  PackagingInventoryRecord,
  PackagingType,
  Product,
  ServiceablePincode,
  VillageOption
} from './types';

// Exact generated studio asset paths
export const ASSETS = {
  hero: '/src/assets/images/hero_krishna_goshala_1798425579892.jpg',
  heroPoseUp: '/src/assets/images/hero_krishna_pose_up_1798685994618.jpg',
  heroPoseDown: '/src/assets/images/hero_krishna_pose_down_1798685994601.jpg',
  heroPoseLow: '/src/assets/images/hero_krishna_pose_nod_low_1798686008730.jpg',
  heroFarm: '/src/assets/images/hero_goshala_milk_1798356325609.jpg',
  logo: '/src/assets/images/logo_govardhan_emblem_1798425579874.jpg',
  ourGoshala: '/src/assets/images/our_goshala_village_1798425581278.jpg',
  girMilk: '/src/assets/images/product_gir_milk_bottle_1798356325805.jpg',
  a2Milk: '/src/assets/images/product_a2_milk_glass_1798356326434.jpg',
  cowGhee: '/src/assets/images/product_cow_ghee_jar_1798356326435.jpg',
  freshCurd: '/src/assets/images/product_fresh_curd_1798356326521.jpg',
  masalaTaak: '/src/assets/images/product_masala_taak_1798608873554.jpg',
  freshPaneer: '/src/assets/images/product_fresh_paneer_1798608873668.jpg',
  whiteButter: '/src/assets/images/product_white_butter_1798608873210.jpg',
  packagingCompare: '/src/assets/images/packaging_dual_comparison_1798356327384.jpg',
  balKrishnaWelcome: '/src/assets/images/bal_krishna_loni_welcome_1798682250322.jpg',
  balKrishnaClosed: '/src/assets/images/bal_krishna_loni_mouth_closed_1798682565312.jpg',
  balKrishnaOh: '/src/assets/images/bal_krishna_loni_mouth_oh_1798682566632.jpg',
};

const TODAY = new Date().toISOString().slice(0, 10);
const NOW = new Date().toISOString();

export const DEFAULT_SETTINGS: BusinessSettings = {
  id: 'default',
  brandLogoUrl: ASSETS.logo,
  heroBannerUrl: ASSETS.hero,
  taglineMr: 'शुद्धतेची परंपरा, विश्वासाची चव!',
  taglineHi: 'शुद्धता की परंपरा, विश्वास का स्वाद!',
  taglineEn: 'Pure Gir Cow Dairy Products',
  contactPhone: '+91 98200 00000',
  contactEmail: 'care@govardhangoshala.in',
  contactAddress: 'Mauli Govardhan Goshala Campus, Thane–Nashik Belt, Maharashtra, India',
  codEnabled: true,
  codMinOrder: 50,
  codMaxOrder: 5000,
  allowedPincodes: [
    '421201', '421202', '421203', '421204', '421301', '421306', '421501', '421503',
    '400605', '400612', '400001', '400050', '400070', '411001', '411004', '411038', '422001', '440001'
  ],
  deliveryFee: 30,
  freeDeliveryAbove: 500,
  deliveryCutoffTime: '21:00',
  holidays: [],
  defaultBottleDeposit: 30,
  defaultBottleRefund: 30,
  defaultBottleDamageCharge: 30,
  deliveryMode: 'OWN',
  subscriptionBillingMethods: [
    'PREPAID_WEEKLY',
    'PREPAID_MONTHLY',
    'MONTHLY_BILLING',
    'PAY_PER_DELIVERY',
    'AUTHORIZED_MANDATE'
  ],
  updatedAt: NOW
};

export const DEFAULT_TESTIMONIALS = [
  {
    id: 't-1',
    name: 'अंजली देशमुख',
    meta: 'पुणे (411038) · दररोज गीर दूध ग्राहक',
    quote: 'कोथरूडमधील आमच्या दारात दररोज सकाळी ताजी काचेची बाटली वेळेवर येते आणि बाटली परत केल्यावर अनामत रक्कम लगेच लेजरमध्ये जमा होते.'
  },
  {
    id: 't-2',
    name: 'राजेश कुलकर्णी',
    meta: 'वांद्रे, मुंबई (400050) · नियमित ग्राहक',
    quote: 'शुद्ध देशी तुपाला अगदी गावाकडचा अस्सल सुगंध आहे. एकदा खरेदी आणि सबस्क्रिप्शनचे दर स्पष्ट असल्याने महिन्याचे बजेट सोपे जाते.'
  },
  {
    id: 't-3',
    name: 'स्नेहल जोशी',
    meta: 'नाशिक (422001) · एक दिवसाआड ग्राहक',
    quote: 'प्रत्यक्ष रोख घेतल्याशिवाय COD पेमेंट पूर्ण होत नाही आणि प्रत्येक पावतीवर बाटलीची अनामत रक्कम वेगळी दिसते, हे आम्हाला खूप आवडले.'
  }
];

export const DEFAULT_CATEGORIES: CategoryRecord[] = [
  { id: 'cat-gir-milk', slug: 'MILK', nameEn: 'Gir Cow Milk', nameMr: 'गीर गाय दूध', nameHi: 'गिर गाय दूध', descriptionEn: 'Raw chilled morning milk', sortOrder: 1, active: true },
  { id: 'cat-a2-milk', slug: 'A2_MILK', nameEn: 'A2 Milk', nameMr: 'A2 दूध', nameHi: 'A2 दूध', descriptionEn: 'Easy-to-digest A2 beta-casein', sortOrder: 2, active: true },
  { id: 'cat-ghee', slug: 'GHEE', nameEn: 'Shuddh Deshi Cow Ghee', nameMr: 'शुद्ध देशी गाय तूप', nameHi: 'शुद्ध देसी गाय घी', descriptionEn: 'Traditional hand-churned ghee', sortOrder: 3, active: true },
  { id: 'cat-curd', slug: 'CURD', nameEn: 'Fresh Curd', nameMr: 'ताजे मटका दही', nameHi: 'ताज़ा मटका दही', descriptionEn: 'Thick heirloom-culture dahi', sortOrder: 4, active: true },
  { id: 'cat-paneer', slug: 'PANEER', nameEn: 'Paneer', nameMr: 'ताजे पनीर', nameHi: 'ताज़ा पनीर', descriptionEn: 'Soft daily-pressed paneer', sortOrder: 5, active: true },
  { id: 'cat-buttermilk', slug: 'BUTTERMILK', nameEn: 'Buttermilk', nameMr: 'मसाला ताक', nameHi: 'मसाला छाछ', descriptionEn: 'Traditionally churned spiced taak', sortOrder: 6, active: true },
  { id: 'cat-butter', slug: 'BUTTER', nameEn: 'White Butter (Loni)', nameMr: 'ताजे देशी लोणी', nameHi: 'सफेद मक्खन (लोनी)', descriptionEn: 'Unsalted wooden-churned loni', sortOrder: 7, active: true },
  { id: 'cat-traditional', slug: 'TRADITIONAL', nameEn: 'Traditional Dairy', nameMr: 'पारंपरिक पदार्थ', nameHi: 'पारंपरिक उत्पाद', descriptionEn: 'Seasonal temple-grade specials', sortOrder: 8, active: true }
];

export const DEFAULT_PINCODES: ServiceablePincode[] = [
  { id: '421201', pincode: '421201', city: 'डोंबिवली पूर्व', district: 'Thane', state: 'Maharashtra', codAllowed: true, morningDelivery: true, active: true },
  { id: '421202', pincode: '421202', city: 'डोंबिवली पश्चिम', district: 'Thane', state: 'Maharashtra', codAllowed: true, morningDelivery: true, active: true },
  { id: '421203', pincode: '421203', city: 'दावडी / डोंबिवली', district: 'Thane', state: 'Maharashtra', codAllowed: true, morningDelivery: true, active: true },
  { id: '421204', pincode: '421204', city: 'पलावा / खोणी / निळजे', district: 'Thane', state: 'Maharashtra', codAllowed: true, morningDelivery: true, active: true },
  { id: '421301', pincode: '421301', city: 'कल्याण पश्चिम', district: 'Thane', state: 'Maharashtra', codAllowed: true, morningDelivery: true, active: true },
  { id: '421306', pincode: '421306', city: 'कल्याण पूर्व', district: 'Thane', state: 'Maharashtra', codAllowed: true, morningDelivery: true, active: true },
  { id: '421501', pincode: '421501', city: 'अंबरनाथ', district: 'Thane', state: 'Maharashtra', codAllowed: true, morningDelivery: true, active: true },
  { id: '421503', pincode: '421503', city: 'बदलापूर', district: 'Thane', state: 'Maharashtra', codAllowed: true, morningDelivery: true, active: true },
  { id: '400612', pincode: '400612', city: 'दिवा / मुंब्रा', district: 'Thane', state: 'Maharashtra', codAllowed: true, morningDelivery: true, active: true },
  { id: '400605', pincode: '400605', city: 'कळवा', district: 'Thane', state: 'Maharashtra', codAllowed: true, morningDelivery: true, active: true },
  { id: '400001', pincode: '400001', city: 'Mumbai', district: 'Mumbai City', state: 'Maharashtra', codAllowed: true, morningDelivery: true, active: true },
  { id: '400050', pincode: '400050', city: 'Mumbai (Bandra)', district: 'Mumbai Suburban', state: 'Maharashtra', codAllowed: true, morningDelivery: true, active: true },
  { id: '400070', pincode: '400070', city: 'Mumbai (Kurla)', district: 'Mumbai Suburban', state: 'Maharashtra', codAllowed: true, morningDelivery: true, active: true },
  { id: '411001', pincode: '411001', city: 'Pune', district: 'Pune', state: 'Maharashtra', codAllowed: true, morningDelivery: true, active: true },
  { id: '411004', pincode: '411004', city: 'Pune (Deccan)', district: 'Pune', state: 'Maharashtra', codAllowed: true, morningDelivery: true, active: true },
  { id: '411038', pincode: '411038', city: 'Pune (Kothrud)', district: 'Pune', state: 'Maharashtra', codAllowed: true, morningDelivery: true, active: true },
  { id: '422001', pincode: '422001', city: 'Nashik', district: 'Nashik', state: 'Maharashtra', codAllowed: true, morningDelivery: true, active: true },
  { id: '440001', pincode: '440001', city: 'Nagpur', district: 'Nagpur', state: 'Maharashtra', codAllowed: true, morningDelivery: false, active: true }
];

export const DOMBIVLI_VILLAGES: VillageOption[] = [
  { id: 'dombivli-east', nameMr: 'डोंबिवली पूर्व', nameHi: 'डोंबिवली पूर्व', nameEn: 'Dombivli East', pincode: '421201', district: 'Thane' },
  { id: 'dombivli-west', nameMr: 'डोंबिवली पश्चिम', nameHi: 'डोंबिवली पश्चिम', nameEn: 'Dombivli West', pincode: '421202', district: 'Thane' },
  { id: 'palava', nameMr: 'पलावा सिटी', nameHi: 'पलावा सिटी', nameEn: 'Palava City', pincode: '421204', district: 'Thane' },
  { id: 'khoni', nameMr: 'खोणी', nameHi: 'खोनी', nameEn: 'Khoni', pincode: '421204', district: 'Thane' },
  { id: 'nilje', nameMr: 'लोढा हेवन / निळजे', nameHi: 'लोढ़ा हेवन / निलजे', nameEn: 'Lodha Heaven / Nilje', pincode: '421204', district: 'Thane' },
  { id: 'katai', nameMr: 'काटई', nameHi: 'काटई', nameEn: 'Katai', pincode: '421204', district: 'Thane' },
  { id: 'desalepada', nameMr: 'देसलेपाडा', nameHi: 'देसलेपाड़ा', nameEn: 'Desalepada', pincode: '421201', district: 'Thane' },
  { id: 'sagaon', nameMr: 'सागाव', nameHi: 'सागांव', nameEn: 'Sagaon', pincode: '421201', district: 'Thane' },
  { id: 'nandivali', nameMr: 'नांदिवली', nameHi: 'नांदिवली', nameEn: 'Nandivali', pincode: '421201', district: 'Thane' },
  { id: 'bhopar', nameMr: 'भोपर', nameHi: 'भोपर', nameEn: 'Bhopar', pincode: '421201', district: 'Thane' },
  { id: 'ayare', nameMr: 'आयरगाव', nameHi: 'आयरगांव', nameEn: 'Ayare Gaon', pincode: '421201', district: 'Thane' },
  { id: 'kopar', nameMr: 'कोपर', nameHi: 'कोपर', nameEn: 'Kopar', pincode: '421202', district: 'Thane' },
  { id: 'thakurli', nameMr: 'ठाकुर्ली', nameHi: 'ठाकुर्ली', nameEn: 'Thakurli', pincode: '421201', district: 'Thane' },
  { id: 'mothagaon', nameMr: 'मोठागाव', nameHi: 'मोठागांव', nameEn: 'Mothagaon', pincode: '421202', district: 'Thane' },
  { id: 'devichapada', nameMr: 'देवीचापाडा', nameHi: 'देवीचापाड़ा', nameEn: 'Devichapada', pincode: '421202', district: 'Thane' },
  { id: 'nawapada', nameMr: 'नवापाडा', nameHi: 'नवापाड़ा', nameEn: 'Nawapada', pincode: '421202', district: 'Thane' },
  { id: 'manpada', nameMr: 'मानपाडा', nameHi: 'मानपाड़ा', nameEn: 'Manpada', pincode: '421201', district: 'Thane' },
  { id: 'sonarpada', nameMr: 'सोनारपाडा', nameHi: 'सोनारपाड़ा', nameEn: 'Sonarpada', pincode: '421201', district: 'Thane' },
  { id: 'gharda-circle', nameMr: 'घारडा सर्कल', nameHi: 'घारडा सर्कल', nameEn: 'Gharda Circle', pincode: '421201', district: 'Thane' },
  { id: 'ajade', nameMr: 'आजदे गाव', nameHi: 'आजदे गांव', nameEn: 'Ajade Gaon', pincode: '421201', district: 'Thane' },
  { id: 'pt-colony', nameMr: 'पी अँड टी कॉलनी', nameHi: 'पी एंड टी कॉलोनी', nameEn: 'P & T Colony', pincode: '421201', district: 'Thane' },
  { id: 'dawadi', nameMr: 'दावडी', nameHi: 'दावडी', nameEn: 'Dawadi', pincode: '421203', district: 'Thane' },
  { id: 'umbarde', nameMr: 'उंबार्डे / उंबार्ली', nameHi: 'उंबार्डे / उंबार्ली', nameEn: 'Umbarde / Umbarli', pincode: '421204', district: 'Thane' },
  { id: 'usarghar', nameMr: 'उसरघर', nameHi: 'उसरघर', nameEn: 'Usarghar', pincode: '421204', district: 'Thane' },
  { id: 'shilphata', nameMr: 'शिळफाटा / मुंब्रा', nameHi: 'शिलफाटा / मुंब्रा', nameEn: 'Shilphata / Mumbra', pincode: '421204', district: 'Thane' },
  { id: 'diva', nameMr: 'दिवा', nameHi: 'दिवा', nameEn: 'Diva', pincode: '400612', district: 'Thane' },
  { id: 'kalwa', nameMr: 'कळवा', nameHi: 'कलवा', nameEn: 'Kalwa', pincode: '400605', district: 'Thane' },
  { id: 'kalyan-east', nameMr: 'कल्याण पूर्व', nameHi: 'कल्याण पूर्व', nameEn: 'Kalyan East', pincode: '421306', district: 'Thane' },
  { id: 'kalyan-west', nameMr: 'कल्याण पश्चिम', nameHi: 'कल्याण पश्चिम', nameEn: 'Kalyan West', pincode: '421301', district: 'Thane' },
  { id: 'badlapur', nameMr: 'बदलापूर', nameHi: 'बदलापुर', nameEn: 'Badlapur', pincode: '421503', district: 'Thane' },
  { id: 'ambernath', nameMr: 'अंबरनाथ', nameHi: 'अंबरनाथ', nameEn: 'Ambernath', pincode: '421501', district: 'Thane' },
  { id: 'other', nameMr: 'इतर गाव (महाराष्ट्र)', nameHi: 'अन्य गांव (महाराष्ट्र)', nameEn: 'Other Village (Maharashtra)', pincode: '', district: 'Thane' }
];

export const PRESET_PRODUCT_NAMES: {
  nameMr: string;
  nameHi: string;
  nameEn: string;
  category: Product['category'];
  unit: Product['unit'];
  unitQuantity: number;
  variantLabel: string;
  oneTimePrice: number;
  subscriptionPrice: number;
}[] = [
  { nameMr: 'देशी गीर गाय दूध', nameHi: 'देशी गिर गाय दूध', nameEn: 'Gir Cow Milk', category: 'MILK', unit: 'litre', unitQuantity: 1, variantLabel: '1 Litre', oneTimePrice: 100, subscriptionPrice: 90 },
  { nameMr: 'A2 दूध', nameHi: 'A2 दूध', nameEn: 'A2 Desi Milk', category: 'MILK', unit: 'litre', unitQuantity: 1, variantLabel: '1 Litre', oneTimePrice: 120, subscriptionPrice: 110 },
  { nameMr: 'शुद्ध देशी तूप', nameHi: 'शुद्ध देसी घी', nameEn: 'Shuddh Deshi Cow Ghee', category: 'GHEE', unit: 'gram', unitQuantity: 500, variantLabel: '500 g', oneTimePrice: 900, subscriptionPrice: 850 },
  { nameMr: 'ताजे मटका दही', nameHi: 'ताज़ा मटका दही', nameEn: 'Fresh Matka Curd', category: 'CURD', unit: 'gram', unitQuantity: 500, variantLabel: '500 g', oneTimePrice: 60, subscriptionPrice: 55 },
  { nameMr: 'पनीर', nameHi: 'पनीर', nameEn: 'Fresh A2 Paneer', category: 'PANEER', unit: 'gram', unitQuantity: 250, variantLabel: '250 g', oneTimePrice: 140, subscriptionPrice: 128 },
  { nameMr: 'मसाला ताक', nameHi: 'मसाला छाछ', nameEn: 'Spiced Buttermilk (Taak)', category: 'BUTTERMILK', unit: 'ml', unitQuantity: 500, variantLabel: '500 ml', oneTimePrice: 40, subscriptionPrice: 35 },
  { nameMr: 'पांढरे लोणी', nameHi: 'सफेद मक्खन (लोनी)', nameEn: 'White Butter (Loni)', category: 'BUTTER', unit: 'gram', unitQuantity: 250, variantLabel: '250 g', oneTimePrice: 220, subscriptionPrice: 205 },
  { nameMr: 'श्रीखंड', nameHi: 'श्रीखंड', nameEn: 'Shrikhand', category: 'CURD', unit: 'gram', unitQuantity: 500, variantLabel: '500 g', oneTimePrice: 240, subscriptionPrice: 220 },
  { nameMr: 'बासुंदी', nameHi: 'बासुंदी', nameEn: 'Basundi', category: 'MILK', unit: 'ml', unitQuantity: 500, variantLabel: '500 ml', oneTimePrice: 190, subscriptionPrice: 175 }
];

export const UNIT_OPTIONS: {
  value: string;
  labelMr: string;
  labelHi: string;
  labelEn: string;
}[] = [
  { value: '250 ml', labelMr: '250 मिली', labelHi: '250 मिली', labelEn: '250 ml' },
  { value: '500 ml', labelMr: '500 मिली', labelHi: '500 मिली', labelEn: '500 ml' },
  { value: '1 Litre', labelMr: '1 लिटर', labelHi: '1 लीटर', labelEn: '1 Litre' },
  { value: '2 Litre', labelMr: '2 लिटर', labelHi: '2 लीटर', labelEn: '2 Litre' },
  { value: '250 g', labelMr: '250 ग्रॅम', labelHi: '250 ग्राम', labelEn: '250 g' },
  { value: '500 g', labelMr: '500 ग्रॅम', labelHi: '500 ग्राम', labelEn: '500 g' },
  { value: '1 kg', labelMr: '1 किलो', labelHi: '1 किग्रा', labelEn: '1 kg' },
  { value: '2 kg', labelMr: '2 किलो', labelHi: '2 किग्रा', labelEn: '2 kg' },
  { value: 'Piece', labelMr: 'नग', labelHi: 'नग', labelEn: 'Piece' }
];

export const DEFAULT_COUPONS: CouponRecord[] = [
  { id: 'cpn-goshala5', code: 'GOSHALA5', type: 'PERCENT', value: 5, minSubtotal: 300, description: '5% off on dairy orders above ₹300', active: true },
  { id: 'cpn-maha50', code: 'MAHARASHTRA50', type: 'FLAT', value: 50, minSubtotal: 500, description: 'Flat ₹50 off on orders above ₹500', active: true },
  { id: 'cpn-a2fresh10', code: 'A2FRESH10', type: 'PERCENT', value: 10, minSubtotal: 800, description: '10% off on orders above ₹800', active: true }
];

export const DEFAULT_PACKAGING_TYPES: PackagingType[] = [
  {
    id: 'MILK_POUCH',
    code: 'MILK_POUCH',
    sku: 'PKG-POUCH-1L',
    nameEn: 'Milk Pouch',
    nameMr: 'मिल्क पाउच',
    nameHi: 'मिल्क पाउच',
    sizeLabel: '1 L / 500 ml',
    packagingCharge: 0,
    depositAmount: 0,
    refundAmount: 0,
    damageCharge: 0,
    isReusable: false,
    returnPolicy: 'Single-use hygienic food-grade pouch. No bottle return required.',
    active: true
  },
  {
    id: 'GLASS_BOTTLE',
    code: 'GLASS_BOTTLE',
    sku: 'PKG-BTL-1L',
    nameEn: 'Reusable Glass Bottle',
    nameMr: 'काचेची बाटली (पुन्हा वापर)',
    nameHi: 'कांच की बोतल (पुनः उपयोग)',
    sizeLabel: '1 Litre',
    packagingCharge: 0,
    depositAmount: 30,
    refundAmount: 30,
    damageCharge: 30,
    isReusable: true,
    returnPolicy: 'Rinse and hand back to the delivery partner. ₹30 deposit credited after staff inspection.',
    active: true
  },
  {
    id: 'JAR',
    code: 'JAR',
    sku: 'PKG-JAR-500G',
    nameEn: 'Sealed Glass Jar',
    nameMr: 'सीलबंद काचेची बरणी',
    nameHi: 'सीलबंद कांच जार',
    sizeLabel: '500 g',
    packagingCharge: 0,
    depositAmount: 0,
    refundAmount: 0,
    damageCharge: 0,
    isReusable: false,
    returnPolicy: 'Airtight food-grade jar included with ghee.',
    active: true
  },
  {
    id: 'MATKA',
    code: 'MATKA',
    sku: 'PKG-MTK-500G',
    nameEn: 'Earthen Cup / Matka',
    nameMr: 'मातीचे भांडे (मटका)',
    nameHi: 'मिट्टी का मटका',
    sizeLabel: '500 g',
    packagingCharge: 0,
    depositAmount: 0,
    refundAmount: 0,
    damageCharge: 0,
    isReusable: false,
    returnPolicy: 'Traditional breathable earthen pot for homestyle curd.',
    active: true
  }
];

export const DEFAULT_PRODUCTS: Product[] = [
  {
    id: 'gir-cow-milk-1l',
    sku: 'GG-MILK-GIR-1L',
    nameEn: 'Gir Cow Milk',
    nameMr: 'गीर गाय शुद्ध दूध',
    nameHi: 'गिर गाय शुद्ध दूध',
    descriptionEn: 'Raw, unprocessed morning milk from free-grazing Gir cows across Maharashtra.',
    descriptionMr: 'मुक्तपणे चरणार्‍या देशी गीर गायींचे शुद्ध व ताजे सकाळचे दूध.',
    descriptionHi: 'मुक्त चरने वाली देशी गिर गायों का शुद्ध व ताज़ा सुबह का दूध।',
    category: 'MILK',
    variantLabel: '1 Litre',
    unit: 'litre',
    unitQuantity: 1,
    oneTimePrice: 100,
    subscriptionPrice: 90,
    subscriptionEnabled: true,
    taxRatePercent: 0,
    supportedPackaging: ['MILK_POUCH', 'GLASS_BOTTLE'],
    codAllowed: true,
    imageUrl: ASSETS.girMilk,
    effectiveDate: TODAY,
    active: true,
    stockQty: 240,
    updatedAt: NOW
  },
  {
    id: 'a2-milk-1l',
    sku: 'GG-MILK-A2-1L',
    nameEn: 'A2 Desi Milk',
    nameMr: 'A2 प्रीमियम दूध',
    nameHi: 'A2 प्रीमियम दूध',
    descriptionEn: 'Lab-checked A2 beta-casein milk delivered chilled within 4 hours of milking.',
    descriptionMr: 'लॅब-तपासलेले A2 बीटा-केसिन दूध, काढल्यानंतर ४ तासांत थंड डिलिव्हरी.',
    descriptionHi: 'लैब-जांच किया हुआ A2 दूध, दोहन के 4 घंटे के भीतर डिलीवरी।',
    category: 'MILK',
    variantLabel: '1 Litre',
    unit: 'litre',
    unitQuantity: 1,
    oneTimePrice: 120,
    subscriptionPrice: 110,
    subscriptionEnabled: true,
    taxRatePercent: 0,
    supportedPackaging: ['MILK_POUCH', 'GLASS_BOTTLE'],
    codAllowed: true,
    imageUrl: ASSETS.a2Milk,
    effectiveDate: TODAY,
    active: true,
    stockQty: 180,
    updatedAt: NOW
  },
  {
    id: 'cow-ghee-500g',
    sku: 'GG-GHEE-500G',
    nameEn: 'Shuddh Deshi Cow Ghee',
    nameMr: 'शुद्ध देशी गाय तूप',
    nameHi: 'शुद्ध देसी गाय घी',
    descriptionEn: 'Hand-churned cultured ghee simmered gently over slow heat in small batches.',
    descriptionMr: 'पारंपरिक शुद्ध देशी पद्धतीने दही घुसळून मंद आचेवर बनवलेले सुगंधी तूप.',
    descriptionHi: 'पारंपरिक शुद्ध देसी विधि से दही मथकर धीमी आंच पर बना दानेदार घी।',
    category: 'GHEE',
    variantLabel: '500 g',
    unit: 'gram',
    unitQuantity: 500,
    oneTimePrice: 900,
    subscriptionPrice: 850,
    subscriptionEnabled: true,
    taxRatePercent: 12,
    supportedPackaging: ['JAR'],
    codAllowed: true,
    imageUrl: ASSETS.cowGhee,
    effectiveDate: TODAY,
    active: true,
    stockQty: 65,
    updatedAt: NOW
  },
  {
    id: 'fresh-curd-500g',
    sku: 'GG-CURD-500G',
    nameEn: 'Matka Curd (Dahi)',
    nameMr: 'घट्ट मटका दही',
    nameHi: 'गाढ़ा मटका दही',
    descriptionEn: 'Naturally fermented thick dahi set overnight using heirloom starter culture.',
    descriptionMr: 'नैसर्गिक विरजणाने रात्रभर लावलेले घट्ट व मलाईदार मटका दही.',
    descriptionHi: 'प्राकृतिक जामन से रात भर जमाया हुआ गाढ़ा मलाईदार दही।',
    category: 'CURD',
    variantLabel: '500 g',
    unit: 'gram',
    unitQuantity: 500,
    oneTimePrice: 60,
    subscriptionPrice: 55,
    subscriptionEnabled: true,
    taxRatePercent: 0,
    supportedPackaging: ['MATKA'],
    codAllowed: true,
    imageUrl: ASSETS.freshCurd,
    effectiveDate: TODAY,
    active: true,
    stockQty: 95,
    updatedAt: NOW
  },
  {
    id: 'masala-taak-500ml',
    sku: 'GG-TAAK-500ML',
    nameEn: 'Spiced Buttermilk (Taak)',
    nameMr: 'मसाला ताक',
    nameHi: 'मसाला छाछ',
    descriptionEn: 'Fresh traditionally churned buttermilk tempered lightly with roasted cumin and rock salt.',
    descriptionMr: 'पारंपरिक पद्धतीने घुसळून बनवलेले भाजलेले जिरे व सैंधव मीठ युक्त थंडगार ताक.',
    descriptionHi: 'भुना जीरा और सेंधा नमक के साथ पारंपरिक विधि से बनी ताज़ा छाछ।',
    category: 'BUTTERMILK',
    variantLabel: '500 ml',
    unit: 'ml',
    unitQuantity: 500,
    oneTimePrice: 40,
    subscriptionPrice: 35,
    subscriptionEnabled: true,
    taxRatePercent: 0,
    supportedPackaging: ['MILK_POUCH', 'GLASS_BOTTLE'],
    codAllowed: true,
    imageUrl: ASSETS.masalaTaak,
    effectiveDate: TODAY,
    active: true,
    stockQty: 120,
    updatedAt: NOW
  },
  {
    id: 'malai-paneer-250g',
    sku: 'GG-PNR-250G',
    nameEn: 'Fresh A2 Paneer',
    nameMr: 'ताजे A2 पनीर',
    nameHi: 'ताज़ा A2 पनीर',
    descriptionEn: 'Soft, non-elastic fresh paneer pressed daily from whole Gir cow milk.',
    descriptionMr: 'संपूर्ण गीर गाईच्या दुधापासून दररोज तयार केलेले मऊ व ताजे पनीर.',
    descriptionHi: 'गिर गाय के दूध से रोज़ाना तैयार किया गया नरम ताज़ा पनीर।',
    category: 'PANEER',
    variantLabel: '250 g',
    unit: 'gram',
    unitQuantity: 250,
    oneTimePrice: 140,
    subscriptionPrice: 128,
    subscriptionEnabled: true,
    taxRatePercent: 0,
    supportedPackaging: ['MILK_POUCH'],
    codAllowed: true,
    imageUrl: ASSETS.freshPaneer,
    effectiveDate: TODAY,
    active: true,
    stockQty: 50,
    updatedAt: NOW
  },
  {
    id: 'white-butter-250g',
    sku: 'GG-BTR-250G',
    nameEn: 'Cultured White Butter (Loni)',
    nameMr: 'ताजे देशी लोणी',
    nameHi: 'ताज़ा सफेद मक्खन (लोनी)',
    descriptionEn: 'Unsalted wooden-churned white butter with authentic farm aroma.',
    descriptionMr: 'लाकडी रवीने घुसळून काढलेले बिनमिठाचे ताजे देशी लोणी.',
    descriptionHi: 'लकड़ी की मथनी से निकाला गया बिना नमक का ताज़ा सफेद मक्खन।',
    category: 'BUTTER',
    variantLabel: '250 g',
    unit: 'gram',
    unitQuantity: 250,
    oneTimePrice: 220,
    subscriptionPrice: 205,
    subscriptionEnabled: true,
    taxRatePercent: 12,
    supportedPackaging: ['MATKA'],
    codAllowed: true,
    imageUrl: ASSETS.whiteButter,
    effectiveDate: TODAY,
    active: true,
    stockQty: 40,
    updatedAt: NOW
  }
];

export const DEFAULT_BOTTLE_INVENTORY: BottleInventory = {
  id: 'glass-bottle-1l',
  sku: 'PKG-BTL-1L',
  sizeLabel: '1 Litre Clear Glass',
  available: 640,
  issued: 185,
  returned: 24,
  inspectionPending: 12,
  accepted: 18,
  damaged: 4,
  lost: 2,
  sanitizationPending: 9,
  readyForReuse: 615,
  updatedAt: NOW
};

export const DEFAULT_PACKAGING_INVENTORY: PackagingInventoryRecord[] = [
  {
    id: 'inv-pouch-1l',
    packagingId: 'MILK_POUCH',
    sku: 'PKG-POUCH-1L',
    availableQty: 4200,
    reservedQty: 190,
    damagedQty: 18,
    reorderLevel: 1000,
    updatedAt: NOW
  },
  {
    id: 'inv-bottle-1l',
    packagingId: 'GLASS_BOTTLE',
    sku: 'PKG-BTL-1L',
    availableQty: 640,
    reservedQty: 185,
    damagedQty: 4,
    reorderLevel: 150,
    updatedAt: NOW
  },
  {
    id: 'inv-jar-500g',
    packagingId: 'JAR',
    sku: 'PKG-JAR-500G',
    availableQty: 310,
    reservedQty: 24,
    damagedQty: 2,
    reorderLevel: 75,
    updatedAt: NOW
  },
  {
    id: 'inv-matka-500g',
    packagingId: 'MATKA',
    sku: 'PKG-MTK-500G',
    availableQty: 480,
    reservedQty: 45,
    damagedQty: 6,
    reorderLevel: 100,
    updatedAt: NOW
  }
];
