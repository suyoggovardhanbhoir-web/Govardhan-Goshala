export type LangCode = 'mr' | 'hi' | 'en';

export type PurchaseType = 'ONE_TIME' | 'SUBSCRIPTION';
export type PackagingCode = 'MILK_POUCH' | 'GLASS_BOTTLE' | 'JAR' | 'MATKA';
export type PaymentMethod = 'ONLINE_UPI' | 'RAZORPAY' | 'COD';
export type PaymentStatus =
  | 'PENDING'
  | 'AUTHORIZED'
  | 'PAID'
  | 'FAILED'
  | 'REFUND_PENDING'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED'
  | 'COD_DUE'
  | 'COD_COLLECTED'
  | 'CANCELLED';

export type DeliveryStatus = 'PLACED' | 'CONFIRMED' | 'PACKED' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED';
export type BottleStatus =
  | 'REQUESTED'
  | 'COLLECTED'
  | 'INSPECTION_PENDING'
  | 'ACCEPTED'
  | 'DAMAGED'
  | 'LOST'
  | 'SANITIZATION_PENDING'
  | 'READY_FOR_REUSE'
  | 'REJECTED';

export interface Product {
  id: string;
  sku: string;
  nameEn: string;
  nameMr: string;
  nameHi: string;
  descriptionEn: string;
  descriptionMr: string;
  descriptionHi: string;
  category: 'MILK' | 'GHEE' | 'CURD' | 'BUTTERMILK' | 'PANEER' | 'BUTTER';
  variantLabel: string;
  unit: 'ml' | 'litre' | 'gram' | 'kg';
  unitQuantity: number;
  oneTimePrice: number;
  subscriptionPrice: number;
  subscriptionEnabled: boolean;
  taxRatePercent: number;
  supportedPackaging: PackagingCode[];
  codAllowed: boolean;
  imageUrl: string;
  effectiveDate: string;
  active: boolean;
  stockQty: number;
  updatedAt: string;
}

export interface PackagingType {
  id: PackagingCode;
  code: PackagingCode;
  sku: string;
  nameEn: string;
  nameMr: string;
  nameHi: string;
  sizeLabel: string;
  packagingCharge: number;
  depositAmount: number;
  refundAmount: number;
  damageCharge: number;
  isReusable: boolean;
  returnPolicy: string;
  active: boolean;
}

export interface BottleInventory {
  id: string;
  sku: string;
  sizeLabel: string;
  available: number;
  issued: number;
  returned: number;
  inspectionPending: number;
  accepted: number;
  damaged: number;
  lost: number;
  sanitizationPending: number;
  readyForReuse: number;
  updatedAt: string;
}

export interface BottleLedger {
  id: string;
  userId: string;
  customerName: string;
  bottleType: string;
  qtyIssued: number;
  qtyReturned: number;
  qtyDamaged: number;
  qtyLost: number;
  qtyOutstanding: number;
  depositCollected: number;
  depositCredited: number;
  damageCharges: number;
  currentDepositBalance: number;
  updatedAt: string;
}

