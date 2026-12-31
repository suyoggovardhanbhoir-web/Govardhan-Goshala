import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  DEFAULT_BOTTLE_INVENTORY,
  DEFAULT_CATEGORIES,
  DEFAULT_COUPONS,
  DEFAULT_PACKAGING_INVENTORY,
  DEFAULT_PACKAGING_TYPES,
  DEFAULT_PINCODES,
  DEFAULT_PRODUCTS,
  DEFAULT_SETTINGS
} from './defaults';
import {
  AuditLogRecord,
  BottleInventory,
  BottleLedger,
  BottleReturn,
  BusinessSettings,
  CategoryRecord,
  CodCollection,
  CouponRecord,
  CustomerAddress,
  CustomerDirectoryEntry,
  CustomerRecord,
  CustomerWallet,
  InvoiceRecord,
  OrderRecord,
  PackagingInventoryRecord,
  PackagingType,
  PricingHistoryRecord,
  Product,
  RefundRecord,
  ServiceablePincode,
  StaffRoleRecord,
  SubscriptionDeliveryTask,
  SubscriptionRecord,
  WalletTransaction,
  WhatsAppLeadRecord,
  WishlistItem
} from './types';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

// ---- Public Catalog Loads (Graceful Fallback to defaults before admin seeds) ----
export async function fetchCatalog(): Promise<{
  products: Product[];
  packagingTypes: PackagingType[];
  settings: BusinessSettings;
  categories: CategoryRecord[];
  pincodes: ServiceablePincode[];
  coupons: CouponRecord[];
}> {
  try {
    const [prodSnap, pkgSnap, setSnap, catSnap, pinSnap, cpnSnap] = await Promise.all([
      getDocs(query(collection(db, 'products'), limit(50))),
      getDocs(query(collection(db, 'packaging_types'), limit(20))),
      getDoc(doc(db, 'business_settings', 'default')),
      getDocs(query(collection(db, 'categories'), limit(30))),
      getDocs(query(collection(db, 'serviceable_pincodes'), limit(100))),
      getDocs(query(collection(db, 'coupons'), limit(40)))
    ]);

    return {
      products: prodSnap.empty ? DEFAULT_PRODUCTS : prodSnap.docs.map((d) => d.data() as Product),
      packagingTypes: pkgSnap.empty ? DEFAULT_PACKAGING_TYPES : pkgSnap.docs.map((d) => d.data() as PackagingType),
      settings: setSnap.exists() ? (setSnap.data() as BusinessSettings) : DEFAULT_SETTINGS,
      categories: catSnap.empty
        ? DEFAULT_CATEGORIES
        : catSnap.docs.map((d) => d.data() as CategoryRecord).sort((a, b) => a.sortOrder - b.sortOrder),
      pincodes: pinSnap.empty ? DEFAULT_PINCODES : pinSnap.docs.map((d) => d.data() as ServiceablePincode),
      coupons: cpnSnap.empty ? DEFAULT_COUPONS : cpnSnap.docs.map((d) => d.data() as CouponRecord)
    };
  } catch (err) {
    console.warn('Catalog fallback to default dairy items:', err);
    return {
      products: DEFAULT_PRODUCTS,
      packagingTypes: DEFAULT_PACKAGING_TYPES,
      settings: DEFAULT_SETTINGS,
      categories: DEFAULT_CATEGORIES,
      pincodes: DEFAULT_PINCODES,
      coupons: DEFAULT_COUPONS
    };
  }
}

// ---- Admin One-Click Initial Seed (Quota-safe & Idempotent) ----
export async function seedInitialCatalog(adminEmail: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    const now = new Date().toISOString();

    for (const p of DEFAULT_PRODUCTS) {
      batch.set(doc(db, 'products', p.id), { ...p, updatedAt: now }, { merge: true });
      batch.set(
        doc(db, 'product_pricing', p.id),
        {
          id: p.id,
          productId: p.id,
          oneTimePrice: p.oneTimePrice,
          subscriptionPrice: p.subscriptionPrice,
          subscriptionEnabled: p.subscriptionEnabled,
          effectiveDate: p.effectiveDate,
          existingSubscriptionPolicy: 'NOTIFY_7_DAYS',
          updatedAt: now
        },
        { merge: true }
      );
    }

    for (const cat of DEFAULT_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), cat, { merge: true });
    }
    for (const pin of DEFAULT_PINCODES) {
      batch.set(doc(db, 'serviceable_pincodes', pin.id), pin, { merge: true });
    }
    for (const cpn of DEFAULT_COUPONS) {
      batch.set(doc(db, 'coupons', cpn.id), cpn, { merge: true });
    }
    for (const pkg of DEFAULT_PACKAGING_TYPES) {
      batch.set(doc(db, 'packaging_types', pkg.id), pkg, { merge: true });
    }

    batch.set(doc(db, 'bottle_inventory', DEFAULT_BOTTLE_INVENTORY.id), {
      ...DEFAULT_BOTTLE_INVENTORY,
      updatedAt: now
    });

    for (const inv of DEFAULT_PACKAGING_INVENTORY) {
      batch.set(doc(db, 'packaging_inventory', inv.id), { ...inv, updatedAt: now });
    }

    batch.set(doc(db, 'business_settings', 'default'), { ...DEFAULT_SETTINGS, updatedAt: now });

    const auditId = makeId('aud');
    batch.set(doc(db, 'audit_logs', auditId), {
      id: auditId,
      actorEmail: adminEmail,
      action: 'SEED_CATALOG',
      entityType: 'SYSTEM',
      entityId: 'default',
      details: `Seeded ${DEFAULT_PRODUCTS.length} products, ${DEFAULT_CATEGORIES.length} categories, ${DEFAULT_PINCODES.length} PIN codes, and ${DEFAULT_COUPONS.length} coupons.`,
      createdAt: now
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'products/seed');
  }
}

