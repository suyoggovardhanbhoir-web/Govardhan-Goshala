import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import {
  Bell,
  Database,
  Download,
  LogOut,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2
} from 'lucide-react';
import {
  AuditLogRecord,
  BottleInventory,
  BottleLedger,
  BottleReturn,
  BusinessSettings,
  CodCollection,
  CustomerRecord,
  CustomerWallet,
  DeliveryStatus,
  LangCode,
  OrderRecord,
  PackagingInventoryRecord,
  PricingHistoryRecord,
  CategoryRecord,
  CouponRecord,
  Product,
  RefundRecord,
  ServiceablePincode,
  StaffRoleRecord,
  SubscriptionDeliveryTask,
  SubscriptionRecord,
  TestimonialItem,
  WhatsAppLeadRecord
} from '../lib/types';
import { DEFAULT_TESTIMONIALS } from '../lib/defaults';
import { formatINR, formatPackaging, formatStatus, tr, TRANSLATIONS } from '../lib/i18n';
import { downloadSafeCsv } from '../lib/exportCsv';
import {
  AdminCatalogPanel,
  AdminCustomersPanel,
  AdminSchedulerAndStaffPanel,
  AdminServiceabilityPanel
} from './AdminExtras';
import { AdminWhatsAppPanel } from './AdminWhatsAppPanel';
import { AdminOrdersPanel, resolveOrderCustomerPhone } from './AdminOrdersPanel';
import { VoiceField } from './VoiceInputButton';

type AdminTab =
  | 'overview'
  | 'orders'
  | 'whatsapp'
  | 'customers'
  | 'catalog'
  | 'pricing'
  | 'packaging'
  | 'bottles'
  | 'scheduler'
  | 'serviceability'
  | 'payments'
  | 'settings'
  | 'audit';

interface Props {
  lang: LangCode;
  isAdmin: boolean;
  user: { uid: string; email: string | null; displayName: string | null } | null;
  products: Product[];
  settings: BusinessSettings;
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
  categories: CategoryRecord[];
  pincodes: ServiceablePincode[];
  coupons: CouponRecord[];
  dailyTasks: SubscriptionDeliveryTask[];
  staffRoles: StaffRoleRecord[];
  customers: CustomerRecord[];
  whatsappLeads: WhatsAppLeadRecord[];
  isDark?: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSeedCatalog: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onUpdatePricing: (params: {
    product: Product;
    newOneTimePrice: number;
    newSubscriptionPrice: number;
    subscriptionEnabled: boolean;
    effectiveDate: string;
    reason: string;
  }) => Promise<void>;
  onSaveSettings: (settings: BusinessSettings) => Promise<void>;
  onApproveReturn: (params: {
    returnId: string;
    acceptedQty: number;
    damagedQty: number;
    damageChargePerBottle: number;
    depositPerBottle: number;
    remarks: string;
  }) => Promise<number>;
  onMarkSanitized: (qty: number) => Promise<void>;
  onReconcileCod: (codId: string) => Promise<void>;
  onSaveProduct: (p: Product) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
  onSaveCategory: (c: CategoryRecord) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onSavePincode: (pin: ServiceablePincode) => Promise<void>;
  onDeletePincode: (id: string) => Promise<void>;
  onSaveCoupon: (c: CouponRecord) => Promise<void>;
  onDeleteCoupon: (id: string) => Promise<void>;
  onGenerateTasks: (dateIso: string) => Promise<number>;
  onSaveStaff: (staff: StaffRoleRecord) => Promise<void>;
  onSaveCustomer: (customer: CustomerRecord) => Promise<void>;
  onBulkImportCustomers: (rows: Omit<CustomerRecord, 'id' | 'createdAt' | 'updatedAt' | 'source' | 'state'>[]) => Promise<number>;
  onDeleteCustomer: (id: string) => Promise<void>;
  onSyncUnsavedPhones: (entries: { name: string; phone: string; customerType: 'REGULAR' | 'RANDOM'; village: string; pincode: string }[]) => Promise<number>;
  unseenOrderIds: Set<string>;
  highlightedOrderId?: string | null;
  requestedTab?: AdminTab | null;
  onClearRequestedTab?: () => void;
  alertSoundEnabled: boolean;
  notifPermission: NotificationPermission | 'unsupported';
  onToggleAlertSound: () => void;
  onEnableBrowserNotifications: () => Promise<void>;
  onMarkOrderSeen: (orderId: string) => void;
  onMarkAllOrdersSeen: () => void;
  onUpdateOrderDeliveryStatus: (order: OrderRecord, status: DeliveryStatus) => Promise<void>;
}

