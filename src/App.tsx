import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Bell,
  Calendar,
  LogIn,
  LogOut,
  MessageCircle,
  Moon,
  Receipt,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Store,
  Sun,
  X
} from 'lucide-react';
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
  adminImportPhonesToCustomers,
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
  adminUpdateOrderDeliveryStatus,
  confirmCodCollected,
  createSubscriptionRecord,
  deleteCustomerAddress,
  ensureUserProfile,
  adminSyncCustomerDirectory,
  fetchAdminData,
  fetchCatalog,
  fetchCustomerAddresses,
  fetchCustomerData,
  fetchCustomerDirectory,
  fetchCustomers,
  fetchStaffRoles,
  fetchSubscriptionDeliveriesByDate,
  fetchWhatsAppLeads,
  fetchWishlist,
  generateDailySubscriptionDeliveries,
  placeCustomerOrder,
  recordBottleCollection,
  requestBottleReturn,
  saveCustomerAddress,
  seedInitialCatalog,
  subscribeToAdminOrders,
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
  CustomerDirectoryEntry,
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
  WalletTransaction,
  WhatsAppLeadRecord
} from './lib/types';
import { formatINR, getLocalizedName, tr, TRANSLATIONS } from './lib/i18n';
import { buildOrderBillMessage, buildWhatsAppShareUrl, buildWhatsAppUrl } from './lib/whatsapp';
import {
  getBrowserNotificationPermission,
  hasInitializedSeenOrders,
  loadAlertSoundEnabled,
  loadSeenOrderIds,
  playNewOrderChime,
  requestBrowserNotificationPermission,
  saveAlertSoundEnabled,
  saveSeenOrderIds,
  showBrowserOrderNotification
} from './lib/orderAlerts';
import { resolveOrderCustomerPhone } from './components/AdminOrdersPanel';
import {
  loadGuestInvoices,
  loadGuestOrders,
  loadGuestReturns,
  loadGuestSubscriptions,
  loadGuestWishlist,
  saveGuestOrder,
  saveGuestReturn,
  saveGuestSubscription,
  saveGuestWishlist
} from './lib/guestSession';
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
import {
  OfflineIndicator,
  PWAInstallBanner,
  PWAInstallHeaderButton
} from './components/PWAInstallPrompt';
import { KrishnaWelcomeSplash } from './components/KrishnaWelcomeSplash';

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

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('gg_theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem('gg_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', isDark ? '#0D1511' : '#163828');
    }
  }, [isDark]);

  const toggleTheme = () => setIsDark((prev) => !prev);
  const [view, setView] = useState<ViewMode>('shop');
  const [subProductId, setSubProductId] = useState<string | undefined>(undefined);
  const [cartOpen, setCartOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [bagToast, setBagToast] = useState<{ label: string; qty: number } | null>(null);
  const bagToastTimerRef = useRef<number | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(null);

  // Morning Goshala Ambience (cow mooing + birds chirping) triggered on Enter Store
  const ambienceAudioRef = useRef<HTMLAudioElement | null>(null);
  const [ambiencePlaying, setAmbiencePlaying] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const audio = new Audio('/audio/goshala-ambience.mp3');
    audio.preload = 'auto';
    audio.volume = 0.72;
    ambienceAudioRef.current = audio;

    const onPlay = () => setAmbiencePlaying(true);
    const onPause = () => setAmbiencePlaying(false);
    const onEnded = () => setAmbiencePlaying(false);

    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      try {
        audio.pause();
        audio.src = '';
      } catch {
        // ignore audio cleanup errors
      }
      ambienceAudioRef.current = null;
    };
  }, []);

  const playGoshalaAmbience = useCallback(() => {
    const audio = ambienceAudioRef.current;
    if (!audio) return;
    try {
      audio.currentTime = 0;
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => setAmbiencePlaying(false));
      }
    } catch {
      setAmbiencePlaying(false);
    }
  }, []);

  const toggleGoshalaAmbience = useCallback(() => {
    const audio = ambienceAudioRef.current;
    if (!audio) return;
    if (!audio.paused && !audio.ended) {
      audio.pause();
      return;
    }
    playGoshalaAmbience();
  }, [playGoshalaAmbience]);

  // Auth
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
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
  const [customerDirectory, setCustomerDirectory] = useState<CustomerDirectoryEntry[]>([]);
  const [whatsappLeads, setWhatsappLeads] = useState<WhatsAppLeadRecord[]>([]);

  // Live Admin Order Notifications & Highlighting
  const [seenOrderIds, setSeenOrderIds] = useState<Set<string>>(() => loadSeenOrderIds());
  const [alertSoundEnabled, setAlertSoundEnabled] = useState<boolean>(() => loadAlertSoundEnabled());
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission()
  );
  const [liveOrderToast, setLiveOrderToast] = useState<OrderRecord | null>(null);
  const [requestedAdminTab, setRequestedAdminTab] = useState<'orders' | null>(null);
  const [highlightedOrderId, setHighlightedOrderId] = useState<string | null>(null);
  const knownOrderIdsRef = useRef<Set<string>>(new Set());
  const initialSnapshotDoneRef = useRef(false);
  const customersRef = useRef<CustomerRecord[]>([]);
  const alertSoundRef = useRef(alertSoundEnabled);
  const langRef = useRef(lang);

  useEffect(() => {
    customersRef.current = customers;
  }, [customers]);
  useEffect(() => {
    alertSoundRef.current = alertSoundEnabled;
  }, [alertSoundEnabled]);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  const unseenOrderIds = useMemo(() => {
    const s = new Set<string>();
    for (const o of allOrders) {
      if (!seenOrderIds.has(o.id)) s.add(o.id);
    }
    return s;
  }, [allOrders, seenOrderIds]);

  const unseenOrdersCount = isAdmin ? unseenOrderIds.size : 0;

  const markOrderSeen = useCallback((orderId: string) => {
    setSeenOrderIds((prev) => {
      if (prev.has(orderId)) return prev;
      const next = new Set(prev);
      next.add(orderId);
      saveSeenOrderIds(next);
      return next;
    });
    setHighlightedOrderId((cur) => (cur === orderId ? null : cur));
  }, []);

  const markAllOrdersSeen = useCallback(() => {
    setSeenOrderIds((prev) => {
      const next = new Set(prev);
      for (const o of allOrders) next.add(o.id);
      saveSeenOrderIds(next);
      return next;
    });
    setHighlightedOrderId(null);
    setLiveOrderToast(null);
  }, [allOrders]);

  const toggleAlertSound = useCallback(() => {
    setAlertSoundEnabled((prev) => {
      const next = !prev;
      saveAlertSoundEnabled(next);
      return next;
    });
  }, []);

  const enableBrowserNotifications = useCallback(async () => {
    const perm = await requestBrowserNotificationPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      playNewOrderChime();
    }
  }, []);

  const openOrderInAdmin = useCallback((orderId: string) => {
    setView('admin');
    setRequestedAdminTab('orders');
    setHighlightedOrderId(orderId);
    setLiveOrderToast(null);
  }, []);

  const t = TRANSLATIONS[lang];
  const cartCount = cart.reduce((acc, i) => acc + i.quantity, 0);

  const loadCatalog = useCallback(async () => {
    const [data, dir] = await Promise.all([
      fetchCatalog(),
      fetchCustomerDirectory()
    ]);
    setProducts(data.products);
    setPackagingTypes(data.packagingTypes);
    setSettings(data.settings);
    setCategories(data.categories);
    setPincodes(data.pincodes);
    setCoupons(data.coupons);
    setCustomerDirectory(dir);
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
    const [data, staff, tasks, custList, leadsList] = await Promise.all([
      fetchAdminData(),
      fetchStaffRoles().catch(() => []),
      fetchSubscriptionDeliveriesByDate(today).catch(() => []),
      fetchCustomers().catch(() => []),
      fetchWhatsAppLeads().catch(() => [])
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
    setWhatsappLeads(leadsList);
    if (custList.length > 0) {
      adminSyncCustomerDirectory(custList)
        .then(() => fetchCustomerDirectory())
        .then((dir) => setCustomerDirectory(dir))
        .catch(() => {});
    }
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
        setMyOrders(loadGuestOrders());
        setMySubscriptions(loadGuestSubscriptions());
        setMyReturns(loadGuestReturns());
        setMyLedger(null);
        setMyWallet(null);
        setMyWalletTxs([]);
        setMyInvoices(loadGuestInvoices());
        setWishlistIds(loadGuestWishlist());
        setAddresses([]);
      }
    });
    return unsub;
  }, [loadCatalog, loadCustomer, loadAdmin]);

  // Real-time Firestore listener for Admin Orders (live notifications + highlighting)
  useEffect(() => {
    if (!isAdmin) {
      initialSnapshotDoneRef.current = false;
      knownOrderIdsRef.current = new Set();
      setLiveOrderToast(null);
      return;
    }

    const unsub = subscribeToAdminOrders((liveOrders) => {
      setAllOrders(liveOrders);

      if (!initialSnapshotDoneRef.current) {
        initialSnapshotDoneRef.current = true;
        knownOrderIdsRef.current = new Set(liveOrders.map((o) => o.id));
        if (!hasInitializedSeenOrders()) {
          // On first-ever load on this device, mark older historical orders as seen
          // so only fresh orders from the last 15 minutes are highlighted.
          const cutoffMs = Date.now() - 15 * 60 * 1000;
          const seeded = new Set<string>();
          for (const o of liveOrders) {
            const ts = Date.parse(o.createdAt || '');
            if (!Number.isFinite(ts) || ts < cutoffMs) {
              seeded.add(o.id);
            }
          }
          setSeenOrderIds(seeded);
          saveSeenOrderIds(seeded);
        }
        return;
      }

      const newlyArrived = liveOrders.filter((o) => !knownOrderIdsRef.current.has(o.id));
      for (const o of liveOrders) {
        knownOrderIdsRef.current.add(o.id);
      }

      if (newlyArrived.length > 0) {
        const newest = newlyArrived[0];
        setLiveOrderToast(newest);
        setHighlightedOrderId(newest.id);
        if (alertSoundRef.current) {
          playNewOrderChime();
        }
        const resolvedPhone = resolveOrderCustomerPhone(newest, customersRef.current);
        showBrowserOrderNotification(newest, resolvedPhone, langRef.current, () => {
          setView('admin');
          setRequestedAdminTab('orders');
          setHighlightedOrderId(newest.id);
          setLiveOrderToast(null);
        });
      }
    });

    return () => unsub();
  }, [isAdmin]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
      setAuthError(
        tr(
          lang,
          'लॉगिन पूर्ण होऊ शकले नाही. कृपया ब्राउझरमधील पॉप-अप परवानगी तपासा आणि पुन्हा प्रयत्न करा.',
          'लॉगिन पूरा नहीं हो सका। कृपया ब्राउज़र में पॉप-अप की अनुमति जांचें और पुनः प्रयास करें।',
          'Login could not be completed. Please allow pop-ups in your browser and try again.'
        )
      );
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    try {
      await signOut(auth);
      setAccountOpen(false);
      setCartOpen(false);
      setView('shop');
    } catch {
      setAuthError(
        tr(
          lang,
          'लॉगआउट करताना त्रुटी आली. कृपया पुन्हा प्रयत्न करा.',
          'लॉगआउट करने में समस्या आई। कृपया पुनः प्रयास करें।',
          'Could not sign out right now. Please try again.'
        )
      );
    }
  };

  const handleToggleWishlist = async (productId: string) => {
    const saved = wishlistIds.includes(productId);
    const next = saved ? wishlistIds.filter((id) => id !== productId) : [...wishlistIds, productId];
    setWishlistIds(next);
    if (!user) {
      saveGuestWishlist(next);
      return;
    }
    try {
      await toggleWishlistItem(user.uid, productId, saved);
    } catch {
      setWishlistIds((prev) => (saved ? [...prev, productId] : prev.filter((id) => id !== productId)));
    }
  };

  useEffect(() => {
    return () => {
      if (bagToastTimerRef.current) {
        window.clearTimeout(bagToastTimerRef.current);
      }
    };
  }, []);

  const handleAddToCart = (product: Product, purchaseType: PurchaseType, packagingType: PackagingCode, qty = 1) => {
    if (!product?.id) return;
    const addQty = Math.max(1, Math.min(100, Math.floor(Number(qty) || 1)));
    const key = `${product.id}__${purchaseType}__${packagingType}`;
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) =>
          i.key === key ? { ...i, quantity: Math.min(100, i.quantity + addQty) } : i
        );
      }
      return [...prev, { key, product, purchaseType, packagingType, quantity: addQty }];
    });
    setBagToast({ label: getLocalizedName(product, lang), qty: addQty });
    if (bagToastTimerRef.current) {
      window.clearTimeout(bagToastTimerRef.current);
    }
    bagToastTimerRef.current = window.setTimeout(() => {
      setBagToast(null);
      bagToastTimerRef.current = null;
    }, 3500);
  };

  const handleUpdateQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, quantity: Math.min(100, i.quantity + delta) } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const handleRemoveItem = (key: string) => {
    setCart((prev) => prev.filter((i) => i.key !== key));
  };

  const handlePlaceOrder = async (order: OrderRecord) => {
    const invoice = await placeCustomerOrder(order);
    setCart([]);
    if (user) {
      await loadCustomer(user.uid);
    } else {
      saveGuestOrder(order, invoice);
      setMyOrders(loadGuestOrders());
      setMyInvoices(loadGuestInvoices());
    }
    if (isAdmin) await loadAdmin();
  };

  const navItems: { id: ViewMode; label: string }[] = [
    { id: 'shop', label: t.navShop },
    { id: 'subscribe', label: t.navSubscribe },
    { id: 'bottles', label: t.navBottles },
    { id: 'orders', label: t.navOrders },
    { id: 'admin', label: t.navAdmin }
  ];

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));

  const mobileNavItems: { id: ViewMode; label: string; icon: React.ReactNode }[] = [
    { id: 'shop', label: tr(lang, 'दुकान', 'दुकान', 'Shop'), icon: <Store className="w-5 h-5" /> },
    { id: 'subscribe', label: tr(lang, 'सबस्क्राइब', 'प्लान', 'Plans'), icon: <Calendar className="w-5 h-5" /> },
    { id: 'bottles', label: tr(lang, 'बाटल्या', 'बोतल', 'Bottles'), icon: <RefreshCw className="w-5 h-5" /> },
    { id: 'orders', label: tr(lang, 'ऑर्डर्स', 'ऑर्डर', 'Orders'), icon: <Receipt className="w-5 h-5" /> },
    { id: 'admin', label: tr(lang, 'अॅडमिन', 'एडमिन', 'Admin'), icon: <ShieldCheck className="w-5 h-5" /> }
  ];

  const cycleLang = () => {
    setLang((prev) => (prev === 'mr' ? 'hi' : prev === 'hi' ? 'en' : 'mr'));
  };

  return (
    <div className="min-h-screen flex flex-col heritage-surface text-[#161B18] dark:text-[#F0EDE4] transition-colors pb-[68px] md:pb-0">
      <OfflineIndicator lang={lang} />

      {/* Desktop Utility Bar for Language, Theme, Install & Admin Auth */}
      <div className="hidden md:block bg-[#10291D] dark:bg-[#08100C] text-white/90 text-[11px] no-print border-b border-transparent dark:border-[#1E2F26]">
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
          <div className="flex items-center gap-2.5 shrink-0">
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
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? tr(lang, 'लाईट मोड सुरू करा', 'लाइट मोड चालू करें', 'Switch to light mode') : tr(lang, 'डार्क मोड सुरू करा', 'डार्क मोड चालू करें', 'Switch to dark mode')}
              title={isDark ? tr(lang, 'लाईट मोड', 'लाइट मोड', 'Light Mode') : tr(lang, 'डार्क मोड', 'डार्क मोड', 'Dark Mode')}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-3 h-3 text-[#E8C56C]" /> : <Moon className="w-3 h-3" />}
              <span>{isDark ? tr(lang, 'लाईट', 'लाइट', 'Light') : tr(lang, 'डार्क', 'डार्क', 'Dark')}</span>
            </button>
            <PWAInstallHeaderButton lang={lang} />
            <span aria-hidden="true" className="text-white/30">|</span>
            {authReady && user ? (
              <>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setView('admin')}
                    className="hover:text-white whitespace-nowrap cursor-pointer font-medium text-[#E8C56C] inline-flex items-center gap-1"
                  >
                    <span>{t.navAdmin}</span>
                    {unseenOrdersCount > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-[#C99A2E] text-[#10291D] text-[10px] font-mono font-bold animate-pulse">
                        {unseenOrdersCount}
                      </span>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#7F1D1D] text-white font-medium hover:bg-[#991B1B] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <LogOut className="w-3 h-3" />
                  <span>{t.signOut}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  await handleSignIn();
                  setView('admin');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#C99A2E] text-[#10291D] font-semibold hover:bg-[#D9AC42] transition-colors whitespace-nowrap cursor-pointer"
              >
                <LogIn className="w-3 h-3" />
                <span>{tr(lang, 'अॅडमिन लॉगिन', 'एडमिन लॉगिन', 'Admin Login')}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {authError && (
        <div className="bg-[#FEF2F2] dark:bg-[#2F1616] border-b border-[#FECACA] dark:border-[#5C2323] text-[#991B1B] dark:text-[#FCA5A5] text-xs no-print">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-between gap-4">
            <span>{authError}</span>
            <button type="button" onClick={() => setAuthError(null)} className="p-0.5 hover:text-[#7F1D1D] dark:hover:text-white cursor-pointer" aria-label="Close">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Desktop Primary Header (hidden on mobile in favor of compact app bar) */}
      <header className="hidden md:block sticky top-0 z-30 bg-[#FFFDF8]/95 dark:bg-[#0F1A14]/95 backdrop-blur-md border-b border-[#D9CFAF] dark:border-[#24382E] no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <button
            onClick={() => setView('shop')}
            className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[#112F22] dark:text-[#8FD8B0] whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2.5"
          >
            <img src="/pwa-192x192.png" alt="Mauli Govardhan Goshala" className="w-8 h-8 rounded-full border border-[#C99A2E]/80 object-cover" />
            <span>{t.brand}</span>
          </button>

          <nav className="flex items-center gap-6 text-sm font-medium text-[#4A544E] dark:text-[#B2BDB7]">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setView(item.id)}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                  view === item.id ? 'text-[#112F22] dark:text-[#F0EDE4] border-b-2 border-[#C99A2E] font-semibold' : 'hover:text-[#112F22] dark:hover:text-[#F0EDE4]'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'admin' && unseenOrdersCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#C99A2E] text-[#10291D] text-[10px] font-mono font-bold animate-pulse shadow">
                    {unseenOrdersCount}
                  </span>
                )}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#112F22] dark:bg-[#23543D] text-[#FAF6EC] text-xs font-medium rounded-sm border border-[#C99A2E]/40 hover:bg-[#194230] dark:hover:bg-[#2B664A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#E8C56C]" />
              <span>{t.cart}</span>
              <span className="font-mono tabular-nums">({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile App-Like Compact Sticky Top Bar (56px height) */}
      <header className="md:hidden sticky top-0 z-30 bg-[#FFFDF8]/95 dark:bg-[#0F1A14]/95 backdrop-blur-md border-b border-[#D9CFAF] dark:border-[#24382E] pt-safe no-print">
        <div className="h-14 px-3.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setView('shop')}
            className="flex items-center gap-2 min-w-0 cursor-pointer"
          >
            <img
              src="/pwa-192x192.png"
              alt="Mauli Govardhan Goshala"
              className="w-8 h-8 rounded-xl border border-[#C99A2E]/70 object-cover shrink-0"
            />
            <span className="font-display text-base font-semibold tracking-tight text-[#163828] dark:text-[#8FD8B0] truncate">
              {t.brand}
            </span>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={cycleLang}
              aria-label={tr(lang, 'भाषा बदला', 'भाषा बदलें', 'Change language')}
              className="px-2 py-1.5 rounded-lg bg-[#F5F1E6] dark:bg-[#1B2D24] border border-[#E0D6BC] dark:border-[#2A3F34] text-[11px] font-semibold text-[#163828] dark:text-[#F0EDE4] cursor-pointer"
            >
              {lang === 'mr' ? 'म' : lang === 'hi' ? 'हि' : 'EN'}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? tr(lang, 'लाईट मोड', 'लाइट मोड', 'Light Mode') : tr(lang, 'डार्क मोड', 'डार्क मोड', 'Dark Mode')}
              className="p-2 rounded-lg bg-[#F5F1E6] dark:bg-[#1B2D24] border border-[#E0D6BC] dark:border-[#2A3F34] text-[#163828] dark:text-[#E8C56C] cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={t.cart}
              className="relative inline-flex items-center justify-center p-2 rounded-lg bg-[#163828] dark:bg-[#23543D] text-white cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C99A2E] text-[#10291D] text-[10px] font-mono font-bold flex items-center justify-center shadow">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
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
            customerDirectory={customerDirectory}
            wishlistIds={wishlistIds}
            user={user}
            onSignIn={handleSignIn}
            onToggleWishlist={handleToggleWishlist}
            onAddToCart={handleAddToCart}
            ambiencePlaying={ambiencePlaying}
            onToggleAmbience={toggleGoshalaAmbience}
            onQuickPlaceOrder={async (order) => {
              const invoice = await placeCustomerOrder(order);
              if (user) {
                await loadCustomer(user.uid);
              } else {
                saveGuestOrder(order, invoice);
                setMyOrders(loadGuestOrders());
                setMyInvoices(loadGuestInvoices());
              }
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
              if (user) {
                await loadCustomer(user.uid);
              } else {
                saveGuestSubscription(sub);
                setMySubscriptions(loadGuestSubscriptions());
              }
              if (isAdmin) await loadAdmin();
            }}
            onUpdateStatus={async (id, status) => {
              if (!user) return;
              await updateSubscriptionStatus(id, status);
              await loadCustomer(user.uid);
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
              if (user) {
                await loadCustomer(user.uid);
              } else {
                saveGuestReturn(ret);
                setMyReturns(loadGuestReturns());
              }
              if (isAdmin) await loadAdmin();
            }}
          />
        )}

        {view === 'orders' && (
          <OrdersView
            lang={lang}
            orders={myOrders}
            invoices={myInvoices}
            settings={settings}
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
            whatsappLeads={whatsappLeads}
            isDark={isDark}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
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
              const [updated, dir] = await Promise.all([fetchCustomers(), fetchCustomerDirectory()]);
              setCustomers(updated);
              setCustomerDirectory(dir);
            }}
            onBulkImportCustomers={async (rows) => {
              if (!user?.email) return 0;
              const imported = await adminBulkImportCustomers(rows, user.email);
              const [updated, dir] = await Promise.all([fetchCustomers(), fetchCustomerDirectory()]);
              setCustomers(updated);
              setCustomerDirectory(dir);
              return imported.length;
            }}
            onDeleteCustomer={async (id) => {
              if (!user?.email) return;
              await adminDeleteCustomer(id, user.email);
              const [updated, dir] = await Promise.all([fetchCustomers(), fetchCustomerDirectory()]);
              setCustomers(updated);
              setCustomerDirectory(dir);
            }}
            onSyncUnsavedPhones={async (entries) => {
              if (!user?.email) return 0;
              const added = await adminImportPhonesToCustomers(entries, user.email);
              const [updated, dir, leadsList] = await Promise.all([
                fetchCustomers(),
                fetchCustomerDirectory(),
                fetchWhatsAppLeads().catch(() => [])
              ]);
              setCustomers(updated);
              setCustomerDirectory(dir);
              setWhatsappLeads(leadsList);
              return added;
            }}
            unseenOrderIds={unseenOrderIds}
            highlightedOrderId={highlightedOrderId}
            requestedTab={requestedAdminTab}
            onClearRequestedTab={() => setRequestedAdminTab(null)}
            alertSoundEnabled={alertSoundEnabled}
            notifPermission={notifPermission}
            onToggleAlertSound={toggleAlertSound}
            onEnableBrowserNotifications={enableBrowserNotifications}
            onMarkOrderSeen={markOrderSeen}
            onMarkAllOrdersSeen={markAllOrdersSeen}
            onUpdateOrderDeliveryStatus={async (order, status) => {
              if (!user?.email) return;
              if (status === 'DELIVERED') {
                await adminMarkOrderDelivered(order, user.email);
                await loadAdmin();
              } else {
                await adminUpdateOrderDeliveryStatus(order.id, status, user.email);
              }
            }}
          />
        )}
      </div>

      {/* Heritage Footer with Contact */}
      <footer className="bg-[#0E271C] dark:bg-[#070E0B] border-t border-[#C99A2E]/40 text-white/90 py-12 mt-14 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-8 text-xs">
          <div className="flex items-start gap-3.5">
            <img
              src="/pwa-192x192.png"
              alt="Mauli Govardhan Goshala"
              className="w-10 h-10 rounded-full border border-[#C99A2E]/70 object-cover shrink-0 mt-0.5"
            />
            <div>
              <p className="font-display text-lg font-semibold text-[#FAF6EC]">{t.brand}</p>
              <p className="text-[#E8C56C] mt-0.5">
                {lang === 'mr' ? (settings.taglineMr || 'शुद्धतेची परंपरा, विश्वासाची चव!') : lang === 'hi' ? (settings.taglineHi || 'शुद्धता की परंपरा, विश्वास का स्वाद!') : (settings.taglineEn || 'Pure Gir Cow Dairy Products')}
              </p>
              <p className="text-white/70 mt-2 leading-relaxed">{settings.contactAddress}</p>
            </div>
          </div>
          <div className="space-y-1.5">
            <p className="font-semibold text-[#E8C56C] tracking-wide uppercase text-[11px] font-mono">{tr(lang, 'ग्राहक सेवा', 'ग्राहक सेवा', 'Customer Support')}</p>
            <p className="text-white/85 font-mono">{settings.contactPhone}</p>
            <p className="text-white/85 font-mono">{settings.contactEmail}</p>
          </div>
          <div className="space-y-1.5 md:text-right">
            <p className="font-semibold text-[#E8C56C] tracking-wide uppercase text-[11px] font-mono">{tr(lang, 'सेवा क्षेत्र', 'सेवा क्षेत्र', 'Operating Region')}</p>
            <p className="text-white/85">{tr(lang, 'फक्त महाराष्ट्र, भारत · INR (₹)', 'केवल महाराष्ट्र, भारत · INR (₹)', 'Maharashtra, India Only · INR (₹)')}</p>
            <p className="text-white/60">{tr(lang, 'सकाळची शुद्ध गीर गाय दूध डिलिव्हरी', 'सुबह की शुद्ध गिर गाय दूध डिलीवरी', 'Fresh morning Gir cow dairy delivery')}</p>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-9 pt-6 border-t border-[#C99A2E]/25 flex flex-col sm:flex-row justify-between gap-2 text-[11px] text-white/60">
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
        customerDirectory={customerDirectory}
        wallet={myWallet}
        user={user}
        onSignIn={handleSignIn}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onPlaceOrder={handlePlaceOrder}
      />

      {/* Quick Added-to-Bag Feedback Toast (visible when Bag is closed) */}
      {bagToast && !cartOpen && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 right-3 left-3 md:left-auto md:w-[320px] z-40 no-print"
        >
          <div className="bg-[#163828] dark:bg-[#1E4734] text-white border border-[#C99A2E]/60 rounded-xl shadow-xl px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0 text-xs">
              <p className="font-semibold truncate">{bagToast.label}</p>
              <p className="text-white/80 text-[11px]">
                {tr(
                  lang,
                  `बॅगमध्ये जोडले (+${bagToast.qty}) · एकूण ${cartCount}`,
                  `बैग में जोड़ा गया (+${bagToast.qty}) · कुल ${cartCount}`,
                  `Added to bag (+${bagToast.qty}) · Total ${cartCount}`
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setBagToast(null);
                setCartOpen(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#C99A2E] text-[#10291D] text-xs font-semibold hover:bg-[#D9AC42] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {tr(lang, 'बॅग उघडा', 'बैग खोलें', 'Open Bag')}
            </button>
          </div>
        </div>
      )}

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
        onSignOut={handleSignOut}
      />

      {/* Mobile App Fixed Bottom 5-Tab Navigation Bar (60px + safe-area) */}
      <nav
        aria-label={tr(lang, 'मुख्य नेव्हिगेशन', 'मुख्य नेविगेशन', 'Primary Navigation')}
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#FFFFFF]/95 dark:bg-[#111C16]/95 backdrop-blur-md border-t border-[#E0D6BC] dark:border-[#24382E] pb-safe no-print"
      >
        <div className="h-[60px] grid grid-cols-5 items-center">
          {mobileNavItems.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 h-full transition-colors cursor-pointer ${
                  active
                    ? 'text-[#163828] dark:text-[#8FD8B0]'
                    : 'text-[#6A746E] dark:text-[#8A9991]'
                }`}
              >
                <div className={`relative p-1 rounded-xl transition-colors ${active ? 'bg-[#ECFDF5] dark:bg-[#1B2D24]' : ''}`}>
                  {item.icon}
                  {item.id === 'admin' && unseenOrdersCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#C99A2E] text-[#10291D] text-[9px] font-mono font-bold flex items-center justify-center animate-pulse shadow">
                      {unseenOrdersCount}
                    </span>
                  )}
                </div>
                <span className={`text-[10px] leading-none truncate max-w-[68px] ${active ? 'font-semibold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Live Floating New Order Notification Toast for Admin (Visible on any tab) */}
      {isAdmin && liveOrderToast && (() => {
        const phone = resolveOrderCustomerPhone(liveOrderToast, customers);
        const msg = buildOrderBillMessage(liveOrderToast, settings, lang);
        const waUrl = buildWhatsAppUrl(phone, msg) || buildWhatsAppShareUrl(msg);
        return (
          <div className="fixed top-16 md:top-20 right-3 left-3 md:left-auto md:w-[360px] z-50 no-print">
            <div className="bg-[#FFFBEB] dark:bg-[#24200F] border-2 border-[#C99A2E] rounded-2xl shadow-2xl p-4 space-y-2.5 ring-4 ring-[#C99A2E]/25">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-[#C99A2E] text-[#10291D] flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4 animate-bounce" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#92400E] dark:text-[#E8C56C]">
                      {tr(lang, 'नवीन ऑर्डर आली आहे!', 'नया ऑर्डर आया है!', 'New Order Received!')}
                    </p>
                    <p className="font-mono text-[11px] font-semibold text-[#161B18] dark:text-[#F0EDE4]">
                      {liveOrderToast.orderNumber} · {formatINR(liveOrderToast.finalPayable)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setLiveOrderToast(null)}
                  aria-label="Dismiss notification"
                  className="p-1 text-[#6A746E] hover:text-[#161B18] dark:text-[#B2BDB7] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="text-xs bg-white/80 dark:bg-[#0F1A14]/70 rounded-xl px-3 py-2 border border-[#E0D6BC] dark:border-[#2E483C]">
                <p className="font-bold text-[#161B18] dark:text-[#F0EDE4]">{liveOrderToast.customerName}</p>
                {phone && <p className="font-mono font-semibold text-[#163828] dark:text-[#8FD8B0] mt-0.5">{phone}</p>}
                <p className="text-[11px] text-[#4A544E] dark:text-[#B2BDB7] mt-0.5 truncate">{liveOrderToast.itemSummary}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => openOrderInAdmin(liveOrderToast.id)}
                  className="py-2 px-3 rounded-xl bg-[#1D352B] dark:bg-[#23543D] text-white text-xs font-semibold hover:bg-[#274639] cursor-pointer"
                >
                  {tr(lang, 'ऑर्डर पहा', 'ऑर्डर देखें', 'View Order')}
                </button>
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    markOrderSeen(liveOrderToast.id);
                    setLiveOrderToast(null);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#15803D] text-white text-xs font-semibold hover:bg-[#166534]"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>{tr(lang, 'WhatsApp पावती', 'WhatsApp रसीद', 'WhatsApp')}</span>
                </a>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Auto-shown Direct App Install / Create Shortcut Prompt */}
      <PWAInstallBanner lang={lang} />

      {/* Printable Invoice Modal */}
      <InvoiceModal
        lang={lang}
        invoice={selectedInvoice}
        settings={settings}
        customerPhone={
          selectedInvoice
            ? (myOrders.find((o) => o.id === selectedInvoice.orderId)?.customerPhone ||
               allOrders.find((o) => o.id === selectedInvoice.orderId)?.customerPhone ||
               undefined)
            : undefined
        }
        onClose={() => setSelectedInvoice(null)}
      />
      {/* Cute Bal Shri Krishna Welcome Greeting on App Launch */}
      <KrishnaWelcomeSplash lang={lang} onEnter={playGoshalaAmbience} />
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