// ---- Ensure User Profile ----
export async function ensureUserProfile(user: {
  uid: string;
  email: string | null;
  displayName: string | null;
}, role: 'CUSTOMER' | 'ADMIN' | 'DELIVERY_PARTNER' = 'CUSTOMER'): Promise<void> {
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    const now = new Date().toISOString();
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: (user.displayName || 'Goshala Customer').slice(0, 120),
        email: (user.email || 'unknown@govardhan.in').slice(0, 180),
        role: 'CUSTOMER', // Rules require CUSTOMER on self-create
        preferredLang: 'mr',
        createdAt: now,
        updatedAt: now
      });
    } else if (role === 'ADMIN' && snap.data().role !== 'ADMIN') {
      // Admin email is checked directly inside Firestore rules
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }
}

// ---- Fetch Customer Personal Data ----
export async function fetchCustomerData(uid: string): Promise<{
  orders: OrderRecord[];
  subscriptions: SubscriptionRecord[];
  bottleReturns: BottleReturn[];
  bottleLedger: BottleLedger | null;
  wallet: CustomerWallet | null;
  walletTxs: WalletTransaction[];
  invoices: InvoiceRecord[];
}> {
  try {
    const [ordSnap, subSnap, retSnap, ledSnap, walSnap, wtxSnap, invSnap] = await Promise.all([
      getDocs(query(collection(db, 'orders'), where('userId', '==', uid), limit(50))),
      getDocs(query(collection(db, 'subscriptions'), where('userId', '==', uid), limit(30))),
      getDocs(query(collection(db, 'bottle_returns'), where('userId', '==', uid), limit(30))),
      getDocs(query(collection(db, 'bottle_ledger'), where('userId', '==', uid), limit(10))),
      getDocs(query(collection(db, 'customer_wallets'), where('userId', '==', uid), limit(5))),
      getDocs(query(collection(db, 'wallet_transactions'), where('userId', '==', uid), limit(40))),
      getDocs(query(collection(db, 'invoices'), where('userId', '==', uid), limit(50)))
    ]);

    return {
      orders: ordSnap.docs.map((d) => d.data() as OrderRecord).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      subscriptions: subSnap.docs.map((d) => d.data() as SubscriptionRecord).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      bottleReturns: retSnap.docs.map((d) => d.data() as BottleReturn).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      bottleLedger: ledSnap.empty ? null : (ledSnap.docs[0].data() as BottleLedger),
      wallet: walSnap.empty ? null : (walSnap.docs[0].data() as CustomerWallet),
      walletTxs: wtxSnap.docs.map((d) => d.data() as WalletTransaction).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      invoices: invSnap.docs.map((d) => d.data() as InvoiceRecord).sort((a, b) => b.issuedAt.localeCompare(a.issuedAt))
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `customer/${uid}`);
  }
}

