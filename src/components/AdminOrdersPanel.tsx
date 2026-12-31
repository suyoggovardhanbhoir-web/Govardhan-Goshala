import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCheck,
  CheckCircle2,
  Download,
  MessageCircle,
  Phone,
  Search,
  Volume2,
  VolumeX
} from 'lucide-react';
import {
  BusinessSettings,
  CustomerRecord,
  DeliveryStatus,
  LangCode,
  OrderRecord
} from '../lib/types';
import { formatINR, formatPaymentMethod, formatStatus, tr } from '../lib/i18n';
import { buildOrderBillMessage, buildWhatsAppShareUrl, buildWhatsAppUrl } from '../lib/whatsapp';
import { downloadSafeCsv } from '../lib/exportCsv';
import { playNewOrderChime } from '../lib/orderAlerts';
import { VoiceField } from './VoiceInputButton';

interface Props {
  lang: LangCode;
  orders: OrderRecord[];
  customers: CustomerRecord[];
  settings: BusinessSettings;
  unseenOrderIds: Set<string>;
  highlightedOrderId?: string | null;
  alertSoundEnabled: boolean;
  notifPermission: NotificationPermission | 'unsupported';
  onToggleAlertSound: () => void;
  onEnableBrowserNotifications: () => Promise<void>;
  onMarkOrderSeen: (orderId: string) => void;
  onMarkAllSeen: () => void;
  onUpdateDeliveryStatus: (order: OrderRecord, status: DeliveryStatus) => Promise<void>;
  onFlash: (msg: string) => void;
}

export function resolveOrderCustomerPhone(order: OrderRecord, customers: CustomerRecord[]): string {
  const direct = (order.customerPhone || '').trim();
  if (direct.replace(/\D/g, '').length >= 10) return direct;
  if (order.customerId) {
    const byId = customers.find((c) => c.id === order.customerId);
    if (byId?.phone?.trim()) return byId.phone.trim();
  }
  const targetName = (order.customerName || '').trim().toLowerCase();
  if (targetName) {
    const byName = customers.find((c) => c.name.trim().toLowerCase() === targetName && c.phone?.trim());
    if (byName?.phone?.trim()) return byName.phone.trim();
  }
  return direct;
}

function formatOrderDateTime(iso: string, lang: LangCode): string {
  try {
    return new Date(iso).toLocaleString(
      lang === 'mr' ? 'mr-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN',
      {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      }
    );
  } catch {
    return iso;
  }
}

