import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, MessageCircle, Search, Send, UserPlus } from 'lucide-react';
import {
  BusinessSettings,
  CouponRecord,
  CustomerRecord,
  CustomerType,
  LangCode,
  OrderRecord,
  Product,
  WhatsAppLeadRecord
} from '../lib/types';
import { DOMBIVLI_VILLAGES } from '../lib/defaults';
import { downloadSafeCsv } from '../lib/exportCsv';
import { formatINR, getLocalizedName, tr } from '../lib/i18n';
import { buildPromoTemplates, buildWhatsAppUrl, normalizeIndianPhone, phoneKey10 } from '../lib/whatsapp';
import { VoiceField } from './VoiceInputButton';

export interface UnifiedWhatsAppContact {
  key: string;
  name: string;
  phone: string;
  normalizedPhone: string;
  customerType: CustomerType;
  village: string;
  pincode: string;
  source: 'CUSTOMER' | 'AUTO_SAVED';
  alreadyInCustomers: boolean;
  lastOrderNumber?: string;
}

interface Props {
  lang: LangCode;
  customers: CustomerRecord[];
  orders: OrderRecord[];
  leads: WhatsAppLeadRecord[];
  products: Product[];
  coupons: CouponRecord[];
  settings: BusinessSettings;
  onSyncUnsavedToCustomers: (
    entries: { name: string; phone: string; customerType: CustomerType; village: string; pincode: string }[]
  ) => Promise<number>;
  onFlash: (msg: string) => void;
}