// ---- Fetch Admin / Operations Data ----
export async function fetchAdminData(): Promise<{
  orders: OrderRecord[];
  subscriptions: SubscriptionRecord[];
  bottleReturns: BottleReturn[];
  bottleLedgers: BottleLedger[];
  bottleInventory: BottleInventory | null;
  packagingInventory: PackagingInventoryRecord[];
  codCollections: CodCollection[];
  pricingHistory: PricingHistoryRecord[];
  refunds: RefundRecord[];
  auditLogs: AuditLogRecord[];
  wallets: CustomerWallet[];
}> {
  try {
    const [
      ordSnap,
      subSnap,
      retSnap,
      ledSnap,
      btlSnap,
      pkgSnap,
      codSnap,
      histSnap,
      refSnap,
      audSnap,
      walSnap
    ] = await Promise.all([
      getDocs(query(collection(db, 'orders'), limit(100))),
      getDocs(query(collection(db, 'subscriptions'), limit(100))),
      getDocs(query(collection(db, 'bottle_returns'), limit(100))),
      getDocs(query(collection(db, 'bottle_ledger'), limit(100))),
      getDoc(doc(db, 'bottle_inventory', DEFAULT_BOTTLE_INVENTORY.id)),
      getDocs(query(collection(db, 'packaging_inventory'), limit(20))),
      getDocs(query(collection(db, 'cod_collections'), limit(100))),
      getDocs(query(collection(db, 'pricing_history'), limit(100))),
      getDocs(query(collection(db, 'refunds'), limit(50))),
      getDocs(query(collection(db, 'audit_logs'), limit(80))),
      getDocs(query(collection(db, 'customer_wallets'), limit(100)))
    ]);

    return {
      orders: ordSnap.docs.map((d) => d.data() as OrderRecord).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      subscriptions: subSnap.docs.map((d) => d.data() as SubscriptionRecord).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      bottleReturns: retSnap.docs.map((d) => d.data() as BottleReturn).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      bottleLedgers: ledSnap.docs.map((d) => d.data() as BottleLedger),
      bottleInventory: btlSnap.exists() ? (btlSnap.data() as BottleInventory) : DEFAULT_BOTTLE_INVENTORY,
      packagingInventory: pkgSnap.empty ? DEFAULT_PACKAGING_INVENTORY : pkgSnap.docs.map((d) => d.data() as PackagingInventoryRecord),
      codCollections: codSnap.docs.map((d) => d.data() as CodCollection).sort((a, b) => (b.collectedAt || '').localeCompare(a.collectedAt || '')),
      pricingHistory: histSnap.docs.map((d) => d.data() as PricingHistoryRecord).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      refunds: refSnap.docs.map((d) => d.data() as RefundRecord).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      auditLogs: audSnap.docs.map((d) => d.data() as AuditLogRecord).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      wallets: walSnap.docs.map((d) => d.data() as CustomerWallet)
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin/dashboard');
  }
}

// ---- Place Order (Atomic WriteBatch honoring COD Honesty & Price Snapshot) ----
export async function placeCustomerOrder(order: OrderRecord): Promise<InvoiceRecord> {
  try {
    const batch = writeBatch(db);
    const now = new Date().toISOString();

    batch.set(doc(db, 'orders', order.id), {
      ...order,
      updatedAt: now
    });

    for (const item of order.items) {
      const itemId = makeId('oi');
      const safeQty = Math.max(1, Math.min(100, Math.floor(Number(item.quantity) || 1)));
      const safeUnitPrice = Math.max(0, Number(item.unitPrice) || 0);
      const safePack = Math.max(0, Number(item.packagingCharge) || 0);
      const safeDep = Math.max(0, Number(item.bottleDeposit) || 0);
      const safeTax = Math.max(0, Number(item.taxAmount) || 0);
      batch.set(doc(db, 'order_items', itemId), {
        id: itemId,
        orderId: order.id,
        userId: order.userId,
        productId: String(item.productId || 'item').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128) || 'item',
        productName: String(item.productName || 'Product').slice(0, 120),
        quantity: safeQty,
        purchaseType: item.purchaseType === 'SUBSCRIPTION' ? 'SUBSCRIPTION' : 'ONE_TIME',
        unitPrice: safeUnitPrice,
        packagingType: item.packagingType,
        packagingCharge: safePack,
        bottleDeposit: safeDep,
        taxAmount: safeTax,
        lineTotal: Math.max(0, Number(item.lineTotal) || (safeUnitPrice * safeQty + safePack + safeDep + safeTax))
      });
    }

    const payId = makeId('pay');
    batch.set(doc(db, 'payments', payId), {
      id: payId,
      orderId: order.id,
      userId: order.userId,
      method: order.paymentMethod,
      amount: order.finalPayable,
      status: order.paymentMethod === 'COD' ? 'COD_DUE' : 'PENDING',
      idempotencyKey: `idem-${order.id}`,
      createdAt: now,
      updatedAt: now
    });

    if (order.paymentMethod === 'COD') {
      const codId = makeId('cod');
      batch.set(doc(db, 'cod_collections', codId), {
        id: codId,
        orderId: order.id,
        orderNumber: order.orderNumber,
        userId: order.userId,
        customerName: order.customerName,
        amountDue: order.finalPayable,
        amountCollected: 0,
        status: 'COD_DUE'
      });
    }

    const invId = makeId('inv');
    const invoice: InvoiceRecord = {
      id: invId,
      invoiceNumber: `INV-${order.orderNumber}`,
      orderId: order.id,
      userId: order.userId,
      customerName: order.customerName,
      productSubtotal: order.productSubtotal,
      packagingCharges: order.packagingCharges,
      bottleDeposits: order.bottleDeposits,
      deliveryCharges: order.deliveryCharges,
      taxes: order.taxes,
      discount: order.discount,
      walletCreditApplied: order.walletCreditApplied,
      finalPayable: order.finalPayable,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      issuedAt: now
    };
    batch.set(doc(db, 'invoices', invId), invoice);

    // Automatically save buyer phone number to Admin-only WhatsApp leads for billing & promotions
    const rawPhone = (order.customerPhone || '').trim().replace(/[^0-9+\-\s]/g, '').slice(0, 24);
    const phoneDigits = rawPhone.replace(/\D/g, '');
    if (phoneDigits.length >= 10 && rawPhone.length >= 10) {
      const leadId = makeId('lead');
      const villageGuess = (order.address || '').split(' - ')[0]?.trim().slice(0, 100) || '';
      const lead: WhatsAppLeadRecord = {
        id: leadId,
        userId: order.userId,
        name: (order.customerName || 'Customer').trim().slice(0, 120),
        phone: rawPhone,
        customerType: order.customerType === 'REGULAR' ? 'REGULAR' : 'RANDOM',
        village: villageGuess,
        pincode: (order.pincode || '').trim().slice(0, 10),
        lastOrderNumber: order.orderNumber.slice(0, 64),
        optedIn: true,
        createdAt: now
      };
      batch.set(doc(db, 'whatsapp_leads', leadId), lead);
    }

    await batch.commit();
    return invoice;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `orders/${order.id}`);
  }
}

// ---- Create Subscription ----
export async function createSubscriptionRecord(sub: SubscriptionRecord): Promise<void> {
  try {
    await setDoc(doc(db, 'subscriptions', sub.id), sub);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `subscriptions/${sub.id}`);
  }
}

export async function updateSubscriptionStatus(id: string, status: 'ACTIVE' | 'PAUSED' | 'CANCELLED'): Promise<void> {
  try {
    await updateDoc(doc(db, 'subscriptions', id), {
      status,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `subscriptions/${id}`);
  }
}

// ---- Request Bottle Return (Customer) ----
export async function requestBottleReturn(ret: BottleReturn): Promise<void> {
  try {
    await setDoc(doc(db, 'bottle_returns', ret.id), ret);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `bottle_returns/${ret.id}`);
  }
}