export interface BottleReturn {
  id: string;
  userId: string;
  customerName: string;
  address: string;
  requestedQty: number;
  collectedQty: number;
  acceptedQty: number;
  damagedQty: number;
  depositPerBottle: number;
  damageChargePerBottle: number;
  refundAmount: number;
  refundMethod: 'WALLET' | 'ORIGINAL_PAYMENT';
  refundProcessed: boolean;
  status: BottleStatus;
  deliveryPartnerId?: string;
  notes?: string;
  receiptNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  key: string;
  product: Product;
  purchaseType: PurchaseType;
  packagingType: PackagingCode;
  quantity: number;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  address: string;
  pincode: string;
  purchaseType: PurchaseType;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  deliveryStatus: DeliveryStatus;
  deliveryPartnerId?: string;
  deliveryMode: 'OWN' | 'THIRD_PARTY';
  deliveryInstructions?: string;
  customerId?: string;
  customerType?: CustomerType;
  billingMode?: 'ADD_TO_BILL' | 'IMMEDIATE';
  productSubtotal: number;
  packagingCharges: number;
  bottleDeposits: number;
  deliveryCharges: number;
  taxes: number;
  discount: number;
  walletCreditApplied: number;
  finalPayable: number;
  bottleCountIssued: number;
  itemSummary: string;
  packagingSummary: string;
  items: {
    productId: string;
    productName: string;
    purchaseType: PurchaseType;
    quantity: number;
    unitPrice: number;
    packagingType: PackagingCode;
    packagingCharge: number;
    bottleDeposit: number;
    taxAmount: number;
    lineTotal: number;
  }[];
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionRecord {
  id: string;
  userId: string;
  customerName: string;
  productId: string;
  productName: string;
  packagingType: 'MILK_POUCH' | 'GLASS_BOTTLE';
  quantityPerDelivery: number;
  frequency: 'DAILY' | 'ALTERNATE' | 'WEEKDAYS';
  billingMethod: 'PREPAID_WEEKLY' | 'PREPAID_MONTHLY' | 'MONTHLY_BILLING' | 'PAY_PER_DELIVERY' | 'AUTHORIZED_MANDATE';
  unitSubscriptionPrice: number;
  bottleDepositPerUnit: number;
  deliveriesPerCycle: number;
  cycleAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  paymentStatus: PaymentStatus;
  status: 'ACTIVE' | 'PAUSED' | 'CANCELLED';
  startDate: string;
  address: string;
  pincode: string;
  createdAt: string;
  updatedAt: string;
}

export interface CodCollection {
  id: string;
  orderId: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  amountDue: number;
  amountCollected: number;
  status: 'COD_DUE' | 'COD_COLLECTED' | 'RECONCILED';
  deliveryPartnerId?: string;
  deliveryPartnerName?: string;
  receiptNumber?: string;
  collectedAt?: string;
  reconciledAt?: string;
}

export interface CustomerWallet {
  id: string;
  userId: string;
  balance: number;
  totalCredited: number;
  totalUsed: number;
  updatedAt: string;
}

export interface WalletTransaction {
  id: string;
  userId: string;
  type: 'BOTTLE_DEPOSIT_CREDIT' | 'ORDER_PAYMENT' | 'REFUND_CREDIT' | 'ADMIN_ADJUSTMENT';
  amount: number;
  referenceId: string;
  description: string;
  createdAt: string;
}

export interface PricingHistoryRecord {
  id: string;
  productId: string;
  productName: string;
  oldOneTimePrice: number;
  newOneTimePrice: number;
  oldSubscriptionPrice: number;
  newSubscriptionPrice: number;
  effectiveDate: string;
  changedBy: string;
  reason: string;
  createdAt: string;
}

export interface BusinessSettings {
  id: string;
  brandLogoUrl?: string;
  heroBannerUrl?: string;
  taglineMr?: string;
  taglineEn?: string;
  taglineHi?: string;
  contactPhone?: string;
  contactEmail?: string;
  contactAddress?: string;
  codEnabled: boolean;
  codMinOrder: number;
  codMaxOrder: number;
  allowedPincodes: string[];
  deliveryFee: number;
  freeDeliveryAbove: number;
  deliveryCutoffTime?: string;
  holidays?: string[];
  defaultBottleDeposit: number;
  defaultBottleRefund: number;
  defaultBottleDamageCharge: number;
  deliveryMode: 'OWN' | 'THIRD_PARTY';
  subscriptionBillingMethods: string[];
  testimonials?: TestimonialItem[];
  updatedAt: string;
}

export interface TestimonialItem {
  id: string;
  name: string;
  meta: string;
  quote: string;
}

export interface CategoryRecord {
  id: string;
  slug: string;
  nameEn: string;
  nameMr: string;
  nameHi: string;
  descriptionEn: string;
  sortOrder: number;
  active: boolean;
}

export interface ServiceablePincode {
  id: string;
  pincode: string;
  city: string;
  district: string;
  state: string;
  codAllowed: boolean;
  morningDelivery: boolean;
  active: boolean;
}

export interface CouponRecord {
  id: string;
  code: string;
  type: 'PERCENT' | 'FLAT';
  value: number;
  minSubtotal: number;
  description: string;
  active: boolean;
}

export interface CustomerAddress {
  id: string;
  userId: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
  isDefault: boolean;
  createdAt: string;
}

export interface WishlistItem {
  id: string;
  userId: string;
  productId: string;
  createdAt: string;
}

export interface SubscriptionDeliveryTask {
  id: string;
  subscriptionId: string;
  userId: string;
  customerName: string;
  productName: string;
  deliveryDate: string;
  quantity: number;
  packagingType: 'MILK_POUCH' | 'GLASS_BOTTLE';
  status: 'SCHEDULED' | 'SKIPPED' | 'PAUSED' | 'DELIVERED' | 'FAILED';
  address: string;
  pincode: string;
}

export interface StaffRoleRecord {
  id: string;
  email: string;
  name: string;
  role: 'SUPER_ADMIN' | 'MANAGER' | 'STAFF' | 'DELIVERY_PARTNER';
  phone?: string;
  active: boolean;
  assignedAt: string;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  orderId: string;
  userId: string;
  customerName: string;
  productSubtotal: number;
  packagingCharges: number;
  bottleDeposits: number;
  deliveryCharges: number;
  taxes: number;
  discount: number;
  walletCreditApplied: number;
  finalPayable: number;
  paymentMethod: string;
  paymentStatus: string;
  issuedAt: string;
}

export interface RefundRecord {
  id: string;
  userId: string;
  orderId?: string;
  returnId?: string;
  amount: number;
  reason: string;
  method: 'WALLET' | 'ORIGINAL_PAYMENT';
  status: 'PENDING' | 'APPROVED' | 'PROCESSED' | 'FAILED';
  authorizedBy: string;
  createdAt: string;
}

export interface PackagingInventoryRecord {
  id: string;
  packagingId: PackagingCode;
  sku: string;
  availableQty: number;
  reservedQty: number;
  damagedQty: number;
  reorderLevel: number;
  updatedAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export type CustomerType = 'REGULAR' | 'RANDOM';

export interface VillageOption {
  id: string;
  nameMr: string;
  nameHi: string;
  nameEn: string;
  pincode: string;
  district: string;
}

export interface CustomerRecord {
  id: string;
  name: string;
  phone: string;
  customerType: CustomerType;
  village: string;
  address: string;
  pincode: string;
  state: 'Maharashtra';
  preferredProductId: string;
  preferredProductName: string;
  dailyQty: number;
  packagingType: 'MILK_POUCH' | 'GLASS_BOTTLE';
  paymentPreference: 'COD' | 'ONLINE_UPI';
  active: boolean;
  notes: string;
  source: 'MANUAL' | 'UPLOAD';
  createdAt: string;
  updatedAt: string;
}

export interface CustomerDirectoryEntry {
  id: string;
  name: string;
  customerType: CustomerType;
  village: string;
  pincode: string;
  active: boolean;
  updatedAt: string;
}

export interface WhatsAppLeadRecord {
  id: string;
  userId: string;
  name: string;
  phone: string;
  customerType: CustomerType;
  village: string;
  pincode: string;
  lastOrderNumber: string;
  optedIn: boolean;
  createdAt: string;
}