export const AdminWhatsAppPanel: React.FC<Props> = ({
  lang,
  customers,
  orders,
  leads,
  products,
  coupons,
  settings,
  onSyncUnsavedToCustomers,
  onFlash
}) => {
  const [selectedProductId, setSelectedProductId] = useState(products[0]?.id || '');
  const [activeTemplateId, setActiveTemplateId] = useState('product');
  const [customMessage, setCustomMessage] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'REGULAR' | 'RANDOM' | 'UNSAVED'>('ALL');
  const [villageFilter, setVillageFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [sentKeys, setSentKeys] = useState<Record<string, boolean>>({});
  const [syncing, setSyncing] = useState(false);

  const templates = useMemo(
    () =>
      buildPromoTemplates({
        lang,
        products,
        coupons,
        settings,
        selectedProductId
      }),
    [lang, products, coupons, settings, selectedProductId]
  );

  const activeMessage = customMessage.trim()
    ? customMessage
    : (templates.find((t) => t.id === activeTemplateId)?.message || templates[0]?.message || '');

  // Deduplicate all buyer phone numbers from customers + leads + orders
  const contacts = useMemo<UnifiedWhatsAppContact[]>(() => {
    const map = new Map<string, UnifiedWhatsAppContact>();

    for (const c of customers) {
      const key = phoneKey10(c.phone);
      const norm = normalizeIndianPhone(c.phone);
      if (!key || !norm) continue;
      map.set(key, {
        key,
        name: c.name || 'ग्राहक',
        phone: c.phone,
        normalizedPhone: norm,
        customerType: c.customerType,
        village: c.village || '',
        pincode: c.pincode || '',
        source: 'CUSTOMER',
        alreadyInCustomers: true
      });
    }

    for (const l of leads) {
      if (l.optedIn === false) continue;
      const key = phoneKey10(l.phone);
      const norm = normalizeIndianPhone(l.phone);
      if (!key || !norm) continue;
      if (!map.has(key)) {
        map.set(key, {
          key,
          name: l.name || 'ग्राहक',
          phone: l.phone,
          normalizedPhone: norm,
          customerType: l.customerType,
          village: l.village || '',
          pincode: l.pincode || '',
          source: 'AUTO_SAVED',
          alreadyInCustomers: false,
          lastOrderNumber: l.lastOrderNumber
        });
      }
    }

    for (const o of orders) {
      const key = phoneKey10(o.customerPhone);
      const norm = normalizeIndianPhone(o.customerPhone);
      if (!key || !norm) continue;
      if (!map.has(key)) {
        const villageGuess = (o.address || '').split(' - ')[0]?.trim() || '';
        map.set(key, {
          key,
          name: o.customerName || 'ग्राहक',
          phone: o.customerPhone,
          normalizedPhone: norm,
          customerType: o.customerType === 'REGULAR' ? 'REGULAR' : 'RANDOM',
          village: villageGuess,
          pincode: o.pincode || '',
          source: 'AUTO_SAVED',
          alreadyInCustomers: false,
          lastOrderNumber: o.orderNumber
        });
      }
    }

    return Array.from(map.values());
  }, [customers, leads, orders]);

  const unsavedContacts = useMemo(
    () => contacts.filter((c) => !c.alreadyInCustomers),
    [contacts]
  );

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      const okType =
        typeFilter === 'ALL' ||
        (typeFilter === 'UNSAVED' ? !c.alreadyInCustomers : c.customerType === typeFilter);
      const okVillage = villageFilter === 'ALL' || c.village === villageFilter;
      const okSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.village.toLowerCase().includes(q) ||
        c.pincode.toLowerCase().includes(q);
      return okType && okVillage && okSearch;
    });
  }, [contacts, typeFilter, villageFilter, search]);

  const personalizeMessage = (tpl: string, name: string) =>
    tpl.replace(/\{\{name\}\}/g, name.trim() || tr(lang, 'ग्राहक', 'ग्राहक', 'Customer'));

  const handleCopyNumbers = async () => {
    const list = filteredContacts.map((c) => `+${c.normalizedPhone}`).join(', ');
    if (!list) return;
    try {
      await navigator.clipboard.writeText(list);
      onFlash(
        tr(
          lang,
          `${filteredContacts.length} WhatsApp नंबर कॉपी केले!`,
          `${filteredContacts.length} WhatsApp नंबर कॉपी किए गए!`,
          `Copied ${filteredContacts.length} WhatsApp numbers!`
        )
      );
    } catch {
      onFlash(tr(lang, 'कॉपी करताना त्रुटी आली.', 'कॉपी करने में समस्या।', 'Could not copy numbers.'));
    }
  };

  const handleExportContacts = () => {
    downloadSafeCsv(
      'govardhan-whatsapp-contacts',
      ['नाव', 'मोबाईल (WhatsApp)', 'प्रकार', 'गाव', 'पिनकोड', 'स्रोत'],
      filteredContacts.map((c) => [
        c.name,
        `+${c.normalizedPhone}`,
        c.customerType,
        c.village,
        c.pincode,
        c.source === 'CUSTOMER' ? 'Saved Customer' : 'Auto-Saved Order'
      ])
    );
  };

  const handleSyncAll = async () => {
    if (unsavedContacts.length === 0) return;
    setSyncing(true);
    try {
      const count = await onSyncUnsavedToCustomers(
        unsavedContacts.map((u) => ({
          name: u.name,
          phone: u.phone,
          customerType: u.customerType,
          village: u.village,
          pincode: u.pincode
        }))
      );
      onFlash(
        tr(
          lang,
          `${count} नवीन ग्राहकांचे नंबर मुख्य ग्राहक यादीत कायमस्वरूपी सेव्ह झाले!`,
          `${count} नए ग्राहकों के नंबर मुख्य सूची में सहेजे गए!`,
          `Saved ${count} new buyer numbers into your customer directory!`
        )
      );
    } finally {
      setSyncing(false);
    }
  };

  const previewText = personalizeMessage(
    activeMessage,
    filteredContacts[0]?.name || tr(lang, 'अमित पाटील', 'अमित पाटिल', 'Amit Patil')
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#161B18] dark:text-[#F0EDE4] flex items-center gap-2">
            <MessageCircle className="w-6 h-6 text-[#15803D] dark:text-[#25D366]" />
            {tr(lang, 'WhatsApp माहिती व प्रमोशन केंद्र', 'WhatsApp सूचना व प्रचार केंद्र', 'WhatsApp Info & Promotion Hub')}
          </h1>
          <p className="text-xs text-[#6A746E] dark:text-[#8A9991] mt-1">
            {tr(
              lang,
              'खरेदी करणाऱ्या प्रत्येक ग्राहकाचा नंबर आपोआप सेव्ह होतो. येथून कंपनीची माहिती, नवीन उत्पादने व ऑफर थेट WhatsApp वर पाठवा.',
              'खरीदारी करने वाले हर ग्राहक का नंबर स्वतः सहेजा जाता है। यहीं से उत्पाद जानकारी और ऑफर WhatsApp पर भेजें।',
              'Every buyer phone number is auto-saved securely. Send product promos, company info, and offers directly on WhatsApp.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyNumbers}
            disabled={filteredContacts.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white dark:bg-[#14211B] text-[#161B18] dark:text-[#F0EDE4] border border-[#D4CBB4] dark:border-[#24382E] rounded-lg hover:bg-[#F3F1EC] dark:hover:bg-[#1B2D24] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" /> {tr(lang, 'सर्व नंबर कॉपी', 'सभी नंबर कॉपी', 'Copy Numbers')}
          </button>
          <button
            type="button"
            onClick={handleExportContacts}
            disabled={filteredContacts.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white dark:bg-[#14211B] text-[#161B18] dark:text-[#F0EDE4] border border-[#D4CBB4] dark:border-[#24382E] rounded-lg hover:bg-[#F3F1EC] dark:hover:bg-[#1B2D24] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> {tr(lang, 'CSV डाउनलोड', 'CSV डाउनलोड', 'Export CSV')}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-xl p-4">
          <p className="text-xs text-[#6A746E] dark:text-[#8A9991]">{tr(lang, 'एकूण WhatsApp नंबर', 'कुल WhatsApp नंबर', 'Total WhatsApp Contacts')}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#15803D] dark:text-[#25D366] mt-1">{contacts.length}</p>
        </div>
        <div className="bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-xl p-4">
          <p className="text-xs text-[#6A746E] dark:text-[#8A9991]">{tr(lang, 'सबस्क्रायबर', 'सब्सक्राइबर', 'Subscribers')}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#163828] dark:text-[#8FD8B0] mt-1">
            {contacts.filter((c) => c.customerType === 'REGULAR').length}
          </p>
        </div>
        <div className="bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-xl p-4">
          <p className="text-xs text-[#6A746E] dark:text-[#8A9991]">{tr(lang, 'ऑर्डरमधून ऑटो-सेव्ह', 'ऑर्डर से ऑटो-सेव', 'Auto-Saved Buyers')}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#92400E] dark:text-[#E8C56C] mt-1">{unsavedContacts.length}</p>
        </div>
        <div className="bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-xl p-4">
          <p className="text-xs text-[#6A746E] dark:text-[#8A9991]">{tr(lang, 'आज पाठवलेले मेसेज', 'आज भेजे गए संदेश', 'Sent This Session')}</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#161B18] dark:text-[#F0EDE4] mt-1">
            {Object.values(sentKeys).filter(Boolean).length}
          </p>
        </div>
      </div>

      {/* One-Click Sync Unsaved Auto-Captured Numbers */}
      {unsavedContacts.length > 0 && (
        <div className="bg-[#ECFDF5] dark:bg-[#112A1F] border border-[#A7F3D0] dark:border-[#1E563B] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <p className="text-[#166534] dark:text-[#8FD8B0] font-medium">
            {tr(
              lang,
              `ऑर्डरमधून ${unsavedContacts.length} नवीन ग्राहकांचे नंबर आपोआप सापडले आहेत. त्यांना मुख्य ग्राहक यादीत सेव्ह करायचे का?`,
              `ऑर्डर से ${unsavedContacts.length} नए ग्राहकों के नंबर स्वतः मिले हैं। क्या उन्हें मुख्य सूची में सहेजना चाहते हैं?`,
              `${unsavedContacts.length} new buyer phone numbers were auto-captured from orders. Save them to your Customer List?`
            )}
          </p>
          <button
            type="button"
            disabled={syncing}
            onClick={handleSyncAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#163828] dark:bg-[#23543D] text-white font-semibold rounded-lg hover:bg-[#1F4B36] dark:hover:bg-[#2B664A] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" />
            {syncing
              ? tr(lang, 'सेव्ह होत आहे…', 'सहेजा जा रहा है…', 'Saving…')
              : tr(lang, 'सर्व नवीन नंबर सेव्ह करा', 'सभी नए नंबर सहेजें', 'Save All New Numbers')}
          </button>
        </div>
      )}

      {/* Message Composer + Live WhatsApp Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-xl p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#161B18] dark:text-[#F0EDE4]">
              {tr(lang, 'प्रमोशन / माहिती मेसेज तयार करा', 'प्रचार / सूचना संदेश तैयार करें', 'Compose Promo / Info Message')}
            </h2>
            <select
              value={selectedProductId}
              onChange={(e) => {
                setSelectedProductId(e.target.value);
                setCustomMessage('');
              }}
              aria-label={tr(lang, 'उत्पादन निवडा', 'उत्पाद चुनें', 'Select product')}
              className="px-2.5 py-1.5 border border-[#D4CBB4] dark:border-[#24382E] rounded-lg bg-[#FBF8F0] dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] text-xs"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {getLocalizedName(p, lang)} ({formatINR(p.oneTimePrice)})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {templates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  setActiveTemplateId(tpl.id);
                  setCustomMessage('');
                }}
                className={`px-3 py-1.5 rounded-lg font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  !customMessage && activeTemplateId === tpl.id
                    ? 'bg-[#15803D] text-white border-[#15803D]'
                    : 'bg-[#FBF8F0] dark:bg-[#0F1A14] text-[#4A544E] dark:text-[#B2BDB7] border-[#E0D6BC] dark:border-[#24382E] hover:bg-[#EFECE2] dark:hover:bg-[#1B2D24]'
                }`}
              >
                {tpl.label}
              </button>
            ))}
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <span className="text-[#4A544E] dark:text-[#B2BDB7] font-medium">
                {tr(lang, 'मेसेज (बोलून टाईप करण्यासाठी माइक दाबा)', 'संदेश (बोलकर लिखने हेतु माइक दबाएं)', 'Message (click mic for voice typing)')}
              </span>
              <span className="text-[11px] text-[#6A746E] dark:text-[#8A9991] font-mono">{`{{name}}`} = {tr(lang, 'ग्राहकाचे नाव', 'ग्राहक नाम', 'Customer Name')}</span>
            </div>
            <VoiceField
              lang={lang}
              value={activeMessage}
              onChangeText={(val) => setCustomMessage(val)}
              align="top"
            >
              <textarea
                rows={7}
                value={activeMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                className="w-full pl-3 pr-10 py-2.5 bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] border border-[#D4CBB4] dark:border-[#24382E] rounded-lg text-xs leading-relaxed focus:outline-none focus:border-[#15803D] dark:focus:border-[#25D366]"
              />
            </VoiceField>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#EFEAE2] dark:bg-[#0B141A] border border-[#D4CBB4] dark:border-[#24382E] rounded-xl p-5 flex flex-col justify-between space-y-3">
          <div>
            <p className="text-[11px] font-semibold text-[#163828] dark:text-[#8FD8B0] mb-2">
              {tr(lang, 'WhatsApp मेसेज प्रिव्ह्यू', 'WhatsApp संदेश पूर्वावलोकन', 'WhatsApp Message Preview')}
            </p>
            <div className="bg-[#D9FDD3] dark:bg-[#005C4B] text-[#111B21] dark:text-[#E9EDEF] rounded-xl rounded-tl-none p-3.5 shadow-sm text-xs whitespace-pre-wrap leading-relaxed">
              {previewText}
            </div>
          </div>
          <p className="text-[11px] text-[#4A544E] dark:text-[#B2BDB7]">
            {tr(
              lang,
              'टीप: खालील प्रत्येक ग्राहकापुढील "पाठवा" बटनावर क्लिक केल्यास त्याचे नाव असलेला तयार मेसेज थेट WhatsApp मध्ये उघडेल.',
              'नोट: नीचे प्रत्येक ग्राहक के सामने "भेजें" दबाने पर तैयार संदेश सीधे WhatsApp में खुलेगा।',
              'Tip: Click "Send" beside any contact below to open their personalized message directly in WhatsApp.'
            )}
          </p>
        </div>
      </div>

      {/* Filters & Contact Dispatch Table */}
      <div className="space-y-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex p-1 bg-[#EFECE2] dark:bg-[#0F1A14] rounded-lg gap-1 overflow-x-auto max-w-full no-scrollbar">
            {([
              ['ALL', tr(lang, `सर्व (${contacts.length})`, `सभी (${contacts.length})`, `All (${contacts.length})`)],
              ['REGULAR', tr(lang, 'सबस्क्रायबर', 'सब्सक्राइबर', 'Subscribers')],
              ['RANDOM', tr(lang, 'रँडम', 'रैंडम', 'Random')],
              ['UNSAVED', tr(lang, `नवीन (${unsavedContacts.length})`, `नए (${unsavedContacts.length})`, `New (${unsavedContacts.length})`)]
            ] as const).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setTypeFilter(val)}
                className={`px-3 py-1.5 rounded-md font-medium cursor-pointer whitespace-nowrap ${
                  typeFilter === val ? 'bg-[#163828] dark:bg-[#23543D] text-white' : 'text-[#4A544E] dark:text-[#B2BDB7]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={villageFilter}
            onChange={(e) => setVillageFilter(e.target.value)}
            aria-label={tr(lang, 'गावानुसार गाळा', 'गांव अनुसार फ़िल्टर', 'Filter by village')}
            className="px-3 py-2 bg-white dark:bg-[#14211B] text-[#161B18] dark:text-[#F0EDE4] border border-[#D4CBB4] dark:border-[#24382E] rounded-lg"
          >
            <option value="ALL">{tr(lang, 'सर्व गावे', 'सभी गांव', 'All Villages')}</option>
            {DOMBIVLI_VILLAGES.filter((v) => v.id !== 'other').map((v) => (
              <option key={v.id} value={v.nameMr}>
                {lang === 'mr' ? v.nameMr : lang === 'hi' ? v.nameHi : v.nameEn}
              </option>
            ))}
          </select>

          <VoiceField lang={lang} value={search} onChangeText={setSearch} mode="replace" className="flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[#6A746E] dark:text-[#8A9991] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr(lang, 'नाव, नंबर किंवा गाव शोधा...', 'नाम, नंबर या गांव खोजें...', 'Search name, phone, village...')}
              className="w-full pl-9 pr-9 py-2 bg-white dark:bg-[#14211B] text-[#161B18] dark:text-[#F0EDE4] placeholder:text-[#8A9991] border border-[#D4CBB4] dark:border-[#24382E] rounded-lg"
            />
          </VoiceField>
        </div>

        <div className="overflow-x-auto bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-xl">
          {filteredContacts.length === 0 ? (
            <p className="p-8 text-center text-[#6A746E] dark:text-[#8A9991]">
              {tr(
                lang,
                'अद्याप कोणतेही WhatsApp नंबर उपलब्ध नाहीत. ग्राहकांनी ऑर्डर केल्यावर त्यांचे नंबर येथे आपोआप दिसतील.',
                'अभी कोई WhatsApp नंबर उपलब्ध नहीं है। ऑर्डर आने पर नंबर स्वतः यहाँ दिखेंगे।',
                'No WhatsApp numbers available yet. Buyer numbers will appear here automatically after orders.'
              )}
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FBF8F0] dark:bg-[#0F1A14] border-b border-[#E0D6BC] dark:border-[#24382E] text-[#4A544E] dark:text-[#B2BDB7]">
                <tr>
                  <th className="py-2.5 px-4">{tr(lang, 'ग्राहक व WhatsApp नंबर', 'ग्राहक व नंबर', 'Customer & Phone')}</th>
                  <th className="py-2.5 px-4">{tr(lang, 'प्रकार', 'प्रकार', 'Type')}</th>
                  <th className="py-2.5 px-4">{tr(lang, 'गाव व पिनकोड', 'गांव व पिनकोड', 'Village & PIN')}</th>
                  <th className="py-2.5 px-4">{tr(lang, 'स्रोत', 'स्रोत', 'Source')}</th>
                  <th className="py-2.5 px-4 text-right">{tr(lang, 'WhatsApp वर पाठवा', 'WhatsApp भेजें', 'Send Promo')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE2] dark:divide-[#1E2F26]">
                {filteredContacts.map((c) => {
                  const personalized = personalizeMessage(activeMessage, c.name);
                  const url = buildWhatsAppUrl(c.phone, personalized);
                  const sent = Boolean(sentKeys[c.key]);
                  return (
                    <tr key={c.key} className="text-[#161B18] dark:text-[#F0EDE4]">
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-[#161B18] dark:text-[#F0EDE4]">{c.name}</div>
                        <div className="font-mono text-[#6A746E] dark:text-[#8A9991]">+{c.normalizedPhone}</div>
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded font-medium ${
                            c.customerType === 'REGULAR'
                              ? 'bg-[#ECFDF5] dark:bg-[#112A1F] text-[#166534] dark:text-[#8FD8B0]'
                              : 'bg-[#FFFBEB] dark:bg-[#2A2210] text-[#92400E] dark:text-[#E8C56C]'
                          }`}
                        >
                          {c.customerType === 'REGULAR'
                            ? tr(lang, 'सबस्क्रायबर', 'सब्सक्राइबर', 'Subscriber')
                            : tr(lang, 'रँडम', 'रैंडम', 'Random')}
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        <div>{c.village || '—'}</div>
                        <div className="font-mono text-[#6A746E] dark:text-[#8A9991]">{c.pincode || ''}</div>
                      </td>
                      <td className="py-2.5 px-4 text-[#4A544E] dark:text-[#B2BDB7]">
                        {c.alreadyInCustomers
                          ? tr(lang, 'ग्राहक यादी', 'ग्राहक सूची', 'Customer List')
                          : tr(lang, 'ऑटो-सेव्ह', 'ऑटो-सेव', 'Auto-Saved')}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {url && (
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => setSentKeys((prev) => ({ ...prev, [c.key]: true }))}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors whitespace-nowrap ${
                              sent
                                ? 'bg-[#ECFDF5] dark:bg-[#112A1F] text-[#166534] dark:text-[#8FD8B0] border border-[#A7F3D0] dark:border-[#1E563B]'
                                : 'bg-[#15803D] text-white hover:bg-[#166534]'
                            }`}
                          >
                            {sent ? <Check className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                            {sent ? tr(lang, 'पाठवले', 'भेजा', 'Sent') : tr(lang, 'पाठवा', 'भेजें', 'Send')}
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