// ---- Admin: Update Product Dual Pricing + Immutable History ----
export async function adminUpdateProductPricing(params: {
  product: Product;
  newOneTimePrice: number;
  newSubscriptionPrice: number;
  subscriptionEnabled: boolean;
  effectiveDate: string;
  reason: string;
  adminEmail: string;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    const now = new Date().toISOString();
    const { product } = params;

    batch.set(
      doc(db, 'products', product.id),
      {
        ...product,
        oneTimePrice: params.newOneTimePrice,
        subscriptionPrice: params.newSubscriptionPrice,
        subscriptionEnabled: params.subscriptionEnabled,
        effectiveDate: params.effectiveDate,
        updatedAt: now
      },
      { merge: true }
    );

    batch.set(
      doc(db, 'product_pricing', product.id),
      {
        id: product.id,
        productId: product.id,
        oneTimePrice: params.newOneTimePrice,
        subscriptionPrice: params.newSubscriptionPrice,
        subscriptionEnabled: params.subscriptionEnabled,
        effectiveDate: params.effectiveDate,
        existingSubscriptionPolicy: 'NOTIFY_7_DAYS',
        updatedAt: now
      },
      { merge: true }
    );

    const histId = makeId('ph');
    batch.set(doc(db, 'pricing_history', histId), {
      id: histId,
      productId: product.id,
      productName: product.nameEn,
      oldOneTimePrice: product.oneTimePrice,
      newOneTimePrice: params.newOneTimePrice,
      oldSubscriptionPrice: product.subscriptionPrice,
      newSubscriptionPrice: params.newSubscriptionPrice,
      effectiveDate: params.effectiveDate,
      changedBy: params.adminEmail,
      reason: params.reason.slice(0, 240) || 'Admin price revision',
      createdAt: now
    });

    const audId = makeId('aud');
    batch.set(doc(db, 'audit_logs', audId), {
      id: audId,
      actorEmail: params.adminEmail,
      action: 'UPDATE_PRICING',
      entityType: 'PRODUCT',
      entityId: product.id,
      details: `${product.nameEn}: OneTime ₹${product.oneTimePrice}→₹${params.newOneTimePrice}, Sub ₹${product.subscriptionPrice}→₹${params.newSubscriptionPrice}`,
      createdAt: now
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `products/${params.product.id}`);
  }
}

// ---- Admin: Update Business Settings (COD / Bottle Deposit / Delivery) ----
export async function adminSaveBusinessSettings(settings: BusinessSettings, adminEmail: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    const now = new Date().toISOString();
    batch.set(doc(db, 'business_settings', 'default'), { ...settings, updatedAt: now });
    batch.set(
      doc(db, 'packaging_types', 'GLASS_BOTTLE'),
      {
        ...DEFAULT_PACKAGING_TYPES[1],
        depositAmount: settings.defaultBottleDeposit,
        refundAmount: settings.defaultBottleRefund,
        damageCharge: settings.defaultBottleDamageCharge
      },
      { merge: true }
    );
    const audId = makeId('aud');
    batch.set(doc(db, 'audit_logs', audId), {
      id: audId,
      actorEmail: adminEmail,
      action: 'UPDATE_SETTINGS',
      entityType: 'BUSINESS_SETTINGS',
      entityId: 'default',
      details: `COD=${settings.codEnabled}, BottleDeposit=₹${settings.defaultBottleDeposit}, DeliveryMode=${settings.deliveryMode}`,
      createdAt: now
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'business_settings/default');
  }
}

// ---- Admin: Issue Bottles to Customer Ledger on Delivery ----
export async function adminMarkOrderDelivered(order: OrderRecord, adminEmail: string): Promise<void> {
  try {
    await runTransaction(db, async (tx) => {
      const now = new Date().toISOString();
      const orderRef = doc(db, 'orders', order.id);
      const ordSnap = await tx.get(orderRef);
      if (!ordSnap.exists()) throw new Error('Order not found');
      const existingOrd = ordSnap.data() as OrderRecord;
      if (existingOrd.deliveryStatus === 'DELIVERED') return;

      const ledgerRef = doc(db, 'bottle_ledger', existingOrd.userId);
      const invRef = doc(db, 'bottle_inventory', DEFAULT_BOTTLE_INVENTORY.id);
      const ledSnap = existingOrd.bottleCountIssued > 0 ? await tx.get(ledgerRef) : null;
      const invSnap = existingOrd.bottleCountIssued > 0 ? await tx.get(invRef) : null;

      tx.update(orderRef, {
        deliveryStatus: 'DELIVERED',
        updatedAt: now
      });

      if (existingOrd.bottleCountIssued > 0) {
        const currentLed: BottleLedger = ledSnap?.exists()
          ? (ledSnap.data() as BottleLedger)
          : {
              id: existingOrd.userId,
              userId: existingOrd.userId,
              customerName: existingOrd.customerName,
              bottleType: 'GLASS_BOTTLE_1L',
              qtyIssued: 0,
              qtyReturned: 0,
              qtyDamaged: 0,
              qtyLost: 0,
              qtyOutstanding: 0,
              depositCollected: 0,
              depositCredited: 0,
              damageCharges: 0,
              currentDepositBalance: 0,
              updatedAt: now
            };

        tx.set(ledgerRef, {
          ...currentLed,
          qtyIssued: currentLed.qtyIssued + existingOrd.bottleCountIssued,
          qtyOutstanding: currentLed.qtyOutstanding + existingOrd.bottleCountIssued,
          depositCollected: currentLed.depositCollected + existingOrd.bottleDeposits,
          currentDepositBalance: currentLed.currentDepositBalance + existingOrd.bottleDeposits,
          updatedAt: now
        });

        if (invSnap?.exists()) {
          const curInv = invSnap.data() as BottleInventory;
          tx.update(invRef, {
            available: Math.max(0, curInv.available - existingOrd.bottleCountIssued),
            issued: curInv.issued + existingOrd.bottleCountIssued,
            readyForReuse: Math.max(0, curInv.readyForReuse - existingOrd.bottleCountIssued),
            updatedAt: now
          });
        }
      }

      const audId = makeId('aud');
      tx.set(doc(db, 'audit_logs', audId), {
        id: audId,
        actorEmail: adminEmail,
        action: 'MARK_DELIVERED',
        entityType: 'ORDER',
        entityId: order.id,
        details: `Delivered ${order.orderNumber}, issued ${existingOrd.bottleCountIssued} glass bottles.`,
        createdAt: now
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `orders/${order.id}`);
  }
}

// ---- Admin: Real-Time Orders Subscription ----
export function subscribeToAdminOrders(
  onUpdate: (orders: OrderRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'orders'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as OrderRecord)
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onUpdate(list);
    },
    (err) => {
      console.warn('Real-time admin orders listener error:', err);
      onError?.(err);
    }
  );
}

// ---- Admin: Update Order Delivery Status (PLACED / CONFIRMED / PACKED / OUT_FOR_DELIVERY / DELIVERED / CANCELLED) ----
export async function adminUpdateOrderDeliveryStatus(
  orderId: string,
  deliveryStatus: OrderRecord['deliveryStatus'],
  adminEmail: string
): Promise<void> {
  try {
    const now = new Date().toISOString();
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', orderId), {
      deliveryStatus,
      updatedAt: now
    });
    const audId = makeId('aud');
    batch.set(doc(db, 'audit_logs', audId), {
      id: audId,
      actorEmail: adminEmail,
      action: 'UPDATE_ORDER_STATUS',
      entityType: 'ORDER',
      entityId: orderId,
      details: `Updated order delivery status to ${deliveryStatus}.`,
      createdAt: now
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

// ---- Delivery Partner: Record Bottle Collection ----
export async function recordBottleCollection(params: {
  returnId: string;
  collectedQty: number;
  damagedQty: number;
  partnerId: string;
  notes: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'bottle_returns', params.returnId), {
      collectedQty: Math.max(0, Math.floor(params.collectedQty)),
      damagedQty: Math.max(0, Math.floor(params.damagedQty)),
      status: 'INSPECTION_PENDING',
      deliveryPartnerId: params.partnerId,
      notes: params.notes.slice(0, 300),
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `bottle_returns/${params.returnId}`);
  }
}

// ---- Admin: Atomic Inspection + Prevent Duplicate Refund + Credit Wallet + Ledger Sync ----
export async function adminApproveBottleReturn(params: {
  returnId: string;
  acceptedQty: number;
  damagedQty: number;
  damageChargePerBottle: number;
  depositPerBottle: number;
  adminEmail: string;
  remarks: string;
}): Promise<number> {
  let creditedAmount = 0;
  try {
    await runTransaction(db, async (tx) => {
      const now = new Date().toISOString();
      const retRef = doc(db, 'bottle_returns', params.returnId);
      const retSnap = await tx.get(retRef);
      if (!retSnap.exists()) throw new Error('Bottle return record not found');
      const ret = retSnap.data() as BottleReturn;
      if (ret.refundProcessed) {
        throw new Error('Duplicate refund blocked: deposit was already credited for this return.');
      }

      const ledgerRef = doc(db, 'bottle_ledger', ret.userId);
      const walletRef = doc(db, 'customer_wallets', ret.userId);
      const invRef = doc(db, 'bottle_inventory', DEFAULT_BOTTLE_INVENTORY.id);

      const [ledSnap, walSnap, invSnap] = await Promise.all([
        tx.get(ledgerRef),
        tx.get(walletRef),
        tx.get(invRef)
      ]);

      const accepted = Math.max(0, Math.floor(params.acceptedQty));
      const damaged = Math.max(0, Math.floor(params.damagedQty));
      const grossDeposit = accepted * params.depositPerBottle;
      const damageFee = damaged * params.damageChargePerBottle;
      creditedAmount = Math.max(0, grossDeposit - damageFee);

      const receiptNumber = `BR-${Date.now().toString().slice(-6)}`;

      tx.update(retRef, {
        acceptedQty: accepted,
        damagedQty: damaged,
        damageChargePerBottle: params.damageChargePerBottle,
        depositPerBottle: params.depositPerBottle,
        refundAmount: creditedAmount,
        refundProcessed: true,
        status: accepted > 0 ? 'SANITIZATION_PENDING' : 'DAMAGED',
        receiptNumber,
        notes: params.remarks.slice(0, 300),
        updatedAt: now
      });

      const curLed: BottleLedger = ledSnap.exists()
        ? (ledSnap.data() as BottleLedger)
        : {
            id: ret.userId,
            userId: ret.userId,
            customerName: ret.customerName,
            bottleType: 'GLASS_BOTTLE_1L',
            qtyIssued: accepted + damaged,
            qtyReturned: 0,
            qtyDamaged: 0,
            qtyLost: 0,
            qtyOutstanding: accepted + damaged,
            depositCollected: (accepted + damaged) * params.depositPerBottle,
            depositCredited: 0,
            damageCharges: 0,
            currentDepositBalance: (accepted + damaged) * params.depositPerBottle,
            updatedAt: now
          };

      tx.set(ledgerRef, {
        ...curLed,
        qtyReturned: curLed.qtyReturned + accepted,
        qtyDamaged: curLed.qtyDamaged + damaged,
        qtyOutstanding: Math.max(0, curLed.qtyOutstanding - (accepted + damaged)),
        depositCredited: curLed.depositCredited + creditedAmount,
        damageCharges: curLed.damageCharges + damageFee,
        currentDepositBalance: Math.max(0, curLed.currentDepositBalance - (accepted * params.depositPerBottle)),
        updatedAt: now
      });

      const curWal: CustomerWallet = walSnap.exists()
        ? (walSnap.data() as CustomerWallet)
        : {
            id: ret.userId,
            userId: ret.userId,
            balance: 0,
            totalCredited: 0,
            totalUsed: 0,
            updatedAt: now
          };

      if (creditedAmount > 0) {
        tx.set(walletRef, {
          ...curWal,
          balance: curWal.balance + creditedAmount,
          totalCredited: curWal.totalCredited + creditedAmount,
          updatedAt: now
        });

        const wtxId = makeId('wtx');
        tx.set(doc(db, 'wallet_transactions', wtxId), {
          id: wtxId,
          userId: ret.userId,
          type: 'BOTTLE_DEPOSIT_CREDIT',
          amount: creditedAmount,
          referenceId: ret.id,
          description: `Glass bottle deposit credit (${accepted} accepted, ${damaged} damaged · ${receiptNumber})`,
          createdAt: now
        });

        const refId = makeId('ref');
        tx.set(doc(db, 'refunds', refId), {
          id: refId,
          userId: ret.userId,
          returnId: ret.id,
          amount: creditedAmount,
          reason: `Bottle return ${receiptNumber}`,
          method: ret.refundMethod,
          status: 'PROCESSED',
          authorizedBy: params.adminEmail,
          createdAt: now
        });
      }

      const inspId = makeId('insp');
      tx.set(doc(db, 'bottle_inspections', inspId), {
        id: inspId,
        returnId: ret.id,
        userId: ret.userId,
        acceptedQty: accepted,
        damagedQty: damaged,
        sanitizationStatus: accepted > 0 ? 'SANITIZATION_PENDING' : 'DISPOSED',
        inspectorEmail: params.adminEmail,
        remarks: params.remarks.slice(0, 300),
        inspectedAt: now
      });

      if (invSnap.exists()) {
        const curInv = invSnap.data() as BottleInventory;
        tx.update(invRef, {
          issued: Math.max(0, curInv.issued - (accepted + damaged)),
          returned: curInv.returned + accepted,
          accepted: curInv.accepted + accepted,
          damaged: curInv.damaged + damaged,
          sanitizationPending: curInv.sanitizationPending + accepted,
          updatedAt: now
        });
      }

      const audId = makeId('aud');
      tx.set(doc(db, 'audit_logs', audId), {
        id: audId,
        actorEmail: params.adminEmail,
        action: 'APPROVE_BOTTLE_RETURN',
        entityType: 'BOTTLE_RETURN',
        entityId: ret.id,
        details: `Accepted ${accepted}, damaged ${damaged}, credited ₹${creditedAmount} (${receiptNumber})`,
        createdAt: now
      });
    });
    return creditedAmount;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `bottle_returns/${params.returnId}`);
  }
}

// ---- Admin: Move Sanitized Bottles Back to Ready for Reuse ----
export async function adminMarkBottlesSanitized(qty: number, adminEmail: string): Promise<void> {
  try {
    await runTransaction(db, async (tx) => {
      const now = new Date().toISOString();
      const invRef = doc(db, 'bottle_inventory', DEFAULT_BOTTLE_INVENTORY.id);
      const snap = await tx.get(invRef);
      if (!snap.exists()) return;
      const inv = snap.data() as BottleInventory;
      const move = Math.min(inv.sanitizationPending, Math.max(0, Math.floor(qty)));
      if (move === 0) return;

      tx.update(invRef, {
        sanitizationPending: inv.sanitizationPending - move,
        readyForReuse: inv.readyForReuse + move,
        available: inv.available + move,
        updatedAt: now
      });

      const audId = makeId('aud');
      tx.set(doc(db, 'audit_logs', audId), {
        id: audId,
        actorEmail: adminEmail,
        action: 'BOTTLES_SANITIZED',
        entityType: 'BOTTLE_INVENTORY',
        entityId: DEFAULT_BOTTLE_INVENTORY.id,
        details: `Sanitized and moved ${move} bottles to READY_FOR_REUSE.`,
        createdAt: now
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'bottle_inventory');
  }
}

// ---- Delivery Partner: Confirm COD Cash Collection ----
export async function confirmCodCollected(params: {
  cod: CodCollection;
  partnerId: string;
  partnerName: string;
}): Promise<string> {
  const receiptNumber = `COD-${Date.now().toString().slice(-6)}`;
  const now = new Date().toISOString();
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'cod_collections', params.cod.id), {
      status: 'COD_COLLECTED',
      amountCollected: params.cod.amountDue,
      deliveryPartnerId: params.partnerId,
      deliveryPartnerName: params.partnerName,
      receiptNumber,
      collectedAt: now
    });
    batch.update(doc(db, 'orders', params.cod.orderId), {
      paymentStatus: 'COD_COLLECTED',
      deliveryStatus: 'DELIVERED',
      deliveryPartnerId: params.partnerId,
      updatedAt: now
    });
    await batch.commit();
    return receiptNumber;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `cod_collections/${params.cod.id}`);
  }
}

// ---- Admin: Reconcile COD ----
export async function adminReconcileCod(codId: string, adminEmail: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    const now = new Date().toISOString();
    batch.update(doc(db, 'cod_collections', codId), {
      status: 'RECONCILED',
      reconciledAt: now
    });
    const audId = makeId('aud');
    batch.set(doc(db, 'audit_logs', audId), {
      id: audId,
      actorEmail: adminEmail,
      action: 'RECONCILE_COD',
      entityType: 'COD_COLLECTION',
      entityId: codId,
      details: `Reconciled cash deposit for ${codId}.`,
      createdAt: now
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `cod_collections/${codId}`);
  }
}

// ---- Admin: Product CRUD ----
export async function adminUpsertProduct(product: Product, adminEmail: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    const now = new Date().toISOString();
    batch.set(doc(db, 'products', product.id), { ...product, updatedAt: now }, { merge: true });
    const audId = makeId('aud');
    batch.set(doc(db, 'audit_logs', audId), {
      id: audId,
      actorEmail: adminEmail,
      action: 'UPSERT_PRODUCT',
      entityType: 'PRODUCT',
      entityId: product.id,
      details: `Saved product ${product.nameEn} (${product.category}) — OneTime ₹${product.oneTimePrice}, Sub ₹${product.subscriptionPrice}`,
      createdAt: now
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `products/${product.id}`);
  }
}

export async function adminDeleteProduct(productId: string, adminEmail: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    const now = new Date().toISOString();
    batch.delete(doc(db, 'products', productId));
    const audId = makeId('aud');
    batch.set(doc(db, 'audit_logs', audId), {
      id: audId,
      actorEmail: adminEmail,
      action: 'DELETE_PRODUCT',
      entityType: 'PRODUCT',
      entityId: productId,
      details: `Deleted product ${productId}`,
      createdAt: now
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
  }
}

// ---- Admin: Categories CRUD ----
export async function adminUpsertCategory(cat: CategoryRecord): Promise<void> {
  try {
    await setDoc(doc(db, 'categories', cat.id), cat, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `categories/${cat.id}`);
  }
}

export async function adminDeleteCategory(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `categories/${id}`);
  }
}

