import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { ShoppingBag } from 'lucide-react';
import { auth, googleProvider, INITIAL_ADMIN_EMAIL, testFirestoreConnection } from './lib/firebase';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_COUPONS,
  DEFAULT_PACKAGING_TYPES,
  DEFAULT_PINCODES,
  DEFAULT_PRODUCTS,
  DEFAULT_SETTINGS
} from './lib/defaults';
import {
  adminApproveBottleReturn,
  adminBulkImportCustomers,
  adminDeleteCategory,
  adminDeleteCoupon,
  adminDeleteCustomer,
  adminDeletePincode,
  adminDeleteProduct,
  adminMarkBottlesSanitized,
  adminMarkOrderDelivered,
  adminReconcileCod,
  adminSaveBusinessSettings,
  adminUpdateProductPricing,
  adminUpsertCategory,
  adminUpsertCoupon,
  adminUpsertCustomer,
  adminUpsertPincode,
  adminUpsertProduct,
  adminUpsertStaffRole,
  confirmCodCollected,
  createSubscriptionRecord,
  deleteCustomerAddress,
  ensureUserProfile,
  fetchAdminData,
  fetchCatalog,
  fetchCustomerAddresses,
  fetchCustomerData,
  fetchCustomers,
  fetchStaffRoles,
  fetchSubscriptionDeliveriesByDate,
  fetchWishlist,
  generateDailySubscriptionDeliveries,
  placeCustomerOrder,
  recordBottleCollection,
  requestBottleReturn,
  saveCustomerAddress,
  seedInitialCatalog,
  toggleWishlistItem,
  updateSubscriptionStatus
} from './lib/dataService';
import {
  AuditLogRecord,
  BottleInventory,
  BottleLedger,
  BottleReturn,
  BusinessSettings,
  CartItem,
  CategoryRecord,
  CodCollection,
  CouponRecord,
  CustomerAddress,
  CustomerRecord,
  CustomerWallet,
  InvoiceRecord,
  LangCode,
  OrderRecord,
  PackagingCode,
  PackagingInventoryRecord,
  PackagingType,
  PricingHistoryRecord,
  Product,
  PurchaseType,
  RefundRecord,
  ServiceablePincode,
  StaffRoleRecord,
  SubscriptionDeliveryTask,
  SubscriptionRecord,
  WalletTransaction
} from './lib/types';
import { tr, TRANSLATIONS } from './lib/i18n';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StorefrontView } from './components/StorefrontView';
import { CartDrawer } from './components/CartDrawer';
import { SubscriptionView } from './components/SubscriptionView';
import { BottleLedgerView } from './components/BottleLedgerView';
import { OrdersView } from './components/OrdersView';
import { DeliveryView } from './components/DeliveryView';
import { AdminDashboard } from './components/AdminDashboard';
import { InvoiceModal } from './components/InvoiceModal';
import { AccountModal } from './components/AccountModal';

type ViewMode = 'shop' | 'subscribe' | 'bottles' | 'orders' | 'delivery' | 'admin';