export const AdminDashboard: React.FC<Props> = ({
  lang,
  isAdmin,
  user,
  products,
  settings,
  orders,
  subscriptions,
  bottleReturns,
  bottleLedgers,
  bottleInventory,
  packagingInventory,
  codCollections,
  pricingHistory,
  refunds,
  auditLogs,
  wallets,
  categories,
  pincodes,
  coupons,
  dailyTasks,
  staffRoles,
  customers,
  whatsappLeads,
  isDark = false,
  onSignIn,
  onSignOut,
  onSeedCatalog,
  onRefresh,
  onUpdatePricing,
  onSaveSettings,
  onApproveReturn,
  onMarkSanitized,
  onReconcileCod,
  onSaveProduct,
  onDeleteProduct,
  onSaveCategory,
  onDeleteCategory,
  onSavePincode,
  onDeletePincode,
  onSaveCoupon,
  onDeleteCoupon,
  onGenerateTasks,
  onSaveStaff,
  onSaveCustomer,
  onBulkImportCustomers,
  onDeleteCustomer,
  onSyncUnsavedPhones,
  unseenOrderIds,
  highlightedOrderId,
  requestedTab,
  onClearRequestedTab,
  alertSoundEnabled,
  notifPermission,
  onToggleAlertSound,
  onEnableBrowserNotifications,
  onMarkOrderSeen,
  onMarkAllOrdersSeen,
  onUpdateOrderDeliveryStatus
}) => {
  const t = TRANSLATIONS[lang];
  const [tab, setTab] = useState<AdminTab>('overview');
  useEffect(() => {
    if (requestedTab) {
      setTab(requestedTab);
      onClearRequestedTab?.();
    }
  }, [requestedTab, onClearRequestedTab]);
  const [toast, setToast] = useState('');
  const [editingSettings, setEditingSettings] = useState<BusinessSettings>(settings);
  useEffect(() => {
    setEditingSettings(settings);
  }, [settings]);
  const [priceDrafts, setPriceDrafts] = useState<
    Record<string, { oneTime: number; sub: number; enabled: boolean; date: string; reason: string }>
  >({});
  const [inspectionDrafts, setInspectionDrafts] = useState<
    Record<string, { accepted: number; damaged: number; remarks: string }>
  >({});

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? '' : c)), 3500);
  };

  // Distinct Revenue vs Refundable Deposit Liability Metrics
  const metrics = useMemo(() => {
    const oneTimeSales = orders
      .filter((o) => o.purchaseType === 'ONE_TIME' && o.paymentStatus !== 'CANCELLED' && o.paymentStatus !== 'FAILED')
      .reduce((acc, o) => acc + (o.productSubtotal - o.discount), 0);

    const subRevenue = subscriptions
      .filter((s) => s.status === 'ACTIVE')
      .reduce((acc, s) => acc + s.cycleAmount, 0);

    const onlineCollections = orders
      .filter((o) => o.paymentMethod !== 'COD' && o.paymentStatus === 'PAID')
      .reduce((acc, o) => acc + o.finalPayable, 0);

    const codCollected = codCollections
      .filter((c) => c.status === 'COD_COLLECTED' || c.status === 'RECONCILED')
      .reduce((acc, c) => acc + c.amountCollected, 0);

    const outstandingPayments = orders
      .filter((o) => o.paymentStatus === 'COD_DUE' || o.paymentStatus === 'PENDING')
      .reduce((acc, o) => acc + o.finalPayable, 0);

    const depositsCollected = bottleLedgers.reduce((acc, l) => acc + l.depositCollected, 0)
      || orders.reduce((acc, o) => acc + o.bottleDeposits, 0);

    const depositsCredited = bottleLedgers.reduce((acc, l) => acc + l.depositCredited, 0);
    const walletLiability = wallets.reduce((acc, w) => acc + w.balance, 0);
    const bottlesOutstanding = bottleLedgers.reduce((acc, l) => acc + l.qtyOutstanding, 0) || (bottleInventory?.issued ?? 0);
    const bottlesReturned = bottleLedgers.reduce((acc, l) => acc + l.qtyReturned, 0) || (bottleInventory?.returned ?? 0);

    const dailyMilkDemandLitres = subscriptions
      .filter((s) => s.status === 'ACTIVE')
      .reduce((acc, s) => acc + s.quantityPerDelivery, 0);

    return {
      oneTimeSales,
      subRevenue,
      onlineCollections,
      codCollected,
      outstandingPayments,
      depositsCollected,
      depositsCredited,
      walletLiability,
      bottlesOutstanding,
      bottlesReturned,
      dailyMilkDemandLitres
    };
  }, [orders, subscriptions, codCollections, bottleLedgers, bottleInventory, wallets]);

  const chartData = [
    { name: t.oneTime, amount: metrics.oneTimeSales },
    { name: t.subscription, amount: metrics.subRevenue },
    { name: tr(lang, 'रोख जमा', 'नकद संग्रह', 'COD Collected'), amount: metrics.codCollected },
    { name: tr(lang, 'अनामत दायित्व', 'जमा दायित्व', 'Deposit Liability'), amount: Math.max(0, metrics.depositsCollected - metrics.depositsCredited) },
    { name: tr(lang, 'वॉलेट दायित्व', 'वॉलेट दायित्व', 'Wallet Liability'), amount: metrics.walletLiability }
  ];

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#161B18] dark:text-[#F0EDE4] mb-3">{tr(lang, 'अॅडमिन डॅशबोर्ड', 'एडमिन डैशबोर्ड', 'Admin Dashboard')}</h1>
        <p className="text-sm text-[#4A544E] dark:text-[#B2BDB7] mb-6">{t.signInRequired}</p>
        <button onClick={onSignIn} className="px-6 py-3 bg-[#1D352B] dark:bg-[#23543D] dark:hover:bg-[#2B664A] text-white text-sm font-medium rounded-xl cursor-pointer">
          {t.signIn}
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <ShieldCheck className="w-8 h-8 text-[#92400E] dark:text-[#E8C56C] mx-auto mb-3" />
        <h1 className="font-display text-2xl font-semibold text-[#161B18] dark:text-[#F0EDE4] mb-2">{tr(lang, 'अॅडमिन परवानगी आवश्यक', 'एडमिन अनुमति आवश्यक', 'Admin Access Required')}</h1>
        <p className="text-sm text-[#4A544E] dark:text-[#B2BDB7] mb-6">
          {lang === 'mr' ? (
            <>तुम्ही <span className="font-mono">{user.email}</span> म्हणून लॉगिन आहात. किंमती, बाटली अनामत, परतावा आणि COD सेटिंग्ज बदलण्यासाठी केवळ अधिकृत माऊली गोवर्धन गोशाळा अॅडमिनला परवानगी आहे.</>
          ) : lang === 'hi' ? (
            <>आप <span className="font-mono">{user.email}</span> के रूप में साइन इन हैं। कीमत, बोतल जमा, रिफंड व COD सेटिंग्स बदलने की अनुमति केवल अधिकृत एडमिन को है।</>
          ) : (
            <>Signed in as <span className="font-mono">{user.email}</span>. Only authorized Mauli Govardhan Goshala administrators can edit pricing, bottle deposits, refunds, and COD settings.</>
          )}
        </p>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#991B1B] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#2F1616] border border-[#FECACA] dark:border-[#5C2323] rounded-xl hover:bg-[#FEE2E2] dark:hover:bg-[#3B1B1B] transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>{t.signOut}</span>
        </button>
      </div>
    );
  }

  const unseenOrdersCount = useMemo(
    () => orders.reduce((acc, o) => acc + (unseenOrderIds.has(o.id) ? 1 : 0), 0),
    [orders, unseenOrderIds]
  );

  const tabs: { id: AdminTab; label: string; isWhatsApp?: boolean; badge?: number }[] = [
    { id: 'overview', label: tr(lang, 'अहवाल आणि आढावा', 'रिपोर्ट और सारांश', 'Reports & Overview') },
    { id: 'orders', label: tr(lang, 'ऑर्डर्स (लाईव्ह)', 'ऑर्डर (लाइव)', 'Orders (Live)'), badge: unseenOrdersCount },
    { id: 'whatsapp', label: tr(lang, 'WhatsApp प्रमोशन', 'WhatsApp प्रचार', 'WhatsApp Promotions'), isWhatsApp: true },
    { id: 'customers', label: tr(lang, 'ग्राहक यादी (नियमित / रँडम)', 'ग्राहक सूची (नियमित / रैंडम)', 'Customers (Regular / Random)') },
    { id: 'catalog', label: tr(lang, 'उत्पादने व कॅटेगरीज', 'उत्पाद व श्रेणियाँ', 'Products & Categories') },
    { id: 'pricing', label: tr(lang, 'दुहेरी किंमत प्रणाली', 'दोहरी कीमत प्रणाली', 'Dual Pricing') },
    { id: 'packaging', label: tr(lang, 'पॅकिंग साठा', 'पैकिंग स्टॉक', 'Packaging Inventory') },
    { id: 'bottles', label: tr(lang, 'बाटली परतावा व लेजर', 'बोतल वापसी व लेजर', 'Bottle Returns & Ledger') },
    { id: 'scheduler', label: tr(lang, 'दैनंदिन वेळापत्रक व स्टाफ', 'दैनिक शेड्यूल व स्टाफ', 'Daily Scheduler & Staff') },
    { id: 'serviceability', label: tr(lang, 'पिनकोड व कूपन्स', 'पिनकोड व कूपन', 'PIN Codes & Coupons') },
    { id: 'payments', label: tr(lang, 'पेमेंट्स आणि COD', 'भुगतान व COD', 'Payments & COD') },
    { id: 'settings', label: tr(lang, 'ब्रँड आणि धोरणे', 'ब्रांड और नीतियां', 'Brand & Policy Settings') },
    { id: 'audit', label: tr(lang, 'ऑडिट नोंदी', 'ऑडिट लॉग', 'Audit Logs') }
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 flex flex-col lg:flex-row gap-5 lg:gap-8">
      {/* Sidebar Navigation (scrollable horizontal strip on mobile) */}
      <aside className="lg:w-60 shrink-0 space-y-2 lg:space-y-1">
        <p className="text-xs font-medium text-[#6A746E] dark:text-[#8A9991] px-1 lg:px-3 lg:mb-2">{tr(lang, 'गोवर्धन कामकाज', 'गोवर्धन संचालन', 'Govardhan Operations')}</p>
        <div className="flex lg:flex-col overflow-x-auto no-scrollbar gap-1.5 lg:gap-1 pb-2 lg:pb-0">
          {tabs.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`shrink-0 lg:w-full text-left px-3 py-2 lg:py-2.5 text-xs sm:text-sm rounded-xl lg:rounded-lg transition-colors cursor-pointer whitespace-nowrap inline-flex items-center justify-between gap-2 ${
                tab === item.id
                  ? item.isWhatsApp
                    ? 'bg-[#15803D] text-white font-medium'
                    : 'bg-[#1D352B] dark:bg-[#23543D] text-white font-medium'
                  : 'bg-white lg:bg-transparent dark:bg-[#14211B] lg:dark:bg-transparent border lg:border-0 border-[#E0D6BC] dark:border-[#24382E] text-[#4A544E] dark:text-[#B2BDB7] hover:bg-[#EFECE6] dark:hover:bg-[#1B2D24] hover:text-[#161B18] dark:hover:text-[#F0EDE4]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                {item.isWhatsApp && <MessageCircle className="w-3.5 h-3.5 shrink-0" />}
                {item.id === 'orders' && <Bell className={`w-3.5 h-3.5 shrink-0 ${item.badge ? 'text-[#C99A2E] animate-pulse' : ''}`} />}
                <span>{item.label}</span>
              </span>
              {Boolean(item.badge && item.badge > 0) && (
                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[#C99A2E] text-[#10291D] text-[10px] font-mono font-bold">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="pt-3 lg:pt-6 mt-2 lg:mt-6 border-t border-[#E2DED5] dark:border-[#24382E] flex flex-wrap lg:flex-col gap-2">
          <button
            onClick={async () => {
              await onSeedCatalog();
              flash(tr(lang, 'डेअरी कॅटलॉग, पॅकिंग व साठा नोंदी Firestore मध्ये लोड झाल्या.', 'डेयरी कैटलॉग, पैकिंग व स्टॉक Firestore में लोड हो गए।', 'Dairy catalog, packaging & inventory defaults synced to Firestore.'));
            }}
            className="flex-1 lg:flex-initial lg:w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium border border-[#D8D3C8] dark:border-[#2A3F34] rounded-lg bg-white dark:bg-[#14211B] text-[#161B18] dark:text-[#F0EDE4] hover:bg-[#F3F1EC] dark:hover:bg-[#1B2D24] cursor-pointer whitespace-nowrap"
          >
            <Database className="w-3.5 h-3.5" /> {t.seedCatalog}
          </button>
          <button
            onClick={async () => {
              await onRefresh();
              flash(tr(lang, 'डॅशबोर्ड माहिती ताजी केली.', 'डैशबोर्ड डेटा रिफ्रेश किया गया।', 'Dashboard refreshed from Firestore.'));
            }}
            className="flex-1 lg:flex-initial lg:w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#4A544E] dark:text-[#B2BDB7] hover:bg-[#EFECE6] dark:hover:bg-[#1B2D24] rounded-lg cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" /> {tr(lang, 'माहिती रिफ्रेश करा', 'डेटा रिफ्रेश करें', 'Refresh Data')}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#2F1616] border border-[#FECACA] dark:border-[#5C2323] hover:bg-[#FEE2E2] dark:hover:bg-[#3B1B1B] rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> {t.signOut}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 space-y-6">
        {toast && (
          <div className="p-3 bg-[#ECFDF5] dark:bg-[#112A1F] border border-[#A7F3D0] dark:border-[#1E563B] text-[#166534] dark:text-[#8FD8B0] text-xs rounded-lg">
            {toast}
          </div>
        )}

        {/* TAB 1: Overview & Reports */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#161B18] dark:text-[#F0EDE4]">{tr(lang, 'अहवाल आणि उत्पन्न विभागणी', 'रिपोर्ट और राजस्व विभाजन', 'Reports & Revenue Separation')}</h1>
                <p className="text-xs text-[#6A746E] dark:text-[#8A9991] mt-1">
                  {tr(lang, 'उत्पादनाचे उत्पन्न हे काचेच्या बाटलीची परतावा योग्य अनामत व ग्राहक वॉलेट दायित्वापेक्षा पूर्णपणे वेगळे मोजले जाते.', 'उत्पाद राजस्व को कांच की बोतल जमा व ग्राहक वॉलेट दायित्व से अलग रखा जाता है।', 'Product revenue is strictly separated from refundable glass bottle deposits and customer wallet liabilities.')}
                </p>
              </div>
              <button
                onClick={() =>
                  downloadSafeCsv(
                    'govardhan-sales-report',
                    ['Order Number', 'Customer', 'Type', 'Payment Method', 'Payment Status', 'Product Revenue', 'Bottle Deposit (Liability)', 'Final Payable'],
                    orders.map((o) => [
                      o.orderNumber,
                      o.customerName,
                      o.purchaseType,
                      o.paymentMethod,
                      o.paymentStatus,
                      o.productSubtotal - o.discount,
                      o.bottleDeposits,
                      o.finalPayable
                    ])
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-white dark:bg-[#14211B] border border-[#D8D3C8] dark:border-[#2A3F34] text-[#161B18] dark:text-[#F0EDE4] rounded-lg hover:bg-[#F3F1EC] dark:hover:bg-[#1B2D24] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> {t.exportCsv}
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl p-4">
                <p className="text-xs text-[#6A746E] dark:text-[#8A9991]">{tr(lang, 'एकदा खरेदी विक्री (उत्पन्न)', 'एकमुश्त बिक्री (राजस्व)', 'One Time Sales (Revenue)')}</p>
                <p className="font-mono text-xl font-semibold tabular-nums text-[#161B18] dark:text-[#F0EDE4] mt-1">{formatINR(metrics.oneTimeSales)}</p>
              </div>
              <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl p-4">
                <p className="text-xs text-[#6A746E] dark:text-[#8A9991]">{tr(lang, 'सक्रिय सबस्क्रिप्शन उलाढाल', 'सक्रिय सब्सक्रिप्शन चक्र', 'Active Subscription Cycle')}</p>
                <p className="font-mono text-xl font-semibold tabular-nums text-[#161B18] dark:text-[#F0EDE4] mt-1">{formatINR(metrics.subRevenue)}</p>
              </div>
              <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl p-4">
                <p className="text-xs text-[#6A746E] dark:text-[#8A9991]">{tr(lang, 'ऑनलाइन + रोख जमा', 'ऑनलाइन + नकद संग्रह', 'Online + COD Collected')}</p>
                <p className="font-mono text-xl font-semibold tabular-nums text-[#166534] dark:text-[#8FD8B0] mt-1">
                  {formatINR(metrics.onlineCollections + metrics.codCollected)}
                </p>
              </div>
              <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl p-4">
                <p className="text-xs text-[#6A746E] dark:text-[#8A9991]">{tr(lang, 'येणे बाकी पेमेंट्स', 'लंबित भुगतान', 'Outstanding Payments')}</p>
                <p className="font-mono text-xl font-semibold tabular-nums text-[#92400E] dark:text-[#E8C56C] mt-1">
                  {formatINR(metrics.outstandingPayments)}
                </p>
              </div>
              <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl p-4">
                <p className="text-xs text-[#6A746E] dark:text-[#8A9991]">{tr(lang, 'गोळा केलेली बाटली अनामत', 'संग्रहित बोतल जमा', 'Bottle Deposits Collected')}</p>
                <p className="font-mono text-xl font-semibold tabular-nums text-[#92400E] dark:text-[#E8C56C] mt-1">
                  {formatINR(metrics.depositsCollected)}
                </p>
              </div>
              <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl p-4">
                <p className="text-xs text-[#6A746E] dark:text-[#8A9991]">{tr(lang, 'परत केलेली बाटली अनामत', 'क्रेडिट बोतल जमा', 'Bottle Deposits Credited')}</p>
                <p className="font-mono text-xl font-semibold tabular-nums text-[#166534] dark:text-[#8FD8B0] mt-1">
                  {formatINR(metrics.depositsCredited)}
                </p>
              </div>
              <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl p-4">
                <p className="text-xs text-[#6A746E] dark:text-[#8A9991]">{tr(lang, 'ग्राहकाकडील / परत बाटल्या', 'जारी / वापस बोतलें', 'Bottles Out / Returned')}</p>
                <p className="font-mono text-xl font-semibold tabular-nums text-[#161B18] dark:text-[#F0EDE4] mt-1">
                  {metrics.bottlesOutstanding} / {metrics.bottlesReturned}
                </p>
              </div>
              <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl p-4">
                <p className="text-xs text-[#6A746E] dark:text-[#8A9991]">{tr(lang, 'दैनंदिन दुधाची मागणी', 'दैनिक दूध मांग', 'Daily Milk Demand')}</p>
                <p className="font-mono text-xl font-semibold tabular-nums text-[#1D352B] dark:text-[#8FD8B0] mt-1">
                  {metrics.dailyMilkDemandLitres} {tr(lang, 'लि.', 'ली.', 'L')}
                </p>
              </div>
            </div>

            <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl p-5 sm:p-6">
              <h2 className="text-sm font-semibold text-[#161B18] dark:text-[#F0EDE4] mb-4">{tr(lang, 'विक्री उत्पन्न आणि अनामत / वॉलेट दायित्वे (INR)', 'बिक्री राजस्व बनाम जमा व वॉलेट दायित्व (INR)', 'Sales Revenue vs Refundable Deposit & Wallet Liabilities (INR)')}</h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#24382E' : '#EFECE6'} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: isDark ? '#B2BDB7' : '#4A544E' }} />
                    <YAxis tick={{ fontSize: 12, fill: isDark ? '#B2BDB7' : '#4A544E' }} />
                    <Tooltip
                      formatter={(val) => formatINR(Number(val))}
                      contentStyle={{
                        backgroundColor: isDark ? '#14211B' : '#FFFFFF',
                        borderColor: isDark ? '#24382E' : '#E2DED5',
                        color: isDark ? '#F0EDE4' : '#161B18',
                        borderRadius: '10px',
                        fontSize: '12px'
                      }}
                    />
                    <Bar dataKey="amount" fill={isDark ? '#54B07E' : '#1D352B'} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Recent Orders Preview with Customer Name, Mobile Number & Highlighting */}
            <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-[#161B18] dark:text-[#F0EDE4]">
                    {tr(lang, 'ताज्या ऑर्डर्स (नाव व मोबाईल नंबरसह)', 'हाल के ऑर्डर (नाम व मोबाइल नंबर सहित)', 'Recent Orders (Name & Mobile)')}
                  </h2>
                  {unseenOrdersCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#C99A2E] text-[#10291D] text-[10px] font-bold animate-pulse">
                      {tr(lang, `${unseenOrdersCount} नवीन`, `${unseenOrdersCount} नए`, `${unseenOrdersCount} New`)}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className="text-xs font-semibold text-[#163828] dark:text-[#8FD8B0] hover:underline cursor-pointer whitespace-nowrap"
                >
                  {tr(lang, 'सर्व ऑर्डर्स पहा →', 'सभी ऑर्डर देखें →', 'View All Orders →')}
                </button>
              </div>

              {orders.length === 0 ? (
                <p className="text-xs text-[#6A746E] dark:text-[#8A9991] py-4 text-center">
                  {tr(lang, 'अद्याप कोणतीही ऑर्डर आलेली नाही.', 'अभी तक कोई ऑर्डर नहीं आया है।', 'No orders yet.')}
                </p>
              ) : (
                <div className="divide-y divide-[#EFECE6] dark:divide-[#1E3128]">
                  {orders.slice(0, 5).map((ord) => {
                    const isNew = unseenOrderIds.has(ord.id);
                    const phone = resolveOrderCustomerPhone(ord, customers);
                    const telHref = phone.replace(/\D/g, '').length >= 10 ? `tel:${phone.replace(/[^0-9+]/g, '')}` : null;
                    return (
                      <div
                        key={ord.id}
                        onClick={() => {
                          onMarkOrderSeen(ord.id);
                          setTab('orders');
                        }}
                        className={`py-2.5 px-2.5 -mx-2.5 rounded-lg flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                          isNew
                            ? 'bg-[#FFFBEB] dark:bg-[#24200F] ring-1 ring-[#C99A2E] my-1'
                            : 'hover:bg-[#FAF9F6] dark:hover:bg-[#1A2A22]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {isNew && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#C99A2E] text-[#10291D] text-[10px] font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#7F1D1D] animate-ping" />
                                {tr(lang, 'नवीन', 'नया', 'NEW')}
                              </span>
                            )}
                            <span className="text-xs font-bold text-[#161B18] dark:text-[#F0EDE4] truncate">{ord.customerName}</span>
                            <span className="font-mono text-[11px] text-[#6A746E] dark:text-[#8A9991]">{ord.orderNumber}</span>
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-[11px]">
                            <span className="font-mono font-semibold text-[#163828] dark:text-[#8FD8B0]">
                              {phone || tr(lang, 'नंबर नाही', 'नंबर नहीं', 'No phone')}
                            </span>
                            {telHref && (
                              <a
                                href={telHref}
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-0.5 text-[#1D4ED8] dark:text-[#93C5FD] hover:underline"
                              >
                                <Phone className="w-3 h-3" /> {tr(lang, 'कॉल', 'कॉल', 'Call')}
                              </a>
                            )}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-xs font-bold tabular-nums text-[#161B18] dark:text-[#F0EDE4]">
                            {formatINR(ord.finalPayable)}
                          </p>
                          <p className="text-[10px] text-[#6A746E] dark:text-[#8A9991]">
                            {formatStatus(ord.deliveryStatus, lang)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: Live Orders Management */}
        {tab === 'orders' && (
          <AdminOrdersPanel
            lang={lang}
            orders={orders}
            customers={customers}
            settings={settings}
            unseenOrderIds={unseenOrderIds}
            highlightedOrderId={highlightedOrderId}
            alertSoundEnabled={alertSoundEnabled}
            notifPermission={notifPermission}
            onToggleAlertSound={onToggleAlertSound}
            onEnableBrowserNotifications={onEnableBrowserNotifications}
            onMarkOrderSeen={onMarkOrderSeen}
            onMarkAllSeen={onMarkAllOrdersSeen}
            onUpdateDeliveryStatus={onUpdateOrderDeliveryStatus}
            onFlash={flash}
          />
        )}

        {/* TAB: WhatsApp Auto-Saved Numbers & Promotion Hub */}
        {tab === 'whatsapp' && (
          <AdminWhatsAppPanel
            lang={lang}
            customers={customers}
            orders={orders}
            leads={whatsappLeads}
            products={products}
            coupons={coupons}
            settings={settings}
            onSyncUnsavedToCustomers={onSyncUnsavedPhones}
            onFlash={flash}
          />
        )}

        {/* TAB 2: Dual Pricing Management */}
        {tab === 'pricing' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#161B18] dark:text-[#F0EDE4]">{tr(lang, 'दुहेरी किंमत व्यवस्थापन', 'दोहरी कीमत प्रबंधन', 'Dual Pricing Management')}</h1>
                <p className="text-xs text-[#6A746E] dark:text-[#8A9991] mt-1">
                  {tr(lang, 'नवीन किंमती दिलेल्या तारखेपासून लागू होतील आणि आधीच्या निश्चित ऑर्डरच्या किंमती बदलणार नाहीत.', 'कीमत परिवर्तन प्रभावी तिथि से लागू होंगे और पुराने कन्फर्म ऑर्डर नहीं बदलेंगे।', 'Price revisions apply from their effective date and never alter previously confirmed order snapshots.')}
                </p>
              </div>
              <button
                onClick={() =>
                  downloadSafeCsv(
                    'govardhan-pricing',
                    ['SKU', 'Product', 'Variant', 'One Time Price', 'Subscription Price', 'Sub Enabled', 'Effective Date'],
                    products.map((p) => [
                      p.sku,
                      p.nameEn,
                      p.variantLabel,
                      p.oneTimePrice,
                      p.subscriptionPrice,
                      p.subscriptionEnabled,
                      p.effectiveDate
                    ])
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-white dark:bg-[#14211B] border border-[#D8D3C8] dark:border-[#2A3F34] text-[#161B18] dark:text-[#F0EDE4] rounded-lg hover:bg-[#F3F1EC] dark:hover:bg-[#1B2D24] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> {tr(lang, 'किंमत CSV डाउनलोड', 'कीमत CSV डाउनलोड', 'Export Pricing CSV')}
              </button>
            </div>

            <div className="overflow-x-auto bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8F8F6] dark:bg-[#1B2D24] text-[#4A544E] dark:text-[#B2BDB7] border-b border-[#E2DED5] dark:border-[#24382E]">
                  <tr>
                    <th className="py-3 px-4 font-medium">{tr(lang, 'उत्पादन', 'उत्पाद', 'Product')}</th>
                    <th className="py-3 px-4 font-medium">{tr(lang, 'एकदा खरेदी (₹)', 'एकमुश्त (₹)', 'One Time (₹)')}</th>
                    <th className="py-3 px-4 font-medium">{tr(lang, 'सबस्क्रिप्शन (₹)', 'सब्सक्रिप्शन (₹)', 'Subscription (₹)')}</th>
                    <th className="py-3 px-4 font-medium">{tr(lang, 'सुरू', 'सक्रिय', 'Sub Active')}</th>
                    <th className="py-3 px-4 font-medium">{tr(lang, 'लागू तारीख', 'प्रभावी तिथि', 'Effective Date')}</th>
                    <th className="py-3 px-4 font-medium">{tr(lang, 'कारण', 'कारण', 'Reason')}</th>
                    <th className="py-3 px-4 font-medium text-right">{tr(lang, 'जतन', 'सहेजें', 'Save')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6] dark:divide-[#1E2F26]">
                  {products.map((p) => {
                    const d = priceDrafts[p.id] || {
                      oneTime: p.oneTimePrice,
                      sub: p.subscriptionPrice,
                      enabled: p.subscriptionEnabled,
                      date: p.effectiveDate,
                      reason: ''
                    };
                    return (
                      <tr key={p.id}>
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#161B18] dark:text-[#F0EDE4]">{p.nameEn}</div>
                          <div className="text-[11px] text-[#6A746E] dark:text-[#8A9991] font-mono">{p.variantLabel}</div>
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="number"
                            value={d.oneTime}
                            onChange={(e) =>
                              setPriceDrafts((prev) => ({ ...prev, [p.id]: { ...d, oneTime: Number(e.target.value) } }))
                            }
                            className="w-20 px-2 py-1 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded font-mono"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="number"
                            value={d.sub}
                            onChange={(e) =>
                              setPriceDrafts((prev) => ({ ...prev, [p.id]: { ...d, sub: Number(e.target.value) } }))
                            }
                            className="w-20 px-2 py-1 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded font-mono"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="checkbox"
                            checked={d.enabled}
                            onChange={(e) =>
                              setPriceDrafts((prev) => ({ ...prev, [p.id]: { ...d, enabled: e.target.checked } }))
                            }
                            className="accent-[#1D352B]"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="date"
                            value={d.date}
                            onChange={(e) =>
                              setPriceDrafts((prev) => ({ ...prev, [p.id]: { ...d, date: e.target.value } }))
                            }
                            className="px-2 py-1 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded font-mono"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="text"
                            value={d.reason}
                            onChange={(e) =>
                              setPriceDrafts((prev) => ({ ...prev, [p.id]: { ...d, reason: e.target.value } }))
                            }
                            placeholder={tr(lang, 'हंगामी चारा दर बदल', 'मौसमी चारा दर बदलाव', 'Seasonal feed revision')}
                            className="w-36 px-2 py-1 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded"
                          />
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={async () => {
                              await onUpdatePricing({
                                product: p,
                                newOneTimePrice: d.oneTime,
                                newSubscriptionPrice: d.sub,
                                subscriptionEnabled: d.enabled,
                                effectiveDate: d.date,
                                reason: d.reason
                              });
                              flash(t.priceSaved);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#1D352B] dark:bg-[#23543D] dark:hover:bg-[#2B664A] text-white rounded text-xs cursor-pointer"
                          >
                            <Save className="w-3 h-3" /> {tr(lang, 'जतन करा', 'सहेजें', 'Save')}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E2DED5] dark:border-[#24382E] text-sm font-semibold text-[#161B18] dark:text-[#F0EDE4]">
                {tr(lang, `किंमत बदलाचा इतिहास (${pricingHistory.length})`, `कीमत बदलाव इतिहास (${pricingHistory.length})`, `Price Change History (${pricingHistory.length})`)}
              </div>
              {pricingHistory.length === 0 ? (
                <p className="p-5 text-xs text-[#6A746E] dark:text-[#8A9991]">{tr(lang, 'अद्याप कोणताही किंमत बदल नोंदवलेला नाही.', 'अभी तक कोई कीमत बदलाव दर्ज नहीं हुआ।', 'No price revisions recorded yet.')}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F8F8F6] dark:bg-[#1B2D24] text-[#4A544E] dark:text-[#B2BDB7] border-b border-[#E2DED5] dark:border-[#24382E]">
                      <tr>
                        <th className="py-2.5 px-4">{tr(lang, 'उत्पादन', 'उत्पाद', 'Product')}</th>
                        <th className="py-2.5 px-4">{t.oneTime}</th>
                        <th className="py-2.5 px-4">{t.subscription}</th>
                        <th className="py-2.5 px-4">{tr(lang, 'लागू तारीख', 'प्रभावी', 'Effective')}</th>
                        <th className="py-2.5 px-4">{tr(lang, 'कारण', 'कारण', 'Reason')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE6] dark:divide-[#1E2F26]">
                      {pricingHistory.map((h) => (
                        <tr key={h.id}>
                          <td className="py-2.5 px-4 font-medium text-[#161B18] dark:text-[#F0EDE4]">{h.productName}</td>
                          <td className="py-2.5 px-4 font-mono text-[#161B18] dark:text-[#F0EDE4]">₹{h.oldOneTimePrice} → ₹{h.newOneTimePrice}</td>
                          <td className="py-2.5 px-4 font-mono text-[#161B18] dark:text-[#F0EDE4]">₹{h.oldSubscriptionPrice} → ₹{h.newSubscriptionPrice}</td>
                          <td className="py-2.5 px-4 font-mono text-[#4A544E] dark:text-[#B2BDB7]">{h.effectiveDate}</td>
                          <td className="py-2.5 px-4 text-[#4A544E] dark:text-[#B2BDB7]">{h.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: Packaging & Bottle Pool */}
        {tab === 'packaging' && (
          <div className="space-y-6">
            <h1 className="font-display text-2xl font-semibold text-[#161B18] dark:text-[#F0EDE4]">{tr(lang, 'पॅकिंग व काचेच्या बाटल्यांचा साठा', 'पैकिंग व बोतल स्टॉक', 'Packaging & Reusable Bottle Inventory')}</h1>

            {bottleInventory && (
              <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-[#161B18] dark:text-[#F0EDE4]">{tr(lang, `काचेची बाटली साठा स्थिती (${bottleInventory.sku})`, `कांच बोतल स्थिति (${bottleInventory.sku})`, `Glass Bottle Lifecycle Pool (${bottleInventory.sku})`)}</h2>
                    <p className="text-xs text-[#6A746E] dark:text-[#8A9991]">{tr(lang, 'पुन्हा वापरण्यापूर्वी प्रत्येक बाटलीच्या स्थितीची अचूक नोंद.', 'पुनः उपयोग से पहले प्रत्येक बोतल की स्थिति।', 'Tracked across every bottle state prior to reuse.')}</p>
                  </div>
                  {bottleInventory.sanitizationPending > 0 && (
                    <button
                      onClick={async () => {
                        await onMarkSanitized(bottleInventory.sanitizationPending);
                        flash(tr(lang, `${bottleInventory.sanitizationPending} निर्जंतुक केलेल्या बाटल्या वापरासाठी तयार केल्या.`, `${bottleInventory.sanitizationPending} बोतलें उपयोग हेतु तैयार की गईं।`, `Moved ${bottleInventory.sanitizationPending} sanitized bottles to READY_FOR_REUSE.`));
                      }}
                      className="px-4 py-2 bg-[#1D352B] dark:bg-[#23543D] text-white text-xs font-medium rounded-lg cursor-pointer"
                    >
                      {tr(lang, `${bottleInventory.sanitizationPending} बाटल्या निर्जंतुक → वापरासाठी तयार करा`, `${bottleInventory.sanitizationPending} बोतलें सैनिटाइज़ → तैयार करें`, `Mark ${bottleInventory.sanitizationPending} Sanitized → Ready for Reuse`)}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2.5 sm:gap-3 text-center">
                  {[
                    [tr(lang, 'उपलब्ध', 'उपलब्ध', 'Available'), bottleInventory.available],
                    [tr(lang, 'वितरित', 'जारी', 'Issued'), bottleInventory.issued],
                    [tr(lang, 'परत', 'वापस', 'Returned'), bottleInventory.returned],
                    [tr(lang, 'तपासणी', 'जांच', 'Inspection'), bottleInventory.inspectionPending],
                    [tr(lang, 'स्वीकृत', 'स्वीकृत', 'Accepted'), bottleInventory.accepted],
                    [tr(lang, 'फुटल्या', 'क्षतिग्रस्त', 'Damaged'), bottleInventory.damaged],
                    [tr(lang, 'गहाळ', 'गुम', 'Lost'), bottleInventory.lost],
                    [tr(lang, 'स्वच्छता', 'सफाई', 'Sanitizing'), bottleInventory.sanitizationPending],
                    [tr(lang, 'वापरास तयार', 'तैयार', 'Ready Reuse'), bottleInventory.readyForReuse]
                  ].map(([label, val]) => (
                    <div key={String(label)} className="p-3 bg-[#F8F8F6] dark:bg-[#0F1A14] rounded-lg border border-[#EFECE6] dark:border-[#24382E]">
                      <div className="font-mono text-lg font-semibold tabular-nums text-[#161B18] dark:text-[#F0EDE4]">{val}</div>
                      <div className="text-[11px] text-[#6A746E] dark:text-[#8A9991] mt-0.5">{label}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="overflow-x-auto bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8F8F6] dark:bg-[#1B2D24] text-[#4A544E] dark:text-[#B2BDB7] border-b border-[#E2DED5] dark:border-[#24382E]">
                  <tr>
                    <th className="py-3 px-4">SKU</th>
                    <th className="py-3 px-4">{tr(lang, 'पॅकिंग', 'पैकिंग', 'Packaging')}</th>
                    <th className="py-3 px-4 text-right">{tr(lang, 'उपलब्ध', 'उपलब्ध', 'Available')}</th>
                    <th className="py-3 px-4 text-right">{tr(lang, 'राखीव', 'आरक्षित', 'Reserved')}</th>
                    <th className="py-3 px-4 text-right">{tr(lang, 'खराब', 'क्षतिग्रस्त', 'Damaged')}</th>
                    <th className="py-3 px-4 text-right">{tr(lang, 'पुनर्मागणी पातळी', 'पुनर्ऑर्डर स्तर', 'Reorder Level')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6] dark:divide-[#1E2F26]">
                  {packagingInventory.map((inv) => (
                    <tr key={inv.id}>
                      <td className="py-3 px-4 font-mono text-[#161B18] dark:text-[#F0EDE4]">{inv.sku}</td>
                      <td className="py-3 px-4 font-medium text-[#161B18] dark:text-[#F0EDE4]">{formatPackaging(inv.packagingId, lang)}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#161B18] dark:text-[#F0EDE4]">{inv.availableQty}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#4A544E] dark:text-[#B2BDB7]">{inv.reservedQty}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#991B1B] dark:text-[#FCA5A5]">{inv.damagedQty}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#4A544E] dark:text-[#B2BDB7]">{inv.reorderLevel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: Bottle Returns & Customer Ledger */}
        {tab === 'bottles' && (
          <div className="space-y-6">
            <h1 className="font-display text-2xl font-semibold text-[#161B18] dark:text-[#F0EDE4]">{tr(lang, 'बाटली परतावा तपासणी आणि लेजर', 'बोतल वापसी जांच व लेजर', 'Bottle Return Verification & Ledger')}</h1>
            <p className="text-xs text-[#6A746E] dark:text-[#8A9991]">
              {tr(lang, 'अनामत रक्कम सुरक्षित व्यवहाराद्वारे जमा होते जेणेकरून दुहेरी परतावा कायमस्वरूपी टाळला जातो.', 'जमा क्रेडिट सुरक्षित ट्रांज़ैक्शन से होता है जिससे डुप्लिकेट रिफंड रोका जाता है।', 'Deposit credits are issued inside an atomic transaction that blocks duplicate refunds permanently.')}
            </p>

            <div className="space-y-3">
              {bottleReturns.length === 0 ? (
                <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl p-6 text-xs text-[#6A746E] dark:text-[#8A9991]">
                  {tr(lang, 'अद्याप कोणतीही बाटली परत करण्याची विनंती नाही.', 'अभी कोई बोतल वापसी अनुरोध नहीं है।', 'No bottle return requests yet.')}
                </div>
              ) : (
                bottleReturns.map((ret) => {
                  const d = inspectionDrafts[ret.id] || {
                    accepted: Math.max(0, (ret.collectedQty || ret.requestedQty) - (ret.damagedQty || 0)),
                    damaged: ret.damagedQty || 0,
                    remarks: tr(lang, 'चांगल्या स्थितीत काचेची बाटली तपासली', 'सही स्थिति में कांच की बोतल', 'Verified intact glass')
                  };
                  return (
                    <div key={ret.id} className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
                      <div className="space-y-1">
                        <div className="font-semibold text-sm text-[#161B18] dark:text-[#F0EDE4]">
                          {ret.customerName} · <span className="font-mono text-xs text-[#6A746E] dark:text-[#8A9991]">{ret.receiptNumber || ret.id}</span>
                        </div>
                        <p className="text-[#4A544E] dark:text-[#B2BDB7]">
                          {tr(lang, 'मागणी', 'अनुरोध', 'Requested')}: {ret.requestedQty} · {tr(lang, 'गोळा', 'संग्रहित', 'Collected')}: {ret.collectedQty} · {tr(lang, 'स्थिती', 'स्थिति', 'Status')}: <strong>{formatStatus(ret.status, lang)}</strong>
                        </p>
                        {ret.refundProcessed && (
                          <p className="text-[#166534] dark:text-[#8FD8B0] font-medium">
                            {tr(
                              lang,
                              `${formatINR(ret.refundAmount)} जमा झाले (स्वीकृत: ${ret.acceptedQty}, फुटलेल्या: ${ret.damagedQty}) — दुहेरी परतावा बंद.`,
                              `${formatINR(ret.refundAmount)} क्रेडिट किए गए (स्वीकृत: ${ret.acceptedQty}, खराब: ${ret.damagedQty}) — डुप्लिकेट रिफंड लॉक।`,
                              `Credited ${formatINR(ret.refundAmount)} (Accepted: ${ret.acceptedQty}, Damaged: ${ret.damagedQty}) — Duplicate refund locked.`
                            )}
                          </p>
                        )}
                      </div>

                      {!ret.refundProcessed && (
                        <div className="flex flex-wrap items-end gap-2">
                          <label>
                            <span className="text-[#6A746E] dark:text-[#8A9991] block mb-1">{tr(lang, 'स्वीकृत', 'स्वीकृत', 'Accept')}</span>
                            <input
                              type="number"
                              min={0}
                              value={d.accepted}
                              onChange={(e) => setInspectionDrafts((p) => ({ ...p, [ret.id]: { ...d, accepted: Number(e.target.value) } }))}
                              className="w-16 px-2 py-1.5 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded font-mono"
                            />
                          </label>
                          <label>
                            <span className="text-[#6A746E] dark:text-[#8A9991] block mb-1">{tr(lang, 'फुटल्या', 'खराब', 'Damaged')}</span>
                            <input
                              type="number"
                              min={0}
                              value={d.damaged}
                              onChange={(e) => setInspectionDrafts((p) => ({ ...p, [ret.id]: { ...d, damaged: Number(e.target.value) } }))}
                              className="w-16 px-2 py-1.5 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded font-mono"
                            />
                          </label>
                          <button
                            onClick={async () => {
                              const credit = await onApproveReturn({
                                returnId: ret.id,
                                acceptedQty: d.accepted,
                                damagedQty: d.damaged,
                                damageChargePerBottle: settings.defaultBottleDamageCharge,
                                depositPerBottle: settings.defaultBottleDeposit,
                                remarks: d.remarks
                              });
                              flash(tr(lang, `परतावा मंजूर केला व ${formatINR(credit)} ग्राहक वॉलेटमध्ये जमा झाले.`, `वापसी स्वीकृत व ${formatINR(credit)} वॉलेट में क्रेडिट हुए।`, `Approved return & credited ${formatINR(credit)} to customer wallet.`));
                            }}
                            className="px-4 py-2 bg-[#1D352B] dark:bg-[#23543D] text-white rounded-lg font-medium cursor-pointer"
                          >
                            {t.approveRefund}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E2DED5] dark:border-[#24382E] text-sm font-semibold text-[#161B18] dark:text-[#F0EDE4]">
                {tr(lang, `ग्राहक बाटली लेजर (${bottleLedgers.length})`, `ग्राहक बोतल लेजर (${bottleLedgers.length})`, `Customer Bottle Ledger (${bottleLedgers.length})`)}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8F8F6] dark:bg-[#1B2D24] text-[#4A544E] dark:text-[#B2BDB7] border-b border-[#E2DED5] dark:border-[#24382E]">
                    <tr>
                      <th className="py-2.5 px-4">{tr(lang, 'ग्राहक', 'ग्राहक', 'Customer')}</th>
                      <th className="py-2.5 px-4 text-right">{tr(lang, 'वितरित', 'जारी', 'Issued')}</th>
                      <th className="py-2.5 px-4 text-right">{tr(lang, 'परत', 'वापस', 'Returned')}</th>
                      <th className="py-2.5 px-4 text-right">{tr(lang, 'फुटल्या', 'खराब', 'Damaged')}</th>
                      <th className="py-2.5 px-4 text-right">{tr(lang, 'बाकी', 'बाकी', 'Outstanding')}</th>
                      <th className="py-2.5 px-4 text-right">{tr(lang, 'अनामत शिल्लक', 'जमा शेष', 'Deposit Balance')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6] dark:divide-[#1E2F26]">
                    {bottleLedgers.map((l) => (
                      <tr key={l.id}>
                        <td className="py-2.5 px-4 font-medium text-[#161B18] dark:text-[#F0EDE4]">{l.customerName}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#161B18] dark:text-[#F0EDE4]">{l.qtyIssued}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#161B18] dark:text-[#F0EDE4]">{l.qtyReturned}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#161B18] dark:text-[#F0EDE4]">{l.qtyDamaged}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#161B18] dark:text-[#F0EDE4]">{l.qtyOutstanding}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#92400E] dark:text-[#E8C56C]">{formatINR(l.currentDepositBalance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: Payments, Refunds & COD Reconciliation */}
        {tab === 'payments' && (
          <div className="space-y-6">
            <h1 className="font-display text-2xl font-semibold text-[#161B18] dark:text-[#F0EDE4]">{tr(lang, 'पेमेंट्स, परतावा आणि COD ताळमेळ', 'भुगतान, रिफंड व COD मिलान', 'Payments, Refunds & COD Reconciliation')}</h1>

            <div className="overflow-x-auto bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl">
              <div className="px-5 py-3.5 border-b border-[#E2DED5] dark:border-[#24382E] flex justify-between items-center">
                <span className="text-sm font-semibold text-[#161B18] dark:text-[#F0EDE4]">{tr(lang, 'COD वसुली आणि दैनंदिन ताळमेळ', 'COD संग्रह और दैनिक मिलान', 'COD Collections & Daily Reconciliation')}</span>
                <button
                  onClick={() =>
                    downloadSafeCsv(
                      'govardhan-cod-reconciliation',
                      ['Order', 'Customer', 'Due', 'Collected', 'Status', 'Receipt'],
                      codCollections.map((c) => [c.orderNumber, c.customerName, c.amountDue, c.amountCollected, c.status, c.receiptNumber || ''])
                    )
                  }
                  className="text-xs text-[#1D352B] dark:text-[#8FD8B0] font-medium hover:underline cursor-pointer"
                >
                  {t.exportCsv}
                </button>
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8F8F6] dark:bg-[#1B2D24] text-[#4A544E] dark:text-[#B2BDB7] border-b border-[#E2DED5] dark:border-[#24382E]">
                  <tr>
                    <th className="py-2.5 px-4">{tr(lang, 'ऑर्डर क्र.', 'ऑर्डर क्र.', 'Order')}</th>
                    <th className="py-2.5 px-4">{tr(lang, 'ग्राहक', 'ग्राहक', 'Customer')}</th>
                    <th className="py-2.5 px-4 text-right">{tr(lang, 'येणे बाकी', 'देय', 'Due')}</th>
                    <th className="py-2.5 px-4 text-right">{tr(lang, 'जमा', 'संग्रहित', 'Collected')}</th>
                    <th className="py-2.5 px-4">{tr(lang, 'स्थिती', 'स्थिति', 'Status')}</th>
                    <th className="py-2.5 px-4 text-right">{tr(lang, 'कृती', 'कार्रवाई', 'Action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6] dark:divide-[#1E2F26]">
                  {codCollections.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 px-4 font-mono text-[#161B18] dark:text-[#F0EDE4]">{c.orderNumber}</td>
                      <td className="py-2.5 px-4 text-[#161B18] dark:text-[#F0EDE4]">{c.customerName}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#161B18] dark:text-[#F0EDE4]">{formatINR(c.amountDue)}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#161B18] dark:text-[#F0EDE4]">{formatINR(c.amountCollected)}</td>
                      <td className="py-2.5 px-4 font-medium text-[#161B18] dark:text-[#F0EDE4]">{formatStatus(c.status, lang)}</td>
                      <td className="py-2.5 px-4 text-right">
                        {c.status === 'COD_COLLECTED' && (
                          <button
                            onClick={async () => {
                              await onReconcileCod(c.id);
                              flash(tr(lang, `${c.orderNumber} चा ताळमेळ पूर्ण केला.`, `${c.orderNumber} का मिलान पूर्ण हुआ।`, `Reconciled ${c.orderNumber}.`));
                            }}
                            className="px-3 py-1 bg-[#1D352B] dark:bg-[#23543D] text-white rounded text-xs cursor-pointer"
                          >
                            {tr(lang, 'ताळमेळ पूर्ण करा', 'मिलान पूर्ण करें', 'Mark Reconciled')}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E2DED5] dark:border-[#24382E] text-sm font-semibold text-[#161B18] dark:text-[#F0EDE4]">
                {tr(lang, `मंजूर परतावा आणि अनामत क्रेडिट्स (${refunds.length})`, `स्वीकृत रिफंड व जमा क्रेडिट (${refunds.length})`, `Authorized Refunds & Deposit Credits (${refunds.length})`)}
              </div>
              {refunds.length === 0 ? (
                <p className="p-5 text-xs text-[#6A746E] dark:text-[#8A9991]">{tr(lang, 'अद्याप कोणताही परतावा प्रक्रिया केलेला नाही.', 'अभी तक कोई रिफंड नहीं किया गया।', 'No refunds processed yet.')}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F8F8F6] dark:bg-[#1B2D24] text-[#4A544E] dark:text-[#B2BDB7] border-b border-[#E2DED5] dark:border-[#24382E]">
                      <tr>
                        <th className="py-2.5 px-4">ID</th>
                        <th className="py-2.5 px-4">{tr(lang, 'कारण', 'कारण', 'Reason')}</th>
                        <th className="py-2.5 px-4">{tr(lang, 'पद्धत', 'विधि', 'Method')}</th>
                        <th className="py-2.5 px-4 text-right">{tr(lang, 'रक्कम', 'राशि', 'Amount')}</th>
                        <th className="py-2.5 px-4">{tr(lang, 'स्थिती', 'स्थिति', 'Status')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE6] dark:divide-[#1E2F26]">
                      {refunds.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2.5 px-4 font-mono text-[#161B18] dark:text-[#F0EDE4]">{r.id.slice(0, 12)}</td>
                          <td className="py-2.5 px-4 text-[#161B18] dark:text-[#F0EDE4]">{r.reason}</td>
                          <td className="py-2.5 px-4 text-[#4A544E] dark:text-[#B2BDB7]">{r.method}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#161B18] dark:text-[#F0EDE4]">{formatINR(r.amount)}</td>
                          <td className="py-2.5 px-4 text-[#166534] dark:text-[#8FD8B0] font-medium">{formatStatus(r.status, lang)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* NEW TAB: Regular & Random Customers + CSV Upload */}
        {tab === 'customers' && (
          <AdminCustomersPanel
            lang={lang}
            customers={customers}
            orders={orders}
            products={products}
            settings={settings}
            onSaveCustomer={onSaveCustomer}
            onBulkImportCustomers={onBulkImportCustomers}
            onDeleteCustomer={onDeleteCustomer}
            onFlash={flash}
          />
        )}

        {/* NEW TAB: Products & Categories CRUD */}
        {tab === 'catalog' && (
          <AdminCatalogPanel
            lang={lang}
            products={products}
            categories={categories}
            onSaveProduct={onSaveProduct}
            onDeleteProduct={onDeleteProduct}
            onSaveCategory={onSaveCategory}
            onDeleteCategory={onDeleteCategory}
            onFlash={flash}
          />
        )}

        {/* NEW TAB: Subscription Daily Scheduler & Staff Roles */}
        {tab === 'scheduler' && (
          <AdminSchedulerAndStaffPanel
            lang={lang}
            dailyTasks={dailyTasks}
            staffRoles={staffRoles}
            onGenerateTasks={onGenerateTasks}
            onSaveStaff={onSaveStaff}
            onFlash={flash}
          />
        )}

        {/* NEW TAB: Maharashtra PIN Codes & Coupons */}
        {tab === 'serviceability' && (
          <AdminServiceabilityPanel
            lang={lang}
            pincodes={pincodes}
            coupons={coupons}
            onSavePincode={onSavePincode}
            onDeletePincode={onDeletePincode}
            onSaveCoupon={onSaveCoupon}
            onDeleteCoupon={onDeleteCoupon}
            onFlash={flash}
          />
        )}

        {/* TAB 6: Brand, Banners & Business Policies */}
        {tab === 'settings' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const cleanTestimonials = editingSettings.testimonials
                ? editingSettings.testimonials
                    .map((item, idx) => ({
                      id: item.id || `t-${Date.now()}-${idx}`,
                      name: (item.name || '').trim().slice(0, 120),
                      meta: (item.meta || '').trim().slice(0, 160),
                      quote: (item.quote || '').trim().slice(0, 600)
                    }))
                    .filter((item) => item.name || item.quote)
                : undefined;
              await onSaveSettings({
                ...editingSettings,
                contactPhone: (editingSettings.contactPhone || '').trim().slice(0, 40),
                contactEmail: (editingSettings.contactEmail || '').trim().slice(0, 160),
                contactAddress: (editingSettings.contactAddress || '').trim().slice(0, 300),
                taglineMr: (editingSettings.taglineMr || '').trim().slice(0, 160),
                taglineHi: (editingSettings.taglineHi || '').trim().slice(0, 160),
                taglineEn: (editingSettings.taglineEn || '').trim().slice(0, 160),
                ...(cleanTestimonials ? { testimonials: cleanTestimonials } : {})
              });
              flash(tr(lang, 'गोशाळेची माहिती, संपर्क, अनुभव व धोरणे यशस्वीरित्या जतन केली.', 'गोशाला जानकारी, संपर्क, अनुभव व नीतियां सहेजी गईं।', 'Goshala details, contact info, testimonials & policies saved.'));
            }}
            className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl p-5 sm:p-6 space-y-5 max-w-2xl"
          >
            <h1 className="font-display text-2xl font-semibold text-[#161B18] dark:text-[#F0EDE4]">{tr(lang, 'ब्रँड ओळख, बॅनर्स आणि धोरणे', 'ब्रांड पहचान, बैनर और नीतियां', 'Brand Identity, Banners & Policies')}</h1>

            {/* Goshala Contact Details */}
            <div className="space-y-3 text-xs pb-4 border-b border-[#EFECE6] dark:border-[#24382E]">
              <h2 className="text-sm font-semibold text-[#163828] dark:text-[#8FD8B0]">
                {tr(lang, 'गोशाळेची संपर्क माहिती (फुटर व पावतीवर दिसते)', 'गोशाला संपर्क जानकारी (फुटर व रसीद पर दिखती है)', 'Goshala Contact Info (Footer & Invoices)')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[#4A544E] dark:text-[#B2BDB7] block mb-1">{tr(lang, 'गोशाळेचा फोन / WhatsApp नंबर', 'गोशाला फोन / WhatsApp नंबर', 'Goshala Phone / WhatsApp Number')}</span>
                  <input
                    type="text"
                    value={editingSettings.contactPhone || ''}
                    onChange={(e) => setEditingSettings({ ...editingSettings, contactPhone: e.target.value })}
                    placeholder="+91 98200 00000"
                    className="w-full px-3 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono"
                  />
                </label>
                <label className="block">
                  <span className="text-[#4A544E] dark:text-[#B2BDB7] block mb-1">{tr(lang, 'गोशाळेचा ईमेल पत्ता', 'गोशाला ईमेल पता', 'Goshala Email Address')}</span>
                  <input
                    type="email"
                    value={editingSettings.contactEmail || ''}
                    onChange={(e) => setEditingSettings({ ...editingSettings, contactEmail: e.target.value })}
                    placeholder="care@govardhangoshala.in"
                    className="w-full px-3 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono"
                  />
                </label>
              </div>
              <label className="block">
                <span className="text-[#4A544E] dark:text-[#B2BDB7] block mb-1">{tr(lang, 'गोशाळेचा पूर्ण पत्ता', 'गोशाला का पूरा पता', 'Goshala Full Address')}</span>
                <VoiceField
                  lang={lang}
                  value={editingSettings.contactAddress || ''}
                  onChangeText={(val) => setEditingSettings({ ...editingSettings, contactAddress: val })}
                  align="top"
                >
                  <textarea
                    rows={2}
                    value={editingSettings.contactAddress || ''}
                    onChange={(e) => setEditingSettings({ ...editingSettings, contactAddress: e.target.value })}
                    placeholder={tr(lang, 'गोशाळेचा पत्ता येथे लिहा...', 'गोशाला का पता यहाँ लिखें...', 'Enter Goshala address...')}
                    className="w-full px-3 pr-9 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg"
                  />
                </VoiceField>
              </label>
            </div>

            <div className="space-y-3 text-xs pb-4 border-b border-[#EFECE6] dark:border-[#24382E]">
              <label className="block">
                <span className="text-[#4A544E] dark:text-[#B2BDB7] block mb-1">{tr(lang, 'ब्रँड लोगो URL (बदलण्यायोग्य)', 'ब्रांड लोगो URL (बदलने योग्य)', 'Brand Logo URL (replaceable)')}</span>
                <input
                  type="text"
                  value={editingSettings.brandLogoUrl || ''}
                  onChange={(e) => setEditingSettings({ ...editingSettings, brandLogoUrl: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono"
                />
              </label>
              <label className="block">
                <span className="text-[#4A544E] dark:text-[#B2BDB7] block mb-1">{tr(lang, 'मुख्य बॅनर URL (बदलण्यायोग्य)', 'मुख्य बैनर URL (बदलने योग्य)', 'Hero Banner URL (replaceable)')}</span>
                <input
                  type="text"
                  value={editingSettings.heroBannerUrl || ''}
                  onChange={(e) => setEditingSettings({ ...editingSettings, heroBannerUrl: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono"
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block">
                  <span className="text-[#4A544E] dark:text-[#B2BDB7] block mb-1">{tr(lang, 'घोषवाक्य (मराठी)', 'टैगलाइन (मराठी)', 'Tagline (Marathi)')}</span>
                  <VoiceField
                    lang={lang}
                    value={editingSettings.taglineMr || ''}
                    onChangeText={(val) => setEditingSettings({ ...editingSettings, taglineMr: val })}
                    mode="replace"
                  >
                    <input
                      type="text"
                      value={editingSettings.taglineMr || ''}
                      onChange={(e) => setEditingSettings({ ...editingSettings, taglineMr: e.target.value })}
                      className="w-full px-3 pr-9 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg"
                    />
                  </VoiceField>
                </label>
                <label className="block">
                  <span className="text-[#4A544E] dark:text-[#B2BDB7] block mb-1">{tr(lang, 'घोषवाक्य (हिंदी)', 'टैगलाइन (हिंदी)', 'Tagline (Hindi)')}</span>
                  <VoiceField
                    lang={lang}
                    value={editingSettings.taglineHi || ''}
                    onChangeText={(val) => setEditingSettings({ ...editingSettings, taglineHi: val })}
                    mode="replace"
                  >
                    <input
                      type="text"
                      value={editingSettings.taglineHi || ''}
                      onChange={(e) => setEditingSettings({ ...editingSettings, taglineHi: e.target.value })}
                      className="w-full px-3 pr-9 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg"
                    />
                  </VoiceField>
                </label>
                <label className="block">
                  <span className="text-[#4A544E] dark:text-[#B2BDB7] block mb-1">{tr(lang, 'घोषवाक्य (English)', 'टैगलाइन (English)', 'Tagline (English)')}</span>
                  <VoiceField
                    lang={lang}
                    value={editingSettings.taglineEn || ''}
                    onChangeText={(val) => setEditingSettings({ ...editingSettings, taglineEn: val })}
                    mode="replace"
                  >
                    <input
                      type="text"
                      value={editingSettings.taglineEn || ''}
                      onChange={(e) => setEditingSettings({ ...editingSettings, taglineEn: e.target.value })}
                      className="w-full px-3 pr-9 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg"
                    />
                  </VoiceField>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label>
                  <span className="text-[#4A544E] dark:text-[#B2BDB7] block mb-1">{tr(lang, 'दैनंदिन ऑर्डर अंतिम वेळ', 'दैनिक ऑर्डर अंतिम समय', 'Daily Delivery Cutoff Time')}</span>
                  <input
                    type="time"
                    value={editingSettings.deliveryCutoffTime || '21:00'}
                    onChange={(e) => setEditingSettings({ ...editingSettings, deliveryCutoffTime: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono"
                  />
                </label>
                <label>
                  <span className="text-[#4A544E] dark:text-[#B2BDB7] block mb-1">{tr(lang, 'सुट्टीच्या तारखा (YYYY-MM-DD, स्वल्पविरामाने)', 'अवकाश तिथियां (YYYY-MM-DD)', 'Holiday Dates (YYYY-MM-DD, comma-separated)')}</span>
                  <input
                    type="text"
                    value={(editingSettings.holidays || []).join(', ')}
                    onChange={(e) =>
                      setEditingSettings({
                        ...editingSettings,
                        holidays: e.target.value.split(',').map((s) => s.trim()).filter(Boolean)
                      })
                    }
                    placeholder="2027-01-26, 2027-05-01"
                    className="w-full px-3 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono"
                  />
                </label>
              </div>
            </div>

            <label className="flex items-center justify-between text-sm text-[#161B18] dark:text-[#F0EDE4]">
              <span>{tr(lang, 'कॅश ऑन डिलिव्हरी (COD) सुरू ठेवा', 'कैश ऑन डिलीवरी (COD) सक्षम करें', 'Enable Cash on Delivery (COD)')}</span>
              <input
                type="checkbox"
                checked={editingSettings.codEnabled}
                onChange={(e) => setEditingSettings({ ...editingSettings, codEnabled: e.target.checked })}
                className="accent-[#1D352B] w-4 h-4"
              />
            </label>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <label>
                <span className="text-[#4A544E] dark:text-[#B2BDB7] block mb-1">{tr(lang, 'किमान COD ऑर्डर (₹)', 'न्यूनतम COD ऑर्डर (₹)', 'Min COD Order (₹)')}</span>
                <input
                  type="number"
                  value={editingSettings.codMinOrder}
                  onChange={(e) => setEditingSettings({ ...editingSettings, codMinOrder: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono"
                />
              </label>
              <label>
                <span className="text-[#4A544E] dark:text-[#B2BDB7] block mb-1">{tr(lang, 'कमाल COD ऑर्डर (₹)', 'अधिकतम COD ऑर्डर (₹)', 'Max COD Order (₹)')}</span>
                <input
                  type="number"
                  value={editingSettings.codMaxOrder}
                  onChange={(e) => setEditingSettings({ ...editingSettings, codMaxOrder: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono"
                />
              </label>
              <label>
                <span className="text-[#4A544E] dark:text-[#B2BDB7] block mb-1">{tr(lang, 'काचेची बाटली अनामत (₹)', 'कांच बोतल जमा (₹)', 'Glass Bottle Deposit (₹)')}</span>
                <input
                  type="number"
                  value={editingSettings.defaultBottleDeposit}
                  onChange={(e) => setEditingSettings({ ...editingSettings, defaultBottleDeposit: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono"
                />
              </label>
              <label>
                <span className="text-[#4A544E] dark:text-[#B2BDB7] block mb-1">{tr(lang, 'फुटलेल्या बाटलीचे शुल्क (₹)', 'क्षतिग्रस्त बोतल शुल्क (₹)', 'Damaged Bottle Charge (₹)')}</span>
                <input
                  type="number"
                  value={editingSettings.defaultBottleDamageCharge}
                  onChange={(e) => setEditingSettings({ ...editingSettings, defaultBottleDamageCharge: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono"
                />
              </label>
              <label>
                <span className="text-[#4A544E] dark:text-[#B2BDB7] block mb-1">{tr(lang, 'डिलिव्हरी शुल्क (₹)', 'डिलीवरी शुल्क (₹)', 'Delivery Fee (₹)')}</span>
                <input
                  type="number"
                  value={editingSettings.deliveryFee}
                  onChange={(e) => setEditingSettings({ ...editingSettings, deliveryFee: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono"
                />
              </label>
              <label>
                <span className="text-[#4A544E] dark:text-[#B2BDB7] block mb-1">{tr(lang, 'किती रकमेवर मोफत डिलिव्हरी (₹)', 'मुफ्त डिलीवरी न्यूनतम (₹)', 'Free Delivery Above (₹)')}</span>
                <input
                  type="number"
                  value={editingSettings.freeDeliveryAbove}
                  onChange={(e) => setEditingSettings({ ...editingSettings, freeDeliveryAbove: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono"
                />
              </label>
            </div>

            <label className="block text-xs">
              <span className="text-[#4A544E] dark:text-[#B2BDB7] block mb-1">{t.deliveryMode}</span>
              <select
                value={editingSettings.deliveryMode}
                onChange={(e) => setEditingSettings({ ...editingSettings, deliveryMode: e.target.value as 'OWN' | 'THIRD_PARTY' })}
                className="w-full px-3 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] rounded-lg bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4]"
              >
                <option value="OWN">{tr(lang, 'स्वतःची डिलिव्हरी टीम', 'अपनी डिलीवरी टीम', 'Own Delivery Fleet')}</option>
                <option value="THIRD_PARTY">{tr(lang, 'बाहेरील डिलिव्हरी पार्टनर', 'थर्ड-पार्टी डिलीवरी पार्टनर', 'Third-Party Delivery Partner')}</option>
              </select>
            </label>

            <label className="block text-xs">
              <span className="text-[#4A544E] dark:text-[#B2BDB7] block mb-1">{tr(lang, 'परवानगी असलेले महाराष्ट्र COD पिनकोड (स्वल्पविरामाने)', 'अनुमत महाराष्ट्र COD पिनकोड', 'Allowed Maharashtra COD PIN Codes (comma-separated)')}</span>
              <input
                type="text"
                value={(editingSettings.allowedPincodes || []).join(', ')}
                onChange={(e) =>
                  setEditingSettings({
                    ...editingSettings,
                    allowedPincodes: e.target.value.split(',').map((s) => s.trim()).filter(Boolean)
                  })
                }
                className="w-full px-3 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono"
              />
            </label>

            {/* Customer Testimonials Editor */}
            <div className="space-y-3 text-xs pt-4 border-t border-[#EFECE6] dark:border-[#24382E]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#163828] dark:text-[#8FD8B0]">
                    {tr(lang, 'मुख्य पानावरील ग्राहकांचे अनुभव', 'मुख्य पृष्ठ के ग्राहक अनुभव', 'Homepage Customer Testimonials')}
                  </h2>
                  <p className="text-[11px] text-[#6A746E] dark:text-[#8A9991] mt-0.5">
                    {tr(lang, 'तुमच्या खऱ्या ग्राहकांचे अनुभव येथे जोडा, बदला किंवा काढा.', 'अपने असली ग्राहकों के अनुभव यहाँ जोड़ें, बदलें या हटाएँ।', 'Add, edit, or remove real customer reviews shown on the storefront.')}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {(!editingSettings.testimonials || editingSettings.testimonials.length === 0) && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingSettings({
                          ...editingSettings,
                          testimonials: DEFAULT_TESTIMONIALS.map((item) => ({ ...item }))
                        })
                      }
                      className="px-3 py-1.5 rounded-lg border border-[#D8D3C8] dark:border-[#2A3F34] text-[#161B18] dark:text-[#F0EDE4] hover:bg-[#F5F1E6] dark:hover:bg-[#1B2D24] cursor-pointer"
                    >
                      {tr(lang, 'सध्याचे अनुभव आणा', 'मौजूदा अनुभव लोड करें', 'Load Current Reviews')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const nextList: TestimonialItem[] = [
                        ...(editingSettings.testimonials || []),
                        { id: `t-${Date.now()}`, name: '', meta: '', quote: '' }
                      ];
                      setEditingSettings({ ...editingSettings, testimonials: nextList });
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EFECE2] dark:bg-[#1B2D24] text-[#163828] dark:text-[#8FD8B0] font-semibold hover:bg-[#E0D6BC] dark:hover:bg-[#24382E] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{tr(lang, 'अनुभव जोडा', 'अनुभव जोड़ें', 'Add Review')}</span>
                  </button>
                </div>
              </div>

              {(!editingSettings.testimonials || editingSettings.testimonials.length === 0) ? (
                <p className="text-[11px] text-[#6A746E] dark:text-[#8A9991] bg-[#FBF8F0] dark:bg-[#0F1A14] border border-[#E0D6BC] dark:border-[#24382E] rounded-lg px-3 py-2.5">
                  {tr(lang, 'सध्या मूळ (डिफॉल्ट) ३ अनुभव दिसत आहेत. बदलण्यासाठी वरच्या “सध्याचे अनुभव आणा” किंवा “अनुभव जोडा” बटणावर क्लिक करा.', 'अभी डिफ़ॉल्ट 3 अनुभव दिख रहे हैं। बदलने के लिए ऊपर बटन दबाएँ।', 'Currently showing the 3 default reviews. Click Load Current Reviews or Add Review above to customize.')}
                </p>
              ) : (
                <div className="space-y-3">
                  {editingSettings.testimonials.map((item, idx) => (
                    <div
                      key={item.id || idx}
                      className="p-3.5 rounded-xl bg-[#FBF8F0] dark:bg-[#0F1A14] border border-[#E0D6BC] dark:border-[#24382E] space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#163828] dark:text-[#8FD8B0]">
                          {tr(lang, `अनुभव #${idx + 1}`, `अनुभव #${idx + 1}`, `Review #${idx + 1}`)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingSettings({
                              ...editingSettings,
                              testimonials: (editingSettings.testimonials || []).filter((_, i) => i !== idx)
                            })
                          }
                          aria-label={tr(lang, 'अनुभव काढा', 'अनुभव हटाएँ', 'Remove review')}
                          className="p-1 text-[#991B1B] dark:text-[#FCA5A5] hover:bg-[#FEF2F2] dark:hover:bg-[#2F1616] rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => {
                            const updated = [...(editingSettings.testimonials || [])];
                            updated[idx] = { ...item, name: e.target.value };
                            setEditingSettings({ ...editingSettings, testimonials: updated });
                          }}
                          placeholder={tr(lang, 'ग्राहकाचे नाव', 'ग्राहक का नाम', 'Customer name')}
                          className="w-full px-3 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#14211B] text-[#161B18] dark:text-[#F0EDE4] rounded-lg"
                        />
                        <input
                          type="text"
                          value={item.meta}
                          onChange={(e) => {
                            const updated = [...(editingSettings.testimonials || [])];
                            updated[idx] = { ...item, meta: e.target.value };
                            setEditingSettings({ ...editingSettings, testimonials: updated });
                          }}
                          placeholder={tr(lang, 'परिसर / ग्राहक प्रकार (उदा. डोंबिवली पूर्व · नियमित)', 'क्षेत्र / प्रकार', 'Area / Customer type')}
                          className="w-full px-3 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#14211B] text-[#161B18] dark:text-[#F0EDE4] rounded-lg"
                        />
                      </div>
                      <VoiceField
                        lang={lang}
                        value={item.quote}
                        onChangeText={(val) => {
                          const updated = [...(editingSettings.testimonials || [])];
                          updated[idx] = { ...item, quote: val };
                          setEditingSettings({ ...editingSettings, testimonials: updated });
                        }}
                        align="top"
                      >
                        <textarea
                          rows={2}
                          value={item.quote}
                          onChange={(e) => {
                            const updated = [...(editingSettings.testimonials || [])];
                            updated[idx] = { ...item, quote: e.target.value };
                            setEditingSettings({ ...editingSettings, testimonials: updated });
                          }}
                          placeholder={tr(lang, 'ग्राहकाचा अनुभव येथे लिहा...', 'ग्राहक का अनुभव यहाँ लिखें...', 'Write customer review here...')}
                          className="w-full px-3 pr-9 py-2 border border-[#D8D3C8] dark:border-[#2A3F34] bg-white dark:bg-[#14211B] text-[#161B18] dark:text-[#F0EDE4] rounded-lg"
                        />
                      </VoiceField>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button type="submit" className="px-6 py-2.5 bg-[#1D352B] dark:bg-[#23543D] dark:hover:bg-[#2B664A] text-white text-sm font-medium rounded-lg cursor-pointer">
              {tr(lang, 'ब्रँड आणि धोरणे जतन करा', 'ब्रांड और नीतियां सहेजें', 'Save Brand & Policies')}
            </button>
          </form>
        )}

        {/* TAB 7: Audit Logs */}
        {tab === 'audit' && (
          <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E2DED5] dark:border-[#24382E] text-sm font-semibold text-[#161B18] dark:text-[#F0EDE4]">
              {tr(lang, `अपरिवर्तनीय प्रशासकीय ऑडिट नोंदी (${auditLogs.length})`, `अपरिवर्तनीय ऑडिट लॉग (${auditLogs.length})`, `Immutable Administrative Audit Logs (${auditLogs.length})`)}
            </div>
            {auditLogs.length === 0 ? (
              <p className="p-5 text-xs text-[#6A746E] dark:text-[#8A9991]">{tr(lang, 'अद्याप कोणत्याही ऑडिट नोंदी नाहीत.', 'अभी कोई ऑडिट लॉग नहीं है।', 'No audit logs yet.')}</p>
            ) : (
              <div className="divide-y divide-[#EFECE6] dark:divide-[#1E2F26] text-xs">
                {auditLogs.map((log) => (
                  <div key={log.id} className="px-5 py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
                    <div>
                      <span className="font-mono font-semibold text-[#1D352B] dark:text-[#8FD8B0]">{log.action}</span>
                      <span className="text-[#6A746E] dark:text-[#8A9991]"> · {log.actorEmail}</span>
                      <p className="text-[#4A544E] dark:text-[#B2BDB7] mt-0.5">{log.details}</p>
                    </div>
                    <span className="font-mono text-[#6A746E] dark:text-[#8A9991] shrink-0">
                      {new Date(log.createdAt).toLocaleString(lang === 'mr' ? 'mr-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN', { timeZone: 'Asia/Kolkata' })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