// ---- Admin: Serviceable Maharashtra PIN Codes CRUD ----
export async function adminUpsertPincode(pin: ServiceablePincode): Promise<void> {
  try {
    await setDoc(doc(db, 'serviceable_pincodes', pin.id), { ...pin, state: 'Maharashtra' }, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `serviceable_pincodes/${pin.id}`);
  }
}

export async function adminDeletePincode(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'serviceable_pincodes', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `serviceable_pincodes/${id}`);
  }
}

// ---- Admin: Coupons CRUD ----
export async function adminUpsertCoupon(coupon: CouponRecord): Promise<void> {
  try {
    await setDoc(doc(db, 'coupons', coupon.id), { ...coupon, code: coupon.code.trim().toUpperCase() }, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `coupons/${coupon.id}`);
  }
}

export async function adminDeleteCoupon(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'coupons', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `coupons/${id}`);
  }
}

// ---- Admin: Staff Roles Management ----
export async function fetchStaffRoles(): Promise<StaffRoleRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'staff_roles'), limit(50)));
    return snap.docs.map((d) => d.data() as StaffRoleRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'staff_roles');
  }
}

export async function adminUpsertStaffRole(staff: StaffRoleRecord): Promise<void> {
  try {
    await setDoc(doc(db, 'staff_roles', staff.id), staff, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `staff_roles/${staff.id}`);
  }
}