function MainApp() {
  const [lang, setLang] = useState<LangCode>(() => {
    try {
      const saved = window.localStorage.getItem('gg_lang');
      if (saved === 'mr' || saved === 'hi' || saved === 'en') return saved;
    } catch {
      // ignore storage errors
    }
    return 'mr';
  });

  useEffect(() => {
    try {
      window.localStorage.setItem('gg_lang', lang);
    } catch {
      // ignore storage errors
    }
    document.documentElement.lang = lang;
  }, [lang]);
  const [view, setView] = useState<ViewMode>('shop');
  const [subProductId, setSubProductId] = useState<string | undefined>(undefined);
  const [cartOpen, setCartOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(null);

  // Auth
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const isAdmin = Boolean(user?.emailVerified && user?.email === INITIAL_ADMIN_EMAIL);

  // Public Catalog
  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [categories, setCategories] = useState<CategoryRecord[]>(DEFAULT_CATEGORIES);
  const [packagingTypes, setPackagingTypes] = useState<PackagingType[]>(DEFAULT_PACKAGING_TYPES);
  const [pincodes, setPincodes] = useState<ServiceablePincode[]>(DEFAULT_PINCODES);
  const [coupons, setCoupons] = useState<CouponRecord[]>(DEFAULT_COUPONS);
  const [settings, setSettings] = useState<BusinessSettings>(DEFAULT_SETTINGS);

  // Customer Data
  const [myOrders, setMyOrders] = useState<OrderRecord[]>([]);
  const [mySubscriptions, setMySubscriptions] = useState<SubscriptionRecord[]>([]);
  const [myReturns, setMyReturns] = useState<BottleReturn[]>([]);
  const [myLedger, setMyLedger] = useState<BottleLedger | null>(null);
  const [myWallet, setMyWallet] = useState<CustomerWallet | null>(null);
  const [myWalletTxs, setMyWalletTxs] = useState<WalletTransaction[]>([]);
  const [myInvoices, setMyInvoices] = useState<InvoiceRecord[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);

  // Admin / Delivery Data
  const [allOrders, setAllOrders] = useState<OrderRecord[]>([]);
  const [allSubscriptions, setAllSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [allReturns, setAllReturns] = useState<BottleReturn[]>([]);
  const [allLedgers, setAllLedgers] = useState<BottleLedger[]>([]);
  const [bottleInventory, setBottleInventory] = useState<BottleInventory | null>(null);
  const [packagingInventory, setPackagingInventory] = useState<PackagingInventoryRecord[]>([]);
  const [codCollections, setCodCollections] = useState<CodCollection[]>([]);
  const [pricingHistory, setPricingHistory] = useState<PricingHistoryRecord[]>([]);
  const [refunds, setRefunds] = useState<RefundRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [allWallets, setAllWallets] = useState<CustomerWallet[]>([]);
  const [dailyTasks, setDailyTasks] = useState<SubscriptionDeliveryTask[]>([]);
  const [staffRoles, setStaffRoles] = useState<StaffRoleRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);

  const t = TRANSLATIONS[lang];
  const cartCount = cart.reduce((acc, i) => acc + i.quantity, 0);

  const loadCatalog = useCallback(async () => {
    const data = await fetchCatalog();
    setProducts(data.products);
    setPackagingTypes(data.packagingTypes);
    setSettings(data.settings);
    setCategories(data.categories);
    setPincodes(data.pincodes);
    setCoupons(data.coupons);
  }, []);

  const loadCustomer = useCallback(async (uid: string) => {
    const [data, wl, addrs] = await Promise.all([
      fetchCustomerData(uid),
      fetchWishlist(uid).catch(() => []),
      fetchCustomerAddresses(uid).catch(() => [])
    ]);
    setMyOrders(data.orders);
    setMySubscriptions(data.subscriptions);
    setMyReturns(data.bottleReturns);
    setMyLedger(data.bottleLedger);
    setMyWallet(data.wallet);
    setMyWalletTxs(data.walletTxs);
    setMyInvoices(data.invoices);
    setWishlistIds(wl.map((w) => w.productId));
    setAddresses(addrs);
  }, []);

  const loadAdmin = useCallback(async () => {
    const today = new Date().toISOString().slice(0, 10);
    const [data, staff, tasks, custList] = await Promise.all([
      fetchAdminData(),
      fetchStaffRoles().catch(() => []),
      fetchSubscriptionDeliveriesByDate(today).catch(() => []),
      fetchCustomers().catch(() => [])
    ]);
    setAllOrders(data.orders);
    setAllSubscriptions(data.subscriptions);
    setAllReturns(data.bottleReturns);
    setAllLedgers(data.bottleLedgers);
    setBottleInventory(data.bottleInventory);
    setPackagingInventory(data.packagingInventory);
    setCodCollections(data.codCollections);
    setPricingHistory(data.pricingHistory);
    setRefunds(data.refunds);
    setAuditLogs(data.auditLogs);
    setAllWallets(data.wallets);
    setStaffRoles(staff);
    setDailyTasks(tasks);
    setCustomers(custList);
  }, []);

  useEffect(() => {
    testFirestoreConnection();
    loadCatalog();

    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      if (u) {
        try {
          await ensureUserProfile(u, u.email === INITIAL_ADMIN_EMAIL ? 'ADMIN' : 'CUSTOMER');
          await loadCustomer(u.uid);
          if (u.emailVerified && u.email === INITIAL_ADMIN_EMAIL) {
            await loadAdmin();
          }
        } catch (err) {
          console.error('Post-auth data load error:', err);
        }
      } else {
        setMyOrders([]);
        setMySubscriptions([]);
        setMyReturns([]);
        setMyLedger(null);
        setMyWallet(null);
        setMyWalletTxs([]);
        setMyInvoices([]);
        setWishlistIds([]);
        setAddresses([]);
      }
    });
    return unsub;
  }, [loadCatalog, loadCustomer, loadAdmin]);

  const handleSignIn = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setView('shop');
  };

  const handleToggleWishlist = async (productId: string) => {
    if (!user) {
      await handleSignIn();
      return;
    }
    const saved = wishlistIds.includes(productId);
    setWishlistIds((prev) => (saved ? prev.filter((id) => id !== productId) : [...prev, productId]));
    try {
      await toggleWishlistItem(user.uid, productId, saved);
    } catch {
      setWishlistIds((prev) => (saved ? [...prev, productId] : prev.filter((id) => id !== productId)));
    }
  };

  const handleAddToCart = (product: Product, purchaseType: PurchaseType, packagingType: PackagingCode) => {
    const key = `${product.id}__${purchaseType}__${packagingType}`;
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { key, product, purchaseType, packagingType, quantity: 1 }];
    });
  };

  const handleUpdateQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const handleRemoveItem = (key: string) => {
    setCart((prev) => prev.filter((i) => i.key !== key));
  };

  const handlePlaceOrder = async (order: OrderRecord) => {
    await placeCustomerOrder(order);
    setCart([]);
    if (user) await loadCustomer(user.uid);
    if (isAdmin) await loadAdmin();
  };

  const navItems: { id: ViewMode; label: string }[] = [
    { id: 'shop', label: t.navShop },
    { id: 'subscribe', label: t.navSubscribe },
    { id: 'bottles', label: t.navBottles },
    { id: 'orders', label: t.navOrders },
    { id: isAdmin ? 'admin' : 'delivery', label: isAdmin ? t.navAdmin : t.navDelivery }
  ];

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF8F0] text-[#161B18]">
      {/* Slim Utility Bar for Language, Account & Operations */}
      <div className="bg-[#10291D] text-white/90 text-[11px] no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 truncate">
            <span className="text-[#E8C56C] font-medium">
              {tr(lang, 'शुद्धतेची परंपरा, विश्वासाची चव!', 'शुद्धता की परंपरा, विश्वास का स्वाद!', 'Pure Gir Cow Dairy Products')}
            </span>
            {isAdmin && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  onClick={() => setView('delivery')}
                  className="underline hover:text-white whitespace-nowrap cursor-pointer"
                >
                  {tr(lang, 'डिलिव्हरी पॅनेल', 'डिलीवरी पैनल', 'Delivery View')}
                </button>
              </>
            )}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-1" role="group" aria-label={tr(lang, 'भाषा निवडा', 'भाषा चुनें', 'Select language')}>
              {(['mr', 'hi', 'en'] as LangCode[]).map((code) => (
                <button
                  key={code}
                  onClick={() => setLang(code)}
                  className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
                    lang === code ? 'bg-[#C99A2E] text-[#10291D] font-semibold' : 'text-white/80 hover:text-white'
                  }`}
                >
                  {code === 'mr' ? 'मराठी' : code === 'hi' ? 'हिंदी' : 'EN'}
                </button>
              ))}
            </div>
            <span aria-hidden="true" className="text-white/30">|</span>
            {authReady && user ? (
              <>
                <button onClick={() => setAccountOpen(true)} className="hover:text-white whitespace-nowrap cursor-pointer">
                  {t.account} ({wishlistIds.length})
                </button>
                <button onClick={handleSignOut} className="hover:text-white whitespace-nowrap cursor-pointer">
                  {t.signOut}
                </button>
              </>
            ) : (
              <button onClick={handleSignIn} className="hover:text-white whitespace-nowrap cursor-pointer">
                {t.signIn}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Primary Header — Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FFFFFF]/95 backdrop-blur border-b border-[#E0D6BC] no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single wordmark */}
          <button
            onClick={() => setView('shop')}
            className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[#163828] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.brand}
          </button>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4A544E]">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setView(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === item.id ? 'text-[#163828] border-b-2 border-[#C99A2E]' : 'hover:text-[#161B18]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#163828] text-white text-xs font-medium rounded-lg hover:bg-[#1F4B36] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{t.cart}</span>
              <span className="font-mono tabular-nums">({cartCount})</span>
            </button>
          </div>
        </div>

        {/* Mobile Nav Row */}
        <nav className="md:hidden flex items-center gap-4 px-4 py-2 border-t border-[#EFECE2] overflow-x-auto text-xs font-medium text-[#4A544E]">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setView(item.id)}
              className={`whitespace-nowrap shrink-0 cursor-pointer ${
                view === item.id ? 'text-[#163828] font-semibold' : ''
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Main Content */}
      <div className="flex-1">
        {view === 'shop' && (
          <StorefrontView
            lang={lang}
            products={products}
            categories={categories}
            packagingTypes={packagingTypes}
            settings={settings}
            pincodes={pincodes}
            wishlistIds={wishlistIds}
            user={user}
            onSignIn={handleSignIn}
            onToggleWishlist={handleToggleWishlist}
            onAddToCart={handleAddToCart}
            onQuickPlaceOrder={async (order) => {
              await placeCustomerOrder(order);
              if (user) await loadCustomer(user.uid);
              if (isAdmin) await loadAdmin();
            }}
            onGoToSubscribe={(product) => {
              setSubProductId(product.id);
              setView('subscribe');
            }}
          />
        )}

        {view === 'subscribe' && (
          <SubscriptionView
            lang={lang}
            products={products}
            initialProductId={subProductId}
            settings={settings}
            subscriptions={mySubscriptions}
            user={user}
            onSignIn={handleSignIn}
            onCreate={async (sub) => {
              await createSubscriptionRecord(sub);
              if (user) await loadCustomer(user.uid);
              if (isAdmin) await loadAdmin();
            }}
            onUpdateStatus={async (id, status) => {
              await updateSubscriptionStatus(id, status);
              if (user) await loadCustomer(user.uid);
              if (isAdmin) await loadAdmin();
            }}
          />
        )}

        {view === 'bottles' && (
          <BottleLedgerView
            lang={lang}
            settings={settings}
            ledger={myLedger}
            returns={myReturns}
            wallet={myWallet}
            walletTxs={myWalletTxs}
            user={user}
            onSignIn={handleSignIn}
            onRequestReturn={async (ret) => {
              await requestBottleReturn(ret);
              if (user) await loadCustomer(user.uid);
              if (isAdmin) await loadAdmin();
            }}
          />
        )}

        {view === 'orders' && (
          <OrdersView
            lang={lang}
            orders={myOrders}
            invoices={myInvoices}
            user={user}
            onSignIn={handleSignIn}
            onViewInvoice={setSelectedInvoice}
          />
        )}

        {view === 'delivery' && (
          <DeliveryView
            lang={lang}
            user={user}
            orders={isAdmin ? allOrders : myOrders}
            codCollections={codCollections}
            bottleReturns={isAdmin ? allReturns : myReturns}
            onSignIn={handleSignIn}
            onConfirmCod={async (cod) => {
              if (!user) return;
              await confirmCodCollected({
                cod,
                partnerId: user.uid,
                partnerName: user.displayName || user.email || 'Delivery Partner'
              });
              await loadAdmin();
              await loadCustomer(user.uid);
            }}
            onRecordBottleCollection={async (returnId, collectedQty, damagedQty, notes) => {
              if (!user) return;
              await recordBottleCollection({
                returnId,
                collectedQty,
                damagedQty,
                partnerId: user.uid,
                notes
              });
              await loadAdmin();
              await loadCustomer(user.uid);
            }}
            onMarkDelivered={async (order) => {
              if (!user?.email) return;
              await adminMarkOrderDelivered(order, user.email);
              await loadAdmin();
              await loadCustomer(user.uid);
            }}
          />
        )}

        {view === 'admin' && (
          <AdminDashboard
            lang={lang}
            isAdmin={isAdmin}
            user={user}
            products={products}
            settings={settings}
            orders={allOrders}
            subscriptions={allSubscriptions}
            bottleReturns={allReturns}
            bottleLedgers={allLedgers}
            bottleInventory={bottleInventory}
            packagingInventory={packagingInventory}
            codCollections={codCollections}
            pricingHistory={pricingHistory}
            refunds={refunds}
            auditLogs={auditLogs}
            wallets={allWallets}
            categories={categories}
            pincodes={pincodes}
            coupons={coupons}
            dailyTasks={dailyTasks}
            staffRoles={staffRoles}
            customers={customers}
            onSignIn={handleSignIn}
            onSeedCatalog={async () => {
              if (!user?.email) return;
              await seedInitialCatalog(user.email);
              await loadCatalog();
              await loadAdmin();
            }}
            onRefresh={async () => {
              await loadCatalog();
              await loadAdmin();
            }}
            onUpdatePricing={async (params) => {
              if (!user?.email) return;
              await adminUpdateProductPricing({ ...params, adminEmail: user.email });
              await loadCatalog();
              await loadAdmin();
            }}
            onSaveSettings={async (newSettings) => {
              if (!user?.email) return;
              await adminSaveBusinessSettings(newSettings, user.email);
              await loadCatalog();
              await loadAdmin();
            }}
            onApproveReturn={async (params) => {
              if (!user?.email) return 0;
              const credit = await adminApproveBottleReturn({ ...params, adminEmail: user.email });
              await loadAdmin();
              if (user) await loadCustomer(user.uid);
              return credit;
            }}
            onMarkSanitized={async (qty) => {
              if (!user?.email) return;
              await adminMarkBottlesSanitized(qty, user.email);
              await loadAdmin();
            }}
            onReconcileCod={async (codId) => {
              if (!user?.email) return;
              await adminReconcileCod(codId, user.email);
              await loadAdmin();
            }}
            onSaveProduct={async (p) => {
              if (!user?.email) return;
              await adminUpsertProduct(p, user.email);
              await loadCatalog();
              await loadAdmin();
            }}
            onDeleteProduct={async (id) => {
              if (!user?.email) return;
              await adminDeleteProduct(id, user.email);
              await loadCatalog();
              await loadAdmin();
            }}
            onSaveCategory={async (c) => {
              await adminUpsertCategory(c);
              await loadCatalog();
            }}
            onDeleteCategory={async (id) => {
              await adminDeleteCategory(id);
              await loadCatalog();
            }}
            onSavePincode={async (pin) => {
              await adminUpsertPincode(pin);
              await loadCatalog();
            }}
            onDeletePincode={async (id) => {
              await adminDeletePincode(id);
              await loadCatalog();
            }}
            onSaveCoupon={async (c) => {
              await adminUpsertCoupon(c);
              await loadCatalog();
            }}
            onDeleteCoupon={async (id) => {
              await adminDeleteCoupon(id);
              await loadCatalog();
            }}
            onGenerateTasks={async (dateIso) => {
              if (!user?.email) return 0;
              const count = await generateDailySubscriptionDeliveries({
                dateIso,
                subscriptions: allSubscriptions,
                holidays: settings.holidays || [],
                adminEmail: user.email
              });
              const updated = await fetchSubscriptionDeliveriesByDate(dateIso);
              setDailyTasks(updated);
              return count;
            }}
            onSaveStaff={async (s) => {
              await adminUpsertStaffRole(s);
              const updated = await fetchStaffRoles();
              setStaffRoles(updated);
            }}
            onSaveCustomer={async (c) => {
              if (!user?.email) return;
              await adminUpsertCustomer(c, user.email);
              const updated = await fetchCustomers();
              setCustomers(updated);
            }}
            onBulkImportCustomers={async (rows) => {
              if (!user?.email) return 0;
              const imported = await adminBulkImportCustomers(rows, user.email);
              const updated = await fetchCustomers();
              setCustomers(updated);
              return imported.length;
            }}
            onDeleteCustomer={async (id) => {
              if (!user?.email) return;
              await adminDeleteCustomer(id, user.email);
              const updated = await fetchCustomers();
              setCustomers(updated);
            }}
          />
        )}
      </div>

      {/* Heritage Footer with Contact */}
      <footer className="bg-[#163828] text-white/90 py-10 mt-12 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-8 text-xs">
          <div>
            <p className="font-display text-lg font-semibold text-[#FBF8F0]">{t.brand}</p>
            <p className="text-[#E8C56C] mt-1">{tr(lang, 'शुद्धतेची परंपरा, विश्वासाची चव!', 'शुद्धता की परंपरा, विश्वास का स्वाद!', 'Pure Gir Cow Dairy Products')}</p>
            <p className="text-white/70 mt-2">{settings.contactAddress}</p>
          </div>
          <div className="space-y-1.5">
            <p className="font-semibold text-white">{tr(lang, 'ग्राहक सेवा', 'ग्राहक सेवा', 'Customer Support')}</p>
            <p className="text-white/80 font-mono">{settings.contactPhone}</p>
            <p className="text-white/80 font-mono">{settings.contactEmail}</p>
          </div>
          <div className="space-y-1.5 md:text-right">
            <p className="font-semibold text-white">{tr(lang, 'सेवा क्षेत्र', 'सेवा क्षेत्र', 'Operating Region')}</p>
            <p className="text-white/80">{tr(lang, 'फक्त महाराष्ट्र, भारत · INR (₹)', 'केवल महाराष्ट्र, भारत · INR (₹)', 'Maharashtra, India Only · INR (₹)')}</p>
            <p className="text-white/60">{tr(lang, 'Android स्टार्टर प्रोजेक्ट /android-expo मध्ये उपलब्ध', 'Android स्टार्टर प्रोजेक्ट /android-expo में उपलब्ध', 'Android starter companion included in /android-expo')}</p>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 pt-6 border-t border-white/15 flex flex-col sm:flex-row justify-between gap-2 text-[11px] text-white/60">
          <span>{t.footerCopy}</span>
          <span>
            {tr(
              lang,
              `आशिया/कोलकाता वेळ · दैनंदिन ऑर्डर अंतिम वेळ ${settings.deliveryCutoffTime || '21:00'}`,
              `एशिया/कोलकाता समय · दैनिक ऑर्डर अंतिम समय ${settings.deliveryCutoffTime || '21:00'}`,
              `Asia/Kolkata · Daily Cutoff ${settings.deliveryCutoffTime || '21:00'}`
            )}
          </span>
        </div>
      </footer>

      {/* Cart & Checkout Drawer */}
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        lang={lang}
        cart={cart}
        packagingTypes={packagingTypes}
        settings={settings}
        wallet={myWallet}
        user={user}
        onSignIn={handleSignIn}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onPlaceOrder={handlePlaceOrder}
      />

      {/* Account, Multiple Maharashtra Addresses & Wishlist Modal */}
      <AccountModal
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        lang={lang}
        user={user}
        addresses={addresses}
        pincodes={pincodes}
        wishlistProducts={wishlistProducts}
        onSaveAddress={async (addr) => {
          await saveCustomerAddress(addr);
          if (user) await loadCustomer(user.uid);
        }}
        onDeleteAddress={async (id) => {
          await deleteCustomerAddress(id);
          if (user) await loadCustomer(user.uid);
        }}
        onRemoveWishlist={handleToggleWishlist}
      />

      {/* Printable Invoice Modal */}
      <InvoiceModal lang={lang} invoice={selectedInvoice} onClose={() => setSelectedInvoice(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