export const AdminOrdersPanel: React.FC<Props> = ({
  lang,
  orders,
  customers,
  settings,
  unseenOrderIds,
  highlightedOrderId,
  alertSoundEnabled,
  notifPermission,
  onToggleAlertSound,
  onEnableBrowserNotifications,
  onMarkOrderSeen,
  onMarkAllSeen,
  onUpdateDeliveryStatus,
  onFlash
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'NEW' | DeliveryStatus>('ALL');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [justConfirmedId, setJustConfirmedId] = useState<string | null>(null);

  const unseenCount = useMemo(
    () => orders.reduce((acc, o) => acc + (unseenOrderIds.has(o.id) ? 1 : 0), 0),
    [orders, unseenOrderIds]
  );

  const statusCounts = useMemo(() => {
    const counts: Record<DeliveryStatus, number> = {
      PLACED: 0,
      CONFIRMED: 0,
      PACKED: 0,
      OUT_FOR_DELIVERY: 0,
      DELIVERED: 0,
      CANCELLED: 0
    };
    for (const o of orders) {
      if (o.deliveryStatus in counts) {
        counts[o.deliveryStatus] += 1;
      }
    }
    return counts;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders
      .filter((ord) => {
        if (statusFilter === 'NEW' && !unseenOrderIds.has(ord.id)) return false;
        if (statusFilter !== 'ALL' && statusFilter !== 'NEW' && ord.deliveryStatus !== statusFilter) {
          return false;
        }
        if (!q) return true;
        const resolvedPhone = resolveOrderCustomerPhone(ord, customers);
        return (
          ord.orderNumber.toLowerCase().includes(q) ||
          ord.customerName.toLowerCase().includes(q) ||
          resolvedPhone.toLowerCase().includes(q) ||
          (ord.address || '').toLowerCase().includes(q) ||
          (ord.itemSummary || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (justConfirmedId) {
          if (a.id === justConfirmedId) return -1;
          if (b.id === justConfirmedId) return 1;
        }
        const aNew = unseenOrderIds.has(a.id) ? 1 : 0;
        const bNew = unseenOrderIds.has(b.id) ? 1 : 0;
        if (aNew !== bNew) return bNew - aNew;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
  }, [orders, customers, unseenOrderIds, search, statusFilter, justConfirmedId]);

  const handleStatusChange = async (order: OrderRecord, nextStatus: DeliveryStatus, moveToConfirmedTab = false) => {
    setUpdatingId(order.id);
    try {
      await onUpdateDeliveryStatus(order, nextStatus);
      onMarkOrderSeen(order.id);
      if (nextStatus === 'CONFIRMED' && moveToConfirmedTab) {
        setStatusFilter('CONFIRMED');
        setJustConfirmedId(order.id);
        window.setTimeout(() => {
          setJustConfirmedId((cur) => (cur === order.id ? null : cur));
        }, 4000);
        onFlash(
          tr(
            lang,
            `ऑर्डर ${order.orderNumber} स्वीकारली आणि "कन्फर्म ऑर्डर" लिस्टमध्ये हलवली!`,
            `ऑर्डर ${order.orderNumber} स्वीकार किया और "कन्फर्म ऑर्डर" सूची में भेज दिया गया!`,
            `Order ${order.orderNumber} accepted and moved to Confirmed Orders!`
          )
        );
      } else {
        onFlash(
          tr(
            lang,
            `ऑर्डर ${order.orderNumber} स्थिती "${formatStatus(nextStatus, lang)}" केली.`,
            `ऑर्डर ${order.orderNumber} स्थिति "${formatStatus(nextStatus, lang)}" अपडेट की गई।`,
            `Order ${order.orderNumber} updated to ${formatStatus(nextStatus, lang)}.`
          )
        );
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const filterOptions: { id: 'ALL' | 'NEW' | DeliveryStatus; label: string }[] = [
    { id: 'ALL', label: tr(lang, `सर्व (${orders.length})`, `सभी (${orders.length})`, `All (${orders.length})`) },
    { id: 'NEW', label: tr(lang, `नवीन (${unseenCount})`, `नए (${unseenCount})`, `New (${unseenCount})`) },
    { id: 'PLACED', label: tr(lang, `आलेली (${statusCounts.PLACED})`, `आई हुई (${statusCounts.PLACED})`, `Placed (${statusCounts.PLACED})`) },
    { id: 'CONFIRMED', label: tr(lang, `कन्फर्म ऑर्डर (${statusCounts.CONFIRMED})`, `कन्फर्म ऑर्डर (${statusCounts.CONFIRMED})`, `Confirmed (${statusCounts.CONFIRMED})`) },
    { id: 'PACKED', label: tr(lang, `पॅक केली (${statusCounts.PACKED})`, `पैक (${statusCounts.PACKED})`, `Packed (${statusCounts.PACKED})`) },
    { id: 'OUT_FOR_DELIVERY', label: tr(lang, `रवाना (${statusCounts.OUT_FOR_DELIVERY})`, `रवाना (${statusCounts.OUT_FOR_DELIVERY})`, `Out (${statusCounts.OUT_FOR_DELIVERY})`) },
    { id: 'DELIVERED', label: tr(lang, `वितरित (${statusCounts.DELIVERED})`, `डिलीवर (${statusCounts.DELIVERED})`, `Delivered (${statusCounts.DELIVERED})`) }
  ];

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display text-2xl font-semibold text-[#161B18] dark:text-[#F0EDE4]">
              {tr(lang, 'ऑर्डर्स व्यवस्थापन (लाईव्ह)', 'ऑर्डर प्रबंधन (लाइव)', 'Orders Management (Live)')}
            </h1>
            {unseenCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#C99A2E] text-[#10291D] text-xs font-bold shadow-xs animate-pulse">
                <span className="w-2 h-2 rounded-full bg-[#7F1D1D]" />
                {tr(lang, `${unseenCount} नवीन ऑर्डर`, `${unseenCount} नए ऑर्डर`, `${unseenCount} New`)}
              </span>
            )}
          </div>
          <p className="text-xs text-[#6A746E] dark:text-[#8A9991] mt-1">
            {tr(
              lang,
              'नवीन ऑर्डर आल्यावर लगेच आवाज, नोटिफिकेशन आणि हायलाईट दिसेल. प्रत्येक ऑर्डरमध्ये ग्राहकाचे नाव व मोबाईल नंबर दिसतो.',
              'नया ऑर्डर आते ही आवाज़, नोटिफिकेशन और हाइलाइट दिखेगा। हर ऑर्डर में ग्राहक का नाम व मोबाइल नंबर दिखेगा।',
              'Live sound, notifications, and highlighting activate on new orders, with customer name and mobile number on every order.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onToggleAlertSound();
              if (!alertSoundEnabled) {
                playNewOrderChime();
                onFlash(tr(lang, 'ऑर्डर अलर्ट आवाज सुरू केला!', 'ऑर्डर अलर्ट आवाज़ चालू की गई!', 'Order alert chime enabled!'));
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
              alertSoundEnabled
                ? 'bg-[#ECFDF5] dark:bg-[#112A1F] border-[#A7F3D0] dark:border-[#1E563B] text-[#166534] dark:text-[#8FD8B0]'
                : 'bg-white dark:bg-[#14211B] border-[#D8D3C8] dark:border-[#2A3F34] text-[#6A746E] dark:text-[#8A9991]'
            }`}
          >
            {alertSoundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>{alertSoundEnabled ? tr(lang, 'आवाज सुरू', 'आवाज़ चालू', 'Sound On') : tr(lang, 'आवाज बंद', 'आवाज़ बंद', 'Sound Off')}</span>
          </button>

          {notifPermission !== 'unsupported' && notifPermission !== 'granted' && (
            <button
              type="button"
              onClick={onEnableBrowserNotifications}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#92400E] text-white hover:bg-[#78350F] cursor-pointer transition-colors"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{tr(lang, 'नोटिफिकेशन सुरू करा', 'नोटिफिकेशन चालू करें', 'Enable Notifications')}</span>
            </button>
          )}
          {notifPermission === 'granted' && (
            <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#ECFDF5] dark:bg-[#112A1F] border border-[#A7F3D0] dark:border-[#1E563B] text-[#166534] dark:text-[#8FD8B0]">
              <Bell className="w-3.5 h-3.5" />
              <span>{tr(lang, 'नोटिफिकेशन सुरू', 'नोटिफिकेशन चालू', 'Alerts On')}</span>
            </span>
          )}
          {notifPermission === 'denied' && (
            <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#FEF2F2] dark:bg-[#2F1616] border border-[#FECACA] dark:border-[#5C2323] text-[#991B1B] dark:text-[#FCA5A5]">
              <BellOff className="w-3.5 h-3.5" />
              <span>{tr(lang, 'ब्राउझरमध्ये बंद', 'ब्राउज़र में बंद', 'Blocked in browser')}</span>
            </span>
          )}

          {unseenCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllSeen}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#1D352B] dark:bg-[#23543D] text-white hover:bg-[#274639] cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>{tr(lang, 'सर्व पाहिले', 'सभी देखे गए', 'Mark All Seen')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              downloadSafeCsv(
                'govardhan-orders-with-phones',
                ['Order No', 'Date', 'Customer Name', 'Mobile Number', 'Customer Type', 'Items', 'Address', 'PIN', 'Payment', 'Payment Status', 'Delivery Status', 'Total INR'],
                orders.map((o) => [
                  o.orderNumber,
                  o.createdAt,
                  o.customerName,
                  resolveOrderCustomerPhone(o, customers),
                  o.customerType === 'REGULAR' ? 'SUBSCRIBER' : 'RANDOM',
                  o.itemSummary,
                  o.address,
                  o.pincode,
                  o.paymentMethod,
                  o.paymentStatus,
                  o.deliveryStatus,
                  o.finalPayable
                ])
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-[#14211B] border border-[#D8D3C8] dark:border-[#2A3F34] text-[#161B18] dark:text-[#F0EDE4] rounded-lg hover:bg-[#F3F1EC] dark:hover:bg-[#1B2D24] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Search & Status Filters */}
      <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-xl p-3.5 space-y-3">
        <div className="relative">
          <VoiceField lang={lang} value={search} onChangeText={setSearch} mode="replace">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6A746E] dark:text-[#8A9991] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr(
                  lang,
                  'नाव, मोबाईल नंबर किंवा ऑर्डर क्र. शोधा...',
                  'नाम, मोबाइल नंबर या ऑर्डर क्र. खोजें...',
                  'Search by name, mobile number, or order no...'
                )}
                className="w-full pl-9 pr-10 py-2.5 text-xs bg-[#FBF8F0] dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] placeholder:text-[#8A9991] border border-[#D8D3C8] dark:border-[#24382E] rounded-lg focus:outline-none focus:border-[#1D352B] dark:focus:border-[#8FD8B0]"
              />
            </div>
          </VoiceField>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {filterOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === opt.id
                  ? opt.id === 'NEW'
                    ? 'bg-[#C99A2E] text-[#10291D] font-bold'
                    : opt.id === 'CONFIRMED'
                    ? 'bg-[#15803D] text-white font-bold'
                    : 'bg-[#1D352B] dark:bg-[#23543D] text-white'
                  : opt.id === 'CONFIRMED' && statusCounts.CONFIRMED > 0
                  ? 'bg-[#ECFDF5] dark:bg-[#112A1F] text-[#166534] dark:text-[#8FD8B0] border border-[#A7F3D0] dark:border-[#1E563B]'
                  : 'bg-[#F5F1E6] dark:bg-[#1B2D24] text-[#4A544E] dark:text-[#B2BDB7] hover:bg-[#EAE3D2] dark:hover:bg-[#24382E]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-2xl p-10 text-center text-sm text-[#6A746E] dark:text-[#8FA197]">
          {tr(lang, 'कोणत्याही ऑर्डर्स सापडल्या नाहीत.', 'कोई ऑर्डर नहीं मिला।', 'No matching orders found.')}
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {filteredOrders.map((ord) => {
              const isNew = unseenOrderIds.has(ord.id);
              const isFocused = highlightedOrderId === ord.id;
              const phone = resolveOrderCustomerPhone(ord, customers);
              const isSub = ord.customerType === 'REGULAR' || ord.billingMode === 'ADD_TO_BILL';
              const msg = buildOrderBillMessage(ord, settings, lang);
              const waUrl = buildWhatsAppUrl(phone, msg) || buildWhatsAppShareUrl(msg);
              const telHref = phone.replace(/\D/g, '').length >= 10 ? `tel:${phone.replace(/[^0-9+]/g, '')}` : null;

              return (
                <article
                  key={ord.id}
                  onClick={() => isNew && onMarkOrderSeen(ord.id)}
                  className={`rounded-2xl p-4 space-y-3 transition-all ${
                    justConfirmedId === ord.id
                      ? 'bg-[#ECFDF5] dark:bg-[#112A1F] border-2 border-[#15803D] shadow-lg ring-2 ring-[#15803D]/30'
                      : isNew || isFocused
                      ? 'bg-[#FFFBEB] dark:bg-[#24200F] border-2 border-[#C99A2E] shadow-lg ring-2 ring-[#C99A2E]/30'
                      : 'bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] shadow-xs'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {isNew && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#C99A2E] text-[#10291D] text-[10px] font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#7F1D1D] animate-ping" />
                            {tr(lang, 'नवीन', 'नया', 'NEW')}
                          </span>
                        )}
                        {ord.deliveryStatus === 'CONFIRMED' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#15803D] text-white text-[10px] font-bold">
                            <CheckCircle2 className="w-3 h-3" />
                            {tr(lang, 'कन्फर्म', 'कन्फर्म', 'CONFIRMED')}
                          </span>
                        )}
                        <span className="font-mono text-xs font-bold text-[#161B18] dark:text-[#F0EDE4]">
                          {ord.orderNumber}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            isSub
                              ? 'bg-[#ECFDF5] dark:bg-[#112A1F] text-[#166534] dark:text-[#8FD8B0]'
                              : 'bg-[#FEF3C7] dark:bg-[#2A2210] text-[#92400E] dark:text-[#E8C56C]'
                          }`}
                        >
                          {isSub ? tr(lang, 'सबस्क्रायबर', 'सब्सक्राइबर', 'Subscriber') : tr(lang, 'रँडम', 'रैंडम', 'Random')}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6A746E] dark:text-[#8A9991] mt-0.5">
                        {formatOrderDateTime(ord.createdAt, lang)}
                      </p>
                    </div>
                    <p className="font-mono text-base font-bold tabular-nums text-[#163828] dark:text-[#8FD8B0] shrink-0">
                      {formatINR(ord.finalPayable)}
                    </p>
                  </div>

                  {/* Customer Name & Mobile Number prominently */}
                  <div className="p-2.5 rounded-xl bg-white/80 dark:bg-[#0F1A14]/70 border border-[#E2DED5] dark:border-[#24382E] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#161B18] dark:text-[#F0EDE4] truncate">
                        {ord.customerName}
                      </p>
                      <p className="text-xs font-mono font-semibold text-[#163828] dark:text-[#8FD8B0] mt-0.5">
                        {phone || tr(lang, 'नंबर उपलब्ध नाही', 'नंबर उपलब्ध नहीं', 'No mobile number')}
                      </p>
                    </div>
                    {telHref && (
                      <a
                        href={telHref}
                        onClick={(e) => e.stopPropagation()}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-[#EFF6FF] dark:bg-[#132536] border border-[#BFDBFE] dark:border-[#26486B] text-[#1D4ED8] dark:text-[#93C5FD] text-xs font-semibold"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{tr(lang, 'कॉल', 'कॉल', 'Call')}</span>
                      </a>
                    )}
                  </div>

                  <p className="text-xs text-[#4A544E] dark:text-[#BAC7C0]">
                    {ord.itemSummary}
                  </p>
                  {ord.address && (
                    <p className="text-[11px] text-[#6A746E] dark:text-[#8A9991]">
                      {ord.address}{ord.pincode ? ` - ${ord.pincode}` : ''}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EFECE6] dark:border-[#24382E]">
                    <span className="text-[11px] font-medium text-[#4A544E] dark:text-[#B2BDB7]">
                      {formatPaymentMethod(ord.paymentMethod, lang)} · {formatStatus(ord.paymentStatus, lang)}
                    </span>
                    <select
                      value={ord.deliveryStatus}
                      disabled={updatingId === ord.id}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        handleStatusChange(
                          ord,
                          e.target.value as DeliveryStatus,
                          e.target.value === 'CONFIRMED'
                        )
                      }
                      className="text-[11px] font-semibold px-2 py-1.5 rounded-lg border border-[#D4CBB4] dark:border-[#2E483C] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4]"
                    >
                      <option value="PLACED">{formatStatus('PLACED', lang)}</option>
                      <option value="CONFIRMED">{formatStatus('CONFIRMED', lang)}</option>
                      <option value="PACKED">{formatStatus('PACKED', lang)}</option>
                      <option value="OUT_FOR_DELIVERY">{formatStatus('OUT_FOR_DELIVERY', lang)}</option>
                      <option value="DELIVERED">{formatStatus('DELIVERED', lang)}</option>
                      <option value="CANCELLED">{formatStatus('CANCELLED', lang)}</option>
                    </select>
                  </div>

                  {ord.deliveryStatus === 'PLACED' && (
                    <button
                      type="button"
                      disabled={updatingId === ord.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleStatusChange(ord, 'CONFIRMED', true);
                      }}
                      className="inline-flex w-full items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#112F22] dark:bg-[#23543D] text-[#FAF6EC] text-xs font-semibold hover:bg-[#194230] dark:hover:bg-[#2C684C] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#E8C56C]" />
                      <span>
                        {updatingId === ord.id
                          ? tr(lang, 'स्वीकारत आहे...', 'स्वीकार हो रहा है...', 'Accepting...')
                          : tr(lang, 'ऑर्डर स्वीकारा (कन्फर्म करा)', 'ऑर्डर स्वीकार करें (कन्फर्म)', 'Accept Order (Confirm)')}
                      </span>
                    </button>
                  )}

                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isNew) onMarkOrderSeen(ord.id);
                    }}
                    className="inline-flex w-full items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#15803D] text-white text-xs font-semibold hover:bg-[#166534] transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>
                      {phone
                        ? tr(lang, `पावती WhatsApp वर पाठवा (${phone})`, `रसीद WhatsApp पर भेजें (${phone})`, `Send Receipt on WhatsApp (${phone})`)
                        : tr(lang, 'WhatsApp वर पावती शेअर करा', 'WhatsApp पर रसीद शेयर करें', 'Share Receipt on WhatsApp')}
                    </span>
                  </a>
                </article>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto bg-white dark:bg-[#14211B] border border-[#E2DED5] dark:border-[#24382E] rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F8F6] dark:bg-[#192921] text-[#4A544E] dark:text-[#B4C2BA] border-b border-[#E2DED5] dark:border-[#24382E]">
                <tr>
                  <th className="py-3 px-4 font-medium">{tr(lang, 'ऑर्डर क्र. / वेळ', 'ऑर्डर क्र. / समय', 'Order / Time')}</th>
                  <th className="py-3 px-4 font-medium">{tr(lang, 'ग्राहकाचे नाव व मोबाईल नंबर', 'ग्राहक नाम व मोबाइल नंबर', 'Customer Name & Mobile')}</th>
                  <th className="py-3 px-4 font-medium">{tr(lang, 'तपशील व पत्ता', 'विवरण व पता', 'Items & Address')}</th>
                  <th className="py-3 px-4 font-medium text-right">{tr(lang, 'एकूण रक्कम', 'कुल राशि', 'Total')}</th>
                  <th className="py-3 px-4 font-medium">{tr(lang, 'डिलिव्हरी स्थिती', 'डिलीवरी स्थिति', 'Delivery Status')}</th>
                  <th className="py-3 px-4 font-medium text-right">{tr(lang, 'WhatsApp पावती', 'WhatsApp रसीद', 'Receipt')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6] dark:divide-[#1E3128]">
                {filteredOrders.map((ord) => {
                  const isNew = unseenOrderIds.has(ord.id);
                  const isFocused = highlightedOrderId === ord.id;
                  const phone = resolveOrderCustomerPhone(ord, customers);
                  const isSub = ord.customerType === 'REGULAR' || ord.billingMode === 'ADD_TO_BILL';
                  const msg = buildOrderBillMessage(ord, settings, lang);
                  const waUrl = buildWhatsAppUrl(phone, msg) || buildWhatsAppShareUrl(msg);
                  const telHref = phone.replace(/\D/g, '').length >= 10 ? `tel:${phone.replace(/[^0-9+]/g, '')}` : null;

                  return (
                    <tr
                      key={ord.id}
                      onClick={() => isNew && onMarkOrderSeen(ord.id)}
                      className={`transition-colors ${
                        justConfirmedId === ord.id
                          ? 'bg-[#ECFDF5] dark:bg-[#112A1F] ring-2 ring-inset ring-[#15803D]'
                          : isNew || isFocused
                          ? 'bg-[#FFFBEB] dark:bg-[#24200F] ring-2 ring-inset ring-[#C99A2E]'
                          : 'hover:bg-[#FAF9F6] dark:hover:bg-[#1A2A22]'
                      }`}
                    >
                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {isNew && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#C99A2E] text-[#10291D] text-[10px] font-bold">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#7F1D1D] animate-ping" />
                              {tr(lang, 'नवीन', 'नया', 'NEW')}
                            </span>
                          )}
                          {ord.deliveryStatus === 'CONFIRMED' && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#15803D] text-white text-[10px] font-bold">
                              <CheckCircle2 className="w-3 h-3" />
                              {tr(lang, 'कन्फर्म', 'कन्फर्म', 'CONFIRMED')}
                            </span>
                          )}
                          <span className="font-mono font-semibold text-[#161B18] dark:text-[#F0EDE4]">
                            {ord.orderNumber}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#6A746E] dark:text-[#8A9991] mt-1">
                          {formatOrderDateTime(ord.createdAt, lang)}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-[#161B18] dark:text-[#F0EDE4]">{ord.customerName}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                              isSub
                                ? 'bg-[#ECFDF5] dark:bg-[#112A1F] text-[#166534] dark:text-[#8FD8B0]'
                                : 'bg-[#FEF3C7] dark:bg-[#2A2210] text-[#92400E] dark:text-[#E8C56C]'
                            }`}
                          >
                            {isSub ? tr(lang, 'सबस्क्रायबर', 'सब्सक्राइबर', 'Sub') : tr(lang, 'रँडम', 'रैंडम', 'Random')}
                          </span>
                        </div>
                        {phone ? (
                          <div className="flex items-center gap-2 mt-1">
                            <span className="font-mono font-semibold text-[#163828] dark:text-[#8FD8B0]">
                              {phone}
                            </span>
                            {telHref && (
                              <a
                                href={telHref}
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 text-[10px] text-[#1D4ED8] dark:text-[#93C5FD] hover:underline"
                              >
                                <Phone className="w-3 h-3" /> {tr(lang, 'कॉल', 'कॉल', 'Call')}
                              </a>
                            )}
                          </div>
                        ) : (
                          <p className="text-[11px] text-[#8A9991] mt-1">
                            {tr(lang, 'नंबर नाही', 'नंबर नहीं', 'No phone')}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top max-w-[260px]">
                        <p className="text-[#161B18] dark:text-[#E2DED5] leading-snug">{ord.itemSummary}</p>
                        {ord.address && (
                          <p className="text-[11px] text-[#6A746E] dark:text-[#8A9991] mt-1 truncate">
                            {ord.address}{ord.pincode ? ` - ${ord.pincode}` : ''}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        <p className="font-mono font-bold tabular-nums text-[#161B18] dark:text-[#F0EDE4]">
                          {formatINR(ord.finalPayable)}
                        </p>
                        <p className="text-[10px] text-[#6A746E] dark:text-[#8A9991] mt-0.5">
                          {formatPaymentMethod(ord.paymentMethod, lang)} · {formatStatus(ord.paymentStatus, lang)}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <select
                          value={ord.deliveryStatus}
                          disabled={updatingId === ord.id}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            handleStatusChange(
                              ord,
                              e.target.value as DeliveryStatus,
                              e.target.value === 'CONFIRMED'
                            )
                          }
                          className="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-[#D4CBB4] dark:border-[#2E483C] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] cursor-pointer"
                        >
                          <option value="PLACED">{formatStatus('PLACED', lang)}</option>
                          <option value="CONFIRMED">{formatStatus('CONFIRMED', lang)}</option>
                          <option value="PACKED">{formatStatus('PACKED', lang)}</option>
                          <option value="OUT_FOR_DELIVERY">{formatStatus('OUT_FOR_DELIVERY', lang)}</option>
                          <option value="DELIVERED">{formatStatus('DELIVERED', lang)}</option>
                          <option value="CANCELLED">{formatStatus('CANCELLED', lang)}</option>
                        </select>
                      </td>

                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {ord.deliveryStatus === 'PLACED' && (
                            <button
                              type="button"
                              disabled={updatingId === ord.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleStatusChange(ord, 'CONFIRMED', true);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#112F22] dark:bg-[#23543D] text-[#FAF6EC] text-[11px] font-semibold hover:bg-[#194230] dark:hover:bg-[#2C684C] cursor-pointer disabled:opacity-60"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#E8C56C]" />
                              <span>{tr(lang, 'स्वीकारा', 'स्वीकार करें', 'Accept')}</span>
                            </button>
                          )}
                          {isNew && ord.deliveryStatus !== 'PLACED' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onMarkOrderSeen(ord.id);
                              }}
                              className="px-2 py-1.5 rounded-lg border border-[#C99A2E] text-[#92400E] dark:text-[#E8C56C] text-[11px] font-semibold hover:bg-[#FEF3C7] dark:hover:bg-[#3A3014] cursor-pointer"
                            >
                              {tr(lang, 'पाहिले', 'देखा', 'Seen')}
                            </button>
                          )}
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isNew) onMarkOrderSeen(ord.id);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#15803D] text-white text-[11px] font-semibold hover:bg-[#166534] transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>{tr(lang, 'पावती पाठवा', 'रसीद भेजें', 'Send Receipt')}</span>
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