// ---- Customer: Wishlist & Multiple Maharashtra Addresses ----
export async function fetchWishlist(uid: string): Promise<WishlistItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'wishlists'), where('userId', '==', uid), limit(50)));
    return snap.docs.map((d) => d.data() as WishlistItem);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'wishlists');
  }
}

export async function toggleWishlistItem(uid: string, productId: string, currentlySaved: boolean): Promise<void> {
  const wishId = `${uid}_${productId}`;
  try {
    if (currentlySaved) {
      await deleteDoc(doc(db, 'wishlists', wishId));
    } else {
      await setDoc(doc(db, 'wishlists', wishId), {
        id: wishId,
        userId: uid,
        productId,
        createdAt: new Date().toISOString()
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `wishlists/${wishId}`);
  }
}

export async function fetchCustomerAddresses(uid: string): Promise<CustomerAddress[]> {
  try {
    const snap = await getDocs(query(collection(db, 'addresses'), where('userId', '==', uid), limit(20)));
    return snap.docs.map((d) => d.data() as CustomerAddress);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'addresses');
  }
}

export async function saveCustomerAddress(addr: CustomerAddress): Promise<void> {
  if (addr.state !== 'Maharashtra') {
    throw new Error('Delivery is currently available strictly within Maharashtra, India.');
  }
  try {
    await setDoc(doc(db, 'addresses', addr.id), addr, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `addresses/${addr.id}`);
  }
}

export async function deleteCustomerAddress(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'addresses', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `addresses/${id}`);
  }
}

// ---- Idempotent Daily Subscription Delivery Task Generator (Excludes Paused/Cancelled/Holidays) ----
export async function generateDailySubscriptionDeliveries(params: {
  dateIso: string;
  subscriptions: SubscriptionRecord[];
  holidays: string[];
  adminEmail: string;
}): Promise<number> {
  if (params.holidays.includes(params.dateIso)) {
    return 0;
  }
  const targetDay = new Date(`${params.dateIso}T00:00:00`).getDay(); // 0=Sun..6=Sat
  const isWeekday = targetDay >= 1 && targetDay <= 5;
  const activeSubs = params.subscriptions.filter((s) => {
    if (s.status !== 'ACTIVE') return false;
    if (s.startDate && s.startDate > params.dateIso) return false;
    if (s.frequency === 'WEEKDAYS' && !isWeekday) return false;
    if (s.frequency === 'ALTERNATE') {
      const start = new Date(`${s.startDate || params.dateIso}T00:00:00`).getTime();
      const target = new Date(`${params.dateIso}T00:00:00`).getTime();
      const diffDays = Math.round((target - start) / 86400000);
      if (Math.abs(diffDays) % 2 !== 0) return false;
    }
    return true;
  });

  if (activeSubs.length === 0) return 0;

  let createdCount = 0;
  try {
    const batch = writeBatch(db);
    const now = new Date().toISOString();
    for (const sub of activeSubs) {
      // Deterministic ID prevents duplicate deliveries for same subscription + date!
      const taskId = `${sub.id}_${params.dateIso}`;
      const existing = await getDoc(doc(db, 'subscription_deliveries', taskId));
      if (existing.exists()) continue;

      const task: SubscriptionDeliveryTask = {
        id: taskId,
        subscriptionId: sub.id,
        userId: sub.userId,
        customerName: sub.customerName,
        productName: sub.productName,
        deliveryDate: params.dateIso,
        quantity: sub.quantityPerDelivery,
        packagingType: sub.packagingType,
        status: 'SCHEDULED',
        address: sub.address,
        pincode: sub.pincode
      };
      batch.set(doc(db, 'subscription_deliveries', taskId), task);
      createdCount += 1;
    }

    if (createdCount > 0) {
      const audId = makeId('aud');
      batch.set(doc(db, 'audit_logs', audId), {
        id: audId,
        actorEmail: params.adminEmail,
        action: 'GENERATE_SUB_DELIVERIES',
        entityType: 'SUBSCRIPTION_DELIVERY',
        entityId: params.dateIso,
        details: `Generated ${createdCount} unique delivery tasks for ${params.dateIso}.`,
        createdAt: now
      });
      await batch.commit();
    }
    return createdCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'subscription_deliveries');
  }
}

export async function fetchSubscriptionDeliveriesByDate(dateIso: string): Promise<SubscriptionDeliveryTask[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'subscription_deliveries'), where('deliveryDate', '==', dateIso), limit(100))
    );
    return snap.docs.map((d) => d.data() as SubscriptionDeliveryTask);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'subscription_deliveries');
  }
}

// ---- Admin: Regular & Random Customers CRUD + Bulk CSV Upload ----
function sanitizeCustomerPayload(c: CustomerRecord, now: string): CustomerRecord {
  const safeId = (c.id || makeId('cust')).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120) || makeId('cust');
  return {
    id: safeId,
    name: (c.name || '').trim().slice(0, 120),
    phone: (c.phone || '').trim().slice(0, 24),
    customerType: c.customerType === 'RANDOM' ? 'RANDOM' : 'REGULAR',
    village: (c.village || 'डोंबिवली पूर्व').trim().slice(0, 100),
    address: (c.address || '').trim().slice(0, 400),
    pincode: (c.pincode || '').trim().slice(0, 10),
    state: 'Maharashtra',
    preferredProductId: (c.preferredProductId || '').trim().slice(0, 128),
    preferredProductName: (c.preferredProductName || '').trim().slice(0, 120),
    dailyQty: Math.max(0, Number.isFinite(Number(c.dailyQty)) ? Number(c.dailyQty) : 1),
    packagingType: c.packagingType === 'GLASS_BOTTLE' ? 'GLASS_BOTTLE' : 'MILK_POUCH',
    paymentPreference: c.paymentPreference === 'ONLINE_UPI' ? 'ONLINE_UPI' : 'COD',
    active: c.active !== false,
    notes: (c.notes || '').trim().slice(0, 400),
    source: c.source === 'UPLOAD' ? 'UPLOAD' : 'MANUAL',
    createdAt: c.createdAt || now,
    updatedAt: now
  };
}

export async function fetchCustomers(): Promise<CustomerRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'customers'), limit(500)));
    return snap.docs
      .map((d) => d.data() as CustomerRecord)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'customers');
  }
}

function toDirectoryEntry(c: CustomerRecord): CustomerDirectoryEntry {
  return {
    id: c.id,
    name: c.name.slice(0, 120),
    customerType: c.customerType,
    village: c.village.slice(0, 100),
    pincode: c.pincode.slice(0, 10),
    active: c.active,
    updatedAt: c.updatedAt
  };
}

export async function fetchCustomerDirectory(): Promise<CustomerDirectoryEntry[]> {
  try {
    const snap = await getDocs(query(collection(db, 'customer_directory'), limit(500)));
    return snap.docs.map((d) => d.data() as CustomerDirectoryEntry).filter((c) => c.active);
  } catch {
    return [];
  }
}

export async function adminSyncCustomerDirectory(customers: CustomerRecord[]): Promise<void> {
  const CHUNK = 400;
  for (let i = 0; i < customers.length; i += CHUNK) {
    const slice = customers.slice(i, i + CHUNK);
    const batch = writeBatch(db);
    for (const c of slice) {
      batch.set(doc(db, 'customer_directory', c.id), toDirectoryEntry(c), { merge: true });
    }
    await batch.commit();
  }
}

export async function adminUpsertCustomer(customer: CustomerRecord, adminEmail: string): Promise<CustomerRecord> {
  const now = new Date().toISOString();
  const clean = sanitizeCustomerPayload(customer, now);
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'customers', clean.id), clean, { merge: true });
    batch.set(doc(db, 'customer_directory', clean.id), toDirectoryEntry(clean), { merge: true });
    const audId = makeId('aud');
    batch.set(doc(db, 'audit_logs', audId), {
      id: audId,
      actorEmail: adminEmail,
      action: 'UPSERT_CUSTOMER',
      entityType: 'CUSTOMER',
      entityId: clean.id,
      details: `${clean.name} (${clean.customerType}) — ${clean.village} ${clean.pincode}`,
      createdAt: now
    });
    await batch.commit();
    return clean;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `customers/${clean.id}`);
  }
}

export async function adminBulkImportCustomers(
  customers: Omit<CustomerRecord, 'id' | 'createdAt' | 'updatedAt' | 'source' | 'state'>[],
  adminEmail: string
): Promise<CustomerRecord[]> {
  const now = new Date().toISOString();
  const prepared: CustomerRecord[] = customers
    .filter((c) => (c.name || '').trim().length > 0)
    .map((c, idx) =>
      sanitizeCustomerPayload(
        {
          ...c,
          id: makeId(`cust${idx}`),
          state: 'Maharashtra',
          source: 'UPLOAD',
          createdAt: now,
          updatedAt: now
        },
        now
      )
    );

  if (prepared.length === 0) return [];

  try {
    const CHUNK = 200;
    for (let i = 0; i < prepared.length; i += CHUNK) {
      const slice = prepared.slice(i, i + CHUNK);
      const batch = writeBatch(db);
      for (const rec of slice) {
        batch.set(doc(db, 'customers', rec.id), rec, { merge: true });
        batch.set(doc(db, 'customer_directory', rec.id), toDirectoryEntry(rec), { merge: true });
      }
      if (i === 0) {
        const audId = makeId('aud');
        batch.set(doc(db, 'audit_logs', audId), {
          id: audId,
          actorEmail: adminEmail,
          action: 'BULK_IMPORT_CUSTOMERS',
          entityType: 'CUSTOMER',
          entityId: 'bulk-upload',
          details: `Imported ${prepared.length} customers from CSV list.`,
          createdAt: now
        });
      }
      await batch.commit();
    }
    return prepared;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'customers/bulk');
  }
}

export async function adminDeleteCustomer(id: string, adminEmail: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    const now = new Date().toISOString();
    batch.delete(doc(db, 'customers', id));
    batch.delete(doc(db, 'customer_directory', id));
    const audId = makeId('aud');
    batch.set(doc(db, 'audit_logs', audId), {
      id: audId,
      actorEmail: adminEmail,
      action: 'DELETE_CUSTOMER',
      entityType: 'CUSTOMER',
      entityId: id,
      details: `Deleted customer ${id}`,
      createdAt: now
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `customers/${id}`);
  }
}

// ---- Admin: Auto-captured WhatsApp Buyer Leads ----
export async function fetchWhatsAppLeads(): Promise<WhatsAppLeadRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'whatsapp_leads'), limit(500)));
    return snap.docs
      .map((d) => d.data() as WhatsAppLeadRecord)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (err) {
    console.warn('Could not load whatsapp_leads:', err);
    return [];
  }
}

export async function adminImportPhonesToCustomers(
  entries: { name: string; phone: string; customerType: 'REGULAR' | 'RANDOM'; village: string; pincode: string }[],
  adminEmail: string
): Promise<number> {
  if (entries.length === 0) return 0;
  const rows = entries.map((e) => ({
    name: e.name.trim().slice(0, 120) || 'ग्राहक',
    phone: e.phone.trim().slice(0, 24),
    customerType: e.customerType,
    village: (e.village || 'डोंबिवली पूर्व').trim().slice(0, 100),
    address: '',
    pincode: (e.pincode || '421201').trim().slice(0, 10),
    preferredProductId: '',
    preferredProductName: 'देशी गीर गाय दूध',
    dailyQty: 1,
    packagingType: 'MILK_POUCH' as const,
    paymentPreference: 'COD' as const,
    active: true,
    notes: 'ऑटो-सेव्ह (ऑर्डरमधून)'
  }));
  const imported = await adminBulkImportCustomers(rows, adminEmail);
  return imported.length;
}
