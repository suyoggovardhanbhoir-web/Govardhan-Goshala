import React, { useMemo, useRef, useState } from 'react';
import { Calendar, Download, MessageCircle, Plus, Trash2, Upload, Users } from 'lucide-react';
import {
  BusinessSettings,
  CategoryRecord,
  CouponRecord,
  CustomerRecord,
  CustomerType,
  LangCode,
  OrderRecord,
  PackagingCode,
  Product,
  ServiceablePincode,
  StaffRoleRecord,
  SubscriptionDeliveryTask
} from '../lib/types';
import { DOMBIVLI_VILLAGES, PRESET_PRODUCT_NAMES, UNIT_OPTIONS } from '../lib/defaults';
import { downloadSafeCsv } from '../lib/exportCsv';
import { formatCategoryCode, formatINR, formatPackaging, formatPaymentMethod, formatStaffRole, formatStatus, getLocalizedName, tr } from '../lib/i18n';
import { buildCustomerStatementMessage, buildWhatsAppUrl } from '../lib/whatsapp';
import { VoiceField } from './VoiceInputButton';

// ---- Product & Category CRUD Panel ----
export const AdminCatalogPanel: React.FC<{
  lang: LangCode;
  products: Product[];
  categories: CategoryRecord[];
  onSaveProduct: (p: Product) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
  onSaveCategory: (c: CategoryRecord) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onFlash: (msg: string) => void;
}> = ({
  lang,
  products,
  categories,
  onSaveProduct,
  onDeleteProduct,
  onSaveCategory,
  onDeleteCategory,
  onFlash
}) => {
  const [presetProduct, setPresetProduct] = useState('CUSTOM');
  const [nameEn, setNameEn] = useState('');
  const [nameMr, setNameMr] = useState('');
  const [category, setCategory] = useState<Product['category']>('MILK');
  const [variantLabel, setVariantLabel] = useState('500 ml');
  const [oneTimePrice, setOneTimePrice] = useState(60);
  const [subscriptionPrice, setSubscriptionPrice] = useState(55);
  const [stockQty, setStockQty] = useState(50);

  const [catNameEn, setCatNameEn] = useState('');
  const [catNameMr, setCatNameMr] = useState('');
  const [catSlug, setCatSlug] = useState('TRADITIONAL');

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameMr.trim() && !nameEn.trim()) return;
    const now = new Date().toISOString();
    const id = `prod-${Date.now()}`;
    const pkg: PackagingCode[] = category === 'MILK' || category === 'BUTTERMILK'
      ? ['MILK_POUCH', 'GLASS_BOTTLE']
      : category === 'GHEE'
      ? ['JAR']
      : ['MATKA'];
    const finalMr = nameMr.trim() || nameEn.trim();
    const finalEn = nameEn.trim() || nameMr.trim();
    await onSaveProduct({
      id,
      sku: `GG-${category}-${Date.now().toString().slice(-4)}`,
      nameEn: finalEn,
      nameMr: finalMr,
      nameHi: finalMr,
      descriptionEn: `Pure Mauli Govardhan Goshala ${finalEn}`,
      descriptionMr: `शुद्ध माऊली गोवर्धन गोशाळा ${finalMr}`,
      descriptionHi: `शुद्ध माऊली गोवर्धन गोशाला ${finalMr}`,
      category,
      variantLabel,
      unit: category === 'MILK' || category === 'BUTTERMILK' ? 'ml' : 'gram',
      unitQuantity: 500,
      oneTimePrice,
      subscriptionPrice,
      subscriptionEnabled: true,
      taxRatePercent: category === 'GHEE' || category === 'BUTTER' ? 12 : 0,
      supportedPackaging: pkg,
      codAllowed: true,
      imageUrl: '',
      effectiveDate: now.slice(0, 10),
      active: true,
      stockQty,
      updatedAt: now
    });
    setNameEn('');
    setNameMr('');
    onFlash(tr(lang, 'नवीन उत्पादन यशस्वीरित्या जोडले.', 'नया उत्पाद जोड़ा गया।', 'New dairy product added.'));
  };

  const handleAddCat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catNameMr.trim() && !catNameEn.trim()) return;
    const finalMr = catNameMr.trim() || catNameEn.trim();
    const finalEn = catNameEn.trim() || catNameMr.trim();
    await onSaveCategory({
      id: `cat-${Date.now()}`,
      slug: catSlug.trim().toUpperCase().replace(/\s+/g, '_'),
      nameEn: finalEn,
      nameMr: finalMr,
      nameHi: finalMr,
      descriptionEn: '',
      sortOrder: categories.length + 1,
      active: true
    });
    setCatNameEn('');
    setCatNameMr('');
    onFlash(tr(lang, 'नवीन विभाग (कॅटेगरी) जोडला.', 'नई श्रेणी जोड़ी गई।', 'Category added.'));
  };

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#161B18] dark:text-[#F0EDE4]">
          {tr(lang, `उत्पादने व्यवस्थापन (${products.length})`, `उत्पाद प्रबंधन (${products.length})`, `Products CRUD (${products.length})`)}
        </h2>
        <form onSubmit={handleAddProduct} className="bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-xl p-5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <select
            value={presetProduct}
            onChange={(e) => {
              const val = e.target.value;
              setPresetProduct(val);
              const found = PRESET_PRODUCT_NAMES.find((p) => p.nameEn === val);
              if (found) {
                setNameMr(found.nameMr);
                setNameEn(found.nameEn);
                setCategory(found.category);
                setVariantLabel(found.variantLabel);
                setOneTimePrice(found.oneTimePrice);
                setSubscriptionPrice(found.subscriptionPrice);
              }
            }}
            aria-label={tr(lang, 'उत्पादन यादीतून निवडा', 'उत्पाद सूची से चुनें', 'Select Preset Product')}
            className="col-span-2 px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] rounded-lg bg-[#FBF8F0] dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] font-medium"
          >
            <option value="CUSTOM">{tr(lang, 'उत्पादन निवडा (किंवा स्वतःचे नाव लिहा)', 'उत्पाद चुनें (या नया लिखें)', 'Select Product (or Custom)')}</option>
            {PRESET_PRODUCT_NAMES.map((p) => (
              <option key={p.nameEn} value={p.nameEn}>
                {lang === 'mr' ? p.nameMr : lang === 'hi' ? p.nameHi : p.nameEn}
              </option>
            ))}
          </select>
          <VoiceField lang={lang} value={nameMr} onChangeText={setNameMr} mode="replace">
            <input value={nameMr} onChange={(e) => setNameMr(e.target.value)} placeholder={tr(lang, 'उत्पादनाचे नाव (मराठी)', 'उत्पाद नाम (मराठी / हिंदी)', 'Name (Marathi)')} required className="w-full px-3 pr-9 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg" />
          </VoiceField>
          <VoiceField lang={lang} value={nameEn} onChangeText={setNameEn} mode="replace">
            <input value={nameEn} onChange={(e) => setNameEn(e.target.value)} placeholder={tr(lang, 'नाव (English ऐच्छिक)', 'नाम (English वैकल्पिक)', 'Product Name (English)')} className="w-full px-3 pr-9 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg" />
          </VoiceField>
          <select value={category} onChange={(e) => setCategory(e.target.value as Product['category'])} className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] rounded-lg bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4]">
            <option value="MILK">{formatCategoryCode('MILK', lang)}</option>
            <option value="GHEE">{formatCategoryCode('GHEE', lang)}</option>
            <option value="CURD">{formatCategoryCode('CURD', lang)}</option>
            <option value="PANEER">{formatCategoryCode('PANEER', lang)}</option>
            <option value="BUTTERMILK">{formatCategoryCode('BUTTERMILK', lang)}</option>
            <option value="BUTTER">{formatCategoryCode('BUTTER', lang)}</option>
          </select>
          <select
            value={variantLabel}
            onChange={(e) => setVariantLabel(e.target.value)}
            aria-label={tr(lang, 'एकक निवडा', 'इकाई चुनें', 'Select Unit')}
            className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] rounded-lg bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4]"
          >
            {UNIT_OPTIONS.map((u) => (
              <option key={u.value} value={u.value}>
                {lang === 'mr' ? u.labelMr : lang === 'hi' ? u.labelHi : u.labelEn}
              </option>
            ))}
          </select>
          <input type="number" value={oneTimePrice} onChange={(e) => setOneTimePrice(Number(e.target.value))} placeholder={tr(lang, 'एकदा दर ₹', 'एकमुश्त दर ₹', 'One Time ₹')} className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono" />
          <input type="number" value={subscriptionPrice} onChange={(e) => setSubscriptionPrice(Number(e.target.value))} placeholder={tr(lang, 'सबस्क्रिप्शन दर ₹', 'सब्सक्रिप्शन दर ₹', 'Sub ₹')} className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono" />
          <input type="number" value={stockQty} onChange={(e) => setStockQty(Number(e.target.value))} placeholder={tr(lang, 'साठा', 'स्टॉक', 'Stock Qty')} className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono" />
          <button type="submit" className="inline-flex items-center justify-center gap-1.5 bg-[#163828] dark:bg-[#23543D] dark:hover:bg-[#2B664A] text-white rounded-lg font-medium py-2 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> {tr(lang, 'उत्पादन जोडा', 'उत्पाद जोड़ें', 'Add Product')}
          </button>
        </form>

        <div className="overflow-x-auto bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FBF8F0] dark:bg-[#1B2D24] border-b border-[#E0D6BC] dark:border-[#24382E] text-[#4A544E] dark:text-[#B2BDB7]">
              <tr>
                <th className="py-2.5 px-4">{tr(lang, 'उत्पादन', 'उत्पाद', 'Product')}</th>
                <th className="py-2.5 px-4">{tr(lang, 'कॅटेगरी', 'श्रेणी', 'Category')}</th>
                <th className="py-2.5 px-4 text-right">{tr(lang, 'एकदा / सबस्क्रिप्शन', 'एकमुश्त / सब्सक्रिप्शन', 'One Time / Sub')}</th>
                <th className="py-2.5 px-4 text-right">{tr(lang, 'साठा', 'स्टॉक', 'Stock')}</th>
                <th className="py-2.5 px-4 text-right">{tr(lang, 'हटवा', 'हटाएं', 'Delete')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE2] dark:divide-[#1E2F26]">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 px-4 font-medium text-[#161B18] dark:text-[#F0EDE4]">{(lang === 'mr' ? p.nameMr : lang === 'hi' ? p.nameHi : p.nameEn) || p.nameEn} · {p.variantLabel}</td>
                  <td className="py-2.5 px-4 text-[#4A544E] dark:text-[#B2BDB7]">{formatCategoryCode(p.category, lang)}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-[#161B18] dark:text-[#F0EDE4]">{formatINR(p.oneTimePrice)} / {formatINR(p.subscriptionPrice)}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-[#161B18] dark:text-[#F0EDE4]">{p.stockQty}</td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      onClick={async () => {
                        await onDeleteProduct(p.id);
                        onFlash(tr(lang, `${p.nameMr || p.nameEn} हटवले.`, `${p.nameHi || p.nameEn} हटाया गया।`, `Deleted ${p.nameEn}`));
                      }}
                      className="text-[#991B1B] dark:text-[#FCA5A5] p-1 cursor-pointer"
                      aria-label={tr(lang, `${p.nameMr || p.nameEn} हटवा`, `${p.nameHi || p.nameEn} हटाएं`, `Delete ${p.nameEn}`)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#161B18] dark:text-[#F0EDE4]">
          {tr(lang, `संपादनयोग्य कॅटेगरीज (${categories.length})`, `संपादन योग्य श्रेणियाँ (${categories.length})`, `Editable Categories (${categories.length})`)}
        </h2>
        <form onSubmit={handleAddCat} className="flex flex-wrap gap-2 text-xs">
          <VoiceField lang={lang} value={catNameMr} onChangeText={setCatNameMr} mode="replace" className="min-w-[180px] flex-1 sm:flex-initial">
            <input value={catNameMr} onChange={(e) => setCatNameMr(e.target.value)} placeholder={tr(lang, 'कॅटेगरी नाव (मराठी)', 'श्रेणी नाम (हिंदी)', 'Name (Marathi)')} required className="w-full px-3 pr-9 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] rounded-lg bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4]" />
          </VoiceField>
          <VoiceField lang={lang} value={catNameEn} onChangeText={setCatNameEn} mode="replace" className="min-w-[180px] flex-1 sm:flex-initial">
            <input value={catNameEn} onChange={(e) => setCatNameEn(e.target.value)} placeholder={tr(lang, 'नाव (English ऐच्छिक)', 'नाम (English वैकल्पिक)', 'Category Name (EN)')} className="w-full px-3 pr-9 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] rounded-lg bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4]" />
          </VoiceField>
          <input value={catSlug} onChange={(e) => setCatSlug(e.target.value)} placeholder={tr(lang, 'कोड (उदा. SWEETS)', 'कोड (जैसे SWEETS)', 'Slug (e.g. SWEETS)')} className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] rounded-lg bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] font-mono" />
          <button type="submit" className="px-4 py-2 bg-[#163828] dark:bg-[#23543D] dark:hover:bg-[#2B664A] text-white rounded-lg cursor-pointer">
            {tr(lang, 'कॅटेगरी जोडा', 'श्रेणी जोड़ें', 'Add Category')}
          </button>
        </form>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {categories.map((c) => (
            <div key={c.id} className="p-3 bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-lg flex items-center justify-between">
              <div>
                <p className="font-semibold text-[#161B18] dark:text-[#F0EDE4]">{(lang === 'mr' ? c.nameMr : lang === 'hi' ? c.nameHi : c.nameEn) || c.nameEn}</p>
                <p className="text-[#6A746E] dark:text-[#8A9991] font-mono">{c.slug}</p>
              </div>
              <button onClick={() => onDeleteCategory(c.id)} className="text-[#991B1B] dark:text-[#FCA5A5] cursor-pointer">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

// ---- Maharashtra PIN Codes & Coupons Panel ----
export const AdminServiceabilityPanel: React.FC<{
  lang: LangCode;
  pincodes: ServiceablePincode[];
  coupons: CouponRecord[];
  onSavePincode: (pin: ServiceablePincode) => Promise<void>;
  onDeletePincode: (id: string) => Promise<void>;
  onSaveCoupon: (c: CouponRecord) => Promise<void>;
  onDeleteCoupon: (id: string) => Promise<void>;
  onFlash: (msg: string) => void;
}> = ({ lang, pincodes, coupons, onSavePincode, onDeletePincode, onSaveCoupon, onDeleteCoupon, onFlash }) => {
  const [pin, setPin] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [morning, setMorning] = useState(true);

  const [cpnCode, setCpnCode] = useState('');
  const [cpnType, setCpnType] = useState<'PERCENT' | 'FLAT'>('PERCENT');
  const [cpnVal, setCpnVal] = useState(10);
  const [cpnMin, setCpnMin] = useState(300);

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#161B18] dark:text-[#F0EDE4]">
          {tr(lang, 'महाराष्ट्र सेवायोग्य पिनकोड', 'महाराष्ट्र सेवा पिनकोड', 'Maharashtra Serviceable PIN Codes')}
        </h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!pin.trim()) return;
            await onSavePincode({
              id: pin.trim(),
              pincode: pin.trim(),
              city: city.trim() || tr(lang, 'शहर', 'शहर', 'City'),
              district: district.trim() || tr(lang, 'महाराष्ट्र', 'महाराष्ट्र', 'Maharashtra'),
              state: 'Maharashtra',
              codAllowed: true,
              morningDelivery: morning,
              active: true
            });
            setPin(''); setCity(''); setDistrict('');
            onFlash(tr(lang, 'महाराष्ट्र पिनकोड सुरू केला.', 'महाराष्ट्र पिनकोड सक्रिय किया गया।', 'Maharashtra PIN code enabled.'));
          }}
          className="flex flex-wrap gap-2 text-xs bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] p-4 rounded-xl"
        >
          <input value={pin} onChange={(e) => setPin(e.target.value)} maxLength={6} placeholder={tr(lang, 'पिनकोड (उदा. 421306)', 'पिनकोड (जैसे 421306)', 'PIN (e.g. 421306)')} required className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono w-40" />
          <input value={city} onChange={(e) => setCity(e.target.value)} placeholder={tr(lang, 'शहर', 'शहर', 'City')} required className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg" />
          <input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder={tr(lang, 'जिल्हा', 'ज़िला', 'District')} required className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg" />
          <label className="flex items-center gap-1.5 px-2 text-[#161B18] dark:text-[#F0EDE4]">
            <input type="checkbox" checked={morning} onChange={(e) => setMorning(e.target.checked)} className="accent-[#163828]" />
            {tr(lang, 'सकाळची दूध डिलिव्हरी', 'सुबह दूध मार्ग', 'Morning Milk Route')}
          </label>
          <button type="submit" className="px-4 py-2 bg-[#163828] dark:bg-[#23543D] dark:hover:bg-[#2B664A] text-white rounded-lg cursor-pointer">
            {tr(lang, 'पिनकोड जोडा', 'पिन जोड़ें', 'Add PIN')}
          </button>
        </form>
        <div className="overflow-x-auto bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FBF8F0] dark:bg-[#1B2D24] border-b border-[#E0D6BC] dark:border-[#24382E] text-[#4A544E] dark:text-[#B2BDB7]">
              <tr>
                <th className="py-2.5 px-4">{tr(lang, 'पिनकोड', 'पिनकोड', 'PIN')}</th>
                <th className="py-2.5 px-4">{tr(lang, 'शहर / जिल्हा', 'शहर / ज़िला', 'City / District')}</th>
                <th className="py-2.5 px-4">{tr(lang, 'राज्य', 'राज्य', 'State')}</th>
                <th className="py-2.5 px-4">{tr(lang, 'सकाळचा मार्ग', 'सुबह का मार्ग', 'Morning Route')}</th>
                <th className="py-2.5 px-4 text-right">{tr(lang, 'काढा', 'हटाएं', 'Remove')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE2] dark:divide-[#1E2F26]">
              {pincodes.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 px-4 font-mono font-semibold text-[#161B18] dark:text-[#F0EDE4]">{p.pincode}</td>
                  <td className="py-2.5 px-4 text-[#161B18] dark:text-[#F0EDE4]">{p.city}, {p.district}</td>
                  <td className="py-2.5 px-4 text-[#4A544E] dark:text-[#B2BDB7]">{tr(lang, 'महाराष्ट्र', 'महाराष्ट्र', p.state)}</td>
                  <td className="py-2.5 px-4 text-[#4A544E] dark:text-[#B2BDB7]">{p.morningDelivery ? tr(lang, 'होय', 'हाँ', 'Yes') : tr(lang, 'नाही', 'नहीं', 'No')}</td>
                  <td className="py-2.5 px-4 text-right">
                    <button onClick={() => onDeletePincode(p.id)} className="text-[#991B1B] dark:text-[#FCA5A5] cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#161B18] dark:text-[#F0EDE4]">
          {tr(lang, 'ऑफर्स आणि कूपन्स', 'ऑफर और कूपन', 'Offers & Coupons')}
        </h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!cpnCode.trim()) return;
            await onSaveCoupon({
              id: `cpn-${cpnCode.trim().toLowerCase()}`,
              code: cpnCode.trim().toUpperCase(),
              type: cpnType,
              value: cpnVal,
              minSubtotal: cpnMin,
              description: `${cpnType === 'PERCENT' ? `${cpnVal}%` : `₹${cpnVal}`} सवलत (किमान ₹${cpnMin})`,
              active: true
            });
            setCpnCode('');
            onFlash(tr(lang, 'कूपन जतन केले.', 'कूपन सहेजा गया।', 'Coupon saved.'));
          }}
          className="flex flex-wrap gap-2 text-xs bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] p-4 rounded-xl"
        >
          <input value={cpnCode} onChange={(e) => setCpnCode(e.target.value)} placeholder={tr(lang, 'कोड (उदा. KRISHNA10)', 'कोड (जैसे KRISHNA10)', 'CODE (e.g. KRISHNA10)')} required className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono uppercase" />
          <select value={cpnType} onChange={(e) => setCpnType(e.target.value as 'PERCENT' | 'FLAT')} className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] rounded-lg bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4]">
            <option value="PERCENT">{tr(lang, 'टक्के (%)', 'प्रतिशत (%)', 'Percent (%)')}</option>
            <option value="FLAT">{tr(lang, 'निश्चित (₹)', 'फ्लैट (₹)', 'Flat (₹)')}</option>
          </select>
          <input type="number" value={cpnVal} onChange={(e) => setCpnVal(Number(e.target.value))} placeholder={tr(lang, 'मूल्य', 'मान', 'Value')} className="w-24 px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono" />
          <input type="number" value={cpnMin} onChange={(e) => setCpnMin(Number(e.target.value))} placeholder={tr(lang, 'किमान ₹', 'न्यूनतम ₹', 'Min ₹')} className="w-28 px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono" />
          <button type="submit" className="px-4 py-2 bg-[#163828] dark:bg-[#23543D] dark:hover:bg-[#2B664A] text-white rounded-lg cursor-pointer">
            {tr(lang, 'कूपन जतन करा', 'कूपन सहेजें', 'Save Coupon')}
          </button>
        </form>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {coupons.map((c) => (
            <div key={c.id} className="p-3 bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-lg flex items-center justify-between">
              <div>
                <p className="font-mono font-semibold text-[#163828] dark:text-[#8FD8B0]">{c.code}</p>
                <p className="text-[#4A544E] dark:text-[#B2BDB7]">{c.description}</p>
              </div>
              <button onClick={() => onDeleteCoupon(c.id)} className="text-[#991B1B] dark:text-[#FCA5A5] cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

// ---- Subscription Daily Scheduler & Staff Roles Panel ----
export const AdminSchedulerAndStaffPanel: React.FC<{
  lang: LangCode;
  dailyTasks: SubscriptionDeliveryTask[];
  staffRoles: StaffRoleRecord[];
  onGenerateTasks: (dateIso: string) => Promise<number>;
  onSaveStaff: (staff: StaffRoleRecord) => Promise<void>;
  onFlash: (msg: string) => void;
}> = ({ lang, dailyTasks, staffRoles, onGenerateTasks, onSaveStaff, onFlash }) => {
  const [dateIso, setDateIso] = useState(new Date().toISOString().slice(0, 10));
  const [staffEmail, setStaffEmail] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState<StaffRoleRecord['role']>('DELIVERY_PARTNER');

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#161B18] dark:text-[#F0EDE4]">
              {tr(lang, 'दैनंदिन सबस्क्रिप्शन टास्क जनरेटर', 'दैनिक सब्सक्रिप्शन टास्क जनरेटर', 'Daily Subscription Task Generator')}
            </h2>
            <p className="text-xs text-[#6A746E] dark:text-[#8A9991]">
              {tr(
                lang,
                'सक्रिय सबस्क्रिप्शन व तारखेनुसार अद्वितीय डिलिव्हरी कामे तयार करते — थांबवलेल्या/रद्द योजना व सुट्ट्या आपोआप वगळल्या जातात.',
                'सक्रिय सब्सक्रिप्शन और तारीख के अनुसार अद्वितीय डिलीवरी कार्य बनाता है — रुके/रद्द प्लान और छुट्टियां छोड़ देता है।',
                'Creates unique delivery tasks per active subscription & date — skips paused/cancelled plans and holidays automatically.'
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input type="date" value={dateIso} onChange={(e) => setDateIso(e.target.value)} className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] rounded-lg bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] text-xs font-mono" />
            <button
              onClick={async () => {
                const count = await onGenerateTasks(dateIso);
                onFlash(
                  tr(
                    lang,
                    `${dateIso} साठी ${count} नवीन अद्वितीय डिलिव्हरी कामे तयार केली. डुप्लिकेट्स आपोआप वगळले.`,
                    `${dateIso} के लिए ${count} नए डिलीवरी कार्य बनाए गए। डुप्लिकेट स्वतः छोड़े गए।`,
                    `Generated ${count} new unique delivery tasks for ${dateIso}. Duplicates automatically skipped.`
                  )
                );
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#163828] dark:bg-[#23543D] dark:hover:bg-[#2B664A] text-white text-xs font-medium rounded-lg cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5" /> {tr(lang, 'डिलिव्हरी तयार करा', 'डिलीवरी बनाएं', 'Generate Deliveries')}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-xl">
          {dailyTasks.length === 0 ? (
            <p className="p-5 text-xs text-[#6A746E] dark:text-[#8A9991]">
              {tr(lang, `${dateIso} साठी अद्याप कोणतेही टास्क तयार केलेले नाहीत.`, `${dateIso} के लिए अभी कोई कार्य नहीं है।`, `No subscription tasks generated for ${dateIso} yet.`)}
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FBF8F0] dark:bg-[#1B2D24] border-b border-[#E0D6BC] dark:border-[#24382E] text-[#4A544E] dark:text-[#B2BDB7]">
                <tr>
                  <th className="py-2.5 px-4">{tr(lang, 'तारीख', 'तिथि', 'Date')}</th>
                  <th className="py-2.5 px-4">{tr(lang, 'ग्राहक', 'ग्राहक', 'Customer')}</th>
                  <th className="py-2.5 px-4">{tr(lang, 'उत्पादन', 'उत्पाद', 'Product')}</th>
                  <th className="py-2.5 px-4">{tr(lang, 'पॅकिंग', 'पैकिंग', 'Packaging')}</th>
                  <th className="py-2.5 px-4">{tr(lang, 'स्थिती', 'स्थिति', 'Status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE2] dark:divide-[#1E2F26]">
                {dailyTasks.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2.5 px-4 font-mono text-[#161B18] dark:text-[#F0EDE4]">{t.deliveryDate}</td>
                    <td className="py-2.5 px-4 font-medium text-[#161B18] dark:text-[#F0EDE4]">{t.customerName}</td>
                    <td className="py-2.5 px-4 text-[#4A544E] dark:text-[#B2BDB7]">{t.productName} × {t.quantity}</td>
                    <td className="py-2.5 px-4 text-[#4A544E] dark:text-[#B2BDB7]">{formatPackaging(t.packagingType, lang)}</td>
                    <td className="py-2.5 px-4 text-[#163828] dark:text-[#8FD8B0] font-medium">{formatStatus(t.status, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#161B18] dark:text-[#F0EDE4]">
          {tr(lang, 'स्टाफ आणि डिलिव्हरी पार्टनर भूमिका', 'स्टाफ और डिलीवरी पार्टनर भूमिकाएँ', 'Role-Based Staff & Delivery Partners')}
        </h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!staffEmail.trim()) return;
            await onSaveStaff({
              id: `stf-${Date.now()}`,
              email: staffEmail.trim().toLowerCase(),
              name: staffName.trim() || staffEmail.trim(),
              role: staffRole,
              active: true,
              assignedAt: new Date().toISOString()
            });
            setStaffEmail(''); setStaffName('');
            onFlash(tr(lang, 'भूमिका जतन केली.', 'भूमिका सहेजी गई।', 'Role record saved.'));
          }}
          className="flex flex-wrap gap-2 text-xs bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] p-4 rounded-xl"
        >
          <input value={staffName} onChange={(e) => setStaffName(e.target.value)} placeholder={tr(lang, 'कर्मचाऱ्याचे नाव', 'कर्मचारी का नाम', 'Staff Name')} required className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg" />
          <input type="email" value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)} placeholder={tr(lang, 'Google ईमेल', 'Google ईमेल', 'Google Email')} required className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg" />
          <select value={staffRole} onChange={(e) => setStaffRole(e.target.value as StaffRoleRecord['role'])} className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] rounded-lg bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4]">
            <option value="SUPER_ADMIN">{formatStaffRole('SUPER_ADMIN', lang)}</option>
            <option value="MANAGER">{formatStaffRole('MANAGER', lang)}</option>
            <option value="STAFF">{formatStaffRole('STAFF', lang)}</option>
            <option value="DELIVERY_PARTNER">{formatStaffRole('DELIVERY_PARTNER', lang)}</option>
          </select>
          <button type="submit" className="px-4 py-2 bg-[#163828] dark:bg-[#23543D] dark:hover:bg-[#2B664A] text-white rounded-lg cursor-pointer">
            {tr(lang, 'भूमिका नेमा', 'भूमिका सौंपें', 'Assign Role')}
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {staffRoles.map((s) => (
            <div key={s.id} className="p-3 bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-lg">
              <p className="font-semibold text-[#161B18] dark:text-[#F0EDE4]">{s.name}</p>
              <p className="text-[#4A544E] dark:text-[#B2BDB7] font-mono">{s.email}</p>
              <p className="text-[#163828] dark:text-[#8FD8B0] font-medium mt-1">{formatStaffRole(s.role, lang)}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

// ---- RFC-style CSV line parser supporting quoted fields & UTF-8 Marathi text ----
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

type DraftImportCustomer = Omit<CustomerRecord, 'id' | 'createdAt' | 'updatedAt' | 'source' | 'state'>;

function parseCustomersCsvText(text: string, products: Product[]): DraftImportCustomer[] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const lines = cleaned.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return [];

  const firstRow = parseCsvLine(lines[0]).map((h) => h.toLowerCase().trim());
  const hasHeader = firstRow.some((h) =>
    ['name', 'नाव', 'customer', 'ग्राहक', 'phone', 'मोबाईल', 'फोन', 'type', 'प्रकार', 'village', 'गाव'].some((k) =>
      h.includes(k)
    )
  );

  const findIdx = (aliases: string[], fallback: number): number => {
    if (!hasHeader) return fallback;
    const idx = firstRow.findIndex((h) => aliases.some((a) => h.includes(a)));
    return idx;
  };

  const nameIdx = findIdx(['name', 'नाव', 'customer', 'ग्राहक'], 0);
  const phoneIdx = findIdx(['phone', 'mobile', 'मोबाईल', 'फोन', 'संपर्क'], 1);
  const typeIdx = findIdx(['type', 'प्रकार', 'category'], 2);
  const villageIdx = findIdx(['village', 'area', 'city', 'गाव', 'परिसर', 'शहर'], 3);
  const addressIdx = findIdx(['address', 'पत्ता'], 4);
  const pinIdx = findIdx(['pin', 'पिन'], 5);
  const prodIdx = findIdx(['product', 'उत्पादन', 'दूध'], 6);
  const qtyIdx = findIdx(['qty', 'quantity', 'प्रमाण', 'लिटर'], 7);
  const pkgIdx = findIdx(['pack', 'पॅक', 'बाटली'], 8);
  const payIdx = findIdx(['pay', 'पेमेंट', 'cod'], 9);
  const notesIdx = findIdx(['note', 'remark', 'टीप'], 10);

  const dataLines = hasHeader ? lines.slice(1) : lines;
  const rows: DraftImportCustomer[] = [];

  for (const line of dataLines) {
    const cols = parseCsvLine(line);
    const get = (idx: number) => (idx >= 0 && idx < cols.length ? cols[idx].trim() : '');
    const name = get(nameIdx);
    if (!name) continue;

    const rawType = get(typeIdx).toLowerCase();
    const customerType: CustomerType =
      rawType.includes('random') || rawType.includes('रँडम') || rawType.includes('कधीतरी') || rawType.includes('एकदा')
        ? 'RANDOM'
        : 'REGULAR';

    const rawVillage = get(villageIdx) || 'डोंबिवली पूर्व';
    const matchedVillage = DOMBIVLI_VILLAGES.find(
      (v) =>
        v.nameMr.toLowerCase() === rawVillage.toLowerCase() ||
        v.nameHi.toLowerCase() === rawVillage.toLowerCase() ||
        v.nameEn.toLowerCase() === rawVillage.toLowerCase() ||
        rawVillage.toLowerCase().includes(v.nameMr.toLowerCase()) ||
        rawVillage.toLowerCase().includes(v.nameEn.toLowerCase())
    );
    const pincode = get(pinIdx) || matchedVillage?.pincode || '421201';

    const rawProd = get(prodIdx);
    const matchedProd = products.find(
      (p) =>
        rawProd &&
        (p.nameMr.toLowerCase().includes(rawProd.toLowerCase()) ||
          p.nameEn.toLowerCase().includes(rawProd.toLowerCase()) ||
          p.nameHi.toLowerCase().includes(rawProd.toLowerCase()))
    );

    const rawQty = Number(get(qtyIdx));
    const dailyQty = Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1;

    const rawPkg = get(pkgIdx).toLowerCase();
    const packagingType: 'MILK_POUCH' | 'GLASS_BOTTLE' =
      rawPkg.includes('glass') || rawPkg.includes('bottle') || rawPkg.includes('बाटली') || rawPkg.includes('काच')
        ? 'GLASS_BOTTLE'
        : 'MILK_POUCH';

    const rawPay = get(payIdx).toLowerCase();
    const paymentPreference: 'COD' | 'ONLINE_UPI' =
      rawPay.includes('online') || rawPay.includes('upi') || rawPay.includes('ऑनलाइन')
        ? 'ONLINE_UPI'
        : 'COD';

    rows.push({
      name: name.slice(0, 120),
      phone: get(phoneIdx).slice(0, 24),
      customerType,
      village: matchedVillage ? matchedVillage.nameMr : rawVillage.slice(0, 100),
      address: get(addressIdx).slice(0, 400),
      pincode: pincode.slice(0, 10),
      preferredProductId: matchedProd?.id || '',
      preferredProductName: (matchedProd?.nameMr || rawProd || products[0]?.nameMr || 'देशी गीर गाय दूध').slice(0, 120),
      dailyQty,
      packagingType,
      paymentPreference,
      active: true,
      notes: get(notesIdx).slice(0, 400)
    });
  }
  return rows;
}

// ---- Admin Customers Management (Regular / Random + Dombivli Villages + CSV Bulk Upload) ----
export const AdminCustomersPanel: React.FC<{
  lang: LangCode;
  customers: CustomerRecord[];
  orders: OrderRecord[];
  products: Product[];
  settings: BusinessSettings;
  onSaveCustomer: (customer: CustomerRecord) => Promise<void>;
  onBulkImportCustomers: (rows: DraftImportCustomer[]) => Promise<number>;
  onDeleteCustomer: (id: string) => Promise<void>;
  onFlash: (msg: string) => void;
}> = ({
  lang,
  customers,
  orders,
  products,
  settings,
  onSaveCustomer,
  onBulkImportCustomers,
  onDeleteCustomer,
  onFlash
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [customerType, setCustomerType] = useState<CustomerType>('REGULAR');
  const [villageId, setVillageId] = useState('dombivli-east');
  const [pincode, setPincode] = useState('421201');
  const [address, setAddress] = useState('');
  const [preferredProductId, setPreferredProductId] = useState(products[0]?.id || '');
  const [selectedUnit, setSelectedUnit] = useState(products[0]?.variantLabel || '1 Litre');
  const [dailyQty, setDailyQty] = useState(1);
  const [packagingType, setPackagingType] = useState<'MILK_POUCH' | 'GLASS_BOTTLE'>('GLASS_BOTTLE');
  const [paymentPreference, setPaymentPreference] = useState<'COD' | 'ONLINE_UPI'>('COD');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [typeFilter, setTypeFilter] = useState<'ALL' | CustomerType>('ALL');
  const [villageFilter, setVillageFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const [uploadPreview, setUploadPreview] = useState<DraftImportCustomer[]>([]);
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploading, setUploading] = useState(false);

  const regularCount = useMemo(() => customers.filter((c) => c.customerType === 'REGULAR').length, [customers]);
  const randomCount = useMemo(() => customers.filter((c) => c.customerType === 'RANDOM').length, [customers]);
  const previewRegular = useMemo(() => uploadPreview.filter((c) => c.customerType === 'REGULAR').length, [uploadPreview]);
  const previewRandom = useMemo(() => uploadPreview.filter((c) => c.customerType === 'RANDOM').length, [uploadPreview]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      const okType = typeFilter === 'ALL' || c.customerType === typeFilter;
      const okVillage = villageFilter === 'ALL' || c.village === villageFilter;
      const okSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.village.toLowerCase().includes(q) ||
        c.pincode.toLowerCase().includes(q) ||
        c.preferredProductName.toLowerCase().includes(q);
      return okType && okVillage && okSearch;
    });
  }, [customers, typeFilter, villageFilter, search]);

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const v = DOMBIVLI_VILLAGES.find((x) => x.id === villageId);
      const prod = products.find((p) => p.id === preferredProductId);
      const villageName = v && v.id !== 'other'
        ? (lang === 'mr' ? v.nameMr : lang === 'hi' ? v.nameHi : v.nameEn)
        : (v?.nameMr || 'डोंबिवली पूर्व');
      const unitObj = UNIT_OPTIONS.find((u) => u.value === selectedUnit);
      const unitText = unitObj ? (lang === 'mr' ? unitObj.labelMr : lang === 'hi' ? unitObj.labelHi : unitObj.labelEn) : selectedUnit;
      const combinedNotes = [unitText ? `${tr(lang, 'एकक', 'इकाई', 'Unit')}: ${unitText}` : '', notes.trim()].filter(Boolean).join(' · ');
      await onSaveCustomer({
        id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim(),
        phone: phone.trim(),
        customerType,
        village: villageName,
        address: address.trim(),
        pincode: pincode.trim() || v?.pincode || '421201',
        state: 'Maharashtra',
        preferredProductId: prod?.id || '',
        preferredProductName: prod ? getLocalizedName(prod, lang) : '',
        dailyQty: Math.max(0.5, Number(dailyQty) || 1),
        packagingType,
        paymentPreference,
        active: true,
        notes: combinedNotes,
        source: 'MANUAL',
        createdAt: now,
        updatedAt: now
      });
      setName('');
      setPhone('');
      setAddress('');
      setNotes('');
      onFlash(
        customerType === 'REGULAR'
          ? tr(lang, 'नियमित ग्राहक यशस्वीरित्या जोडला.', 'नियमित ग्राहक जोड़ा गया।', 'Regular customer added.')
          : tr(lang, 'रँडम ग्राहक यशस्वीरित्या जोडला.', 'रैंडम ग्राहक जोड़ा गया।', 'Random customer added.')
      );
    } finally {
      setSaving(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      e.target.value = '';
      onFlash(tr(lang, 'फाइल खूप मोठी आहे (कमाल 2 MB).', 'फ़ाइल बहुत बड़ी है (अधिकतम 2 MB)।', 'CSV file is too large (max 2 MB).'));
      return;
    }
    setUploadFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const parsed = parseCustomersCsvText(content, products).slice(0, 500);
      setUploadPreview(parsed);
      if (parsed.length === 0) {
        onFlash(tr(lang, 'फाइलमध्ये वैध ग्राहक नोंदी सापडल्या नाहीत.', 'फ़ाइल में कोई वैध ग्राहक नहीं मिला।', 'No valid customer rows found in file.'));
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleConfirmUpload = async () => {
    if (uploadPreview.length === 0) return;
    setUploading(true);
    try {
      const count = await onBulkImportCustomers(uploadPreview);
      setUploadPreview([]);
      setUploadFileName('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      onFlash(
        tr(
          lang,
          `${count} ग्राहकांची यादी यशस्वीरित्या अपलोड झाली.`,
          `${count} ग्राहकों की सूची सफलतापूर्वक अपलोड हुई।`,
          `Successfully imported ${count} customers.`
        )
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadSample = () => {
    downloadSafeCsv(
      'govardhan-customers-sample',
      ['नाव', 'मोबाईल', 'प्रकार', 'गाव', 'पत्ता', 'पिनकोड', 'उत्पादन', 'प्रमाण', 'पॅकिंग', 'पेमेंट', 'टीप'],
      [
        ['अमित पाटील', '9820112233', 'REGULAR', 'डोंबिवली पूर्व', 'फ्लॅट 204, साई कृपा सोसायटी', '421201', 'गीर गाय शुद्ध दूध', 1, 'GLASS_BOTTLE', 'COD', 'सकाळी 6:30'],
        ['सुप्रिया जोशी', '9820445566', 'RANDOM', 'पलावा सिटी', 'कासा रियो, बिल्डिंग B', '421204', 'शुद्ध देशी गाय तूप', 1, 'MILK_POUCH', 'ONLINE_UPI', 'फक्त सणासाठी']
      ]
    );
  };

  const handleExportCustomers = () => {
    downloadSafeCsv(
      'govardhan-customers-list',
      ['नाव', 'मोबाईल', 'प्रकार', 'गाव', 'पत्ता', 'पिनकोड', 'उत्पादन', 'प्रमाण', 'पॅकिंग', 'पेमेंट', 'स्रोत', 'टीप'],
      filteredCustomers.map((c) => [
        c.name,
        c.phone,
        c.customerType === 'REGULAR' ? 'REGULAR' : 'RANDOM',
        c.village,
        c.address,
        c.pincode,
        c.preferredProductName,
        c.dailyQty,
        c.packagingType,
        c.paymentPreference,
        c.source,
        c.notes
      ])
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#161B18] dark:text-[#F0EDE4] flex items-center gap-2">
            <Users className="w-6 h-6 text-[#163828] dark:text-[#8FD8B0]" />
            {tr(lang, 'ग्राहक व्यवस्थापन (नियमित आणि रँडम)', 'ग्राहक प्रबंधन (नियमित और रैंडम)', 'Customer Management (Regular & Random)')}
          </h1>
          <p className="text-xs text-[#6A746E] dark:text-[#8A9991] mt-1">
            {tr(
              lang,
              'डोंबिवली व आजूबाजूच्या गावांतील नियमित व कधीतरी येणारे ग्राहक जोडा किंवा CSV यादी थेट अपलोड करा.',
              'डोंबिवली और आसपास के गांवों के नियमित व रैंडम ग्राहक जोड़ें या CSV सूची अपलोड करें।',
              'Add Regular or Random walk-in customers across Dombivli nearby villages or upload a CSV list.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCustomers}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-white dark:bg-[#14211B] border border-[#D4CBB4] dark:border-[#2A3F34] text-[#161B18] dark:text-[#F0EDE4] rounded-lg hover:bg-[#F3F1EC] dark:hover:bg-[#1B2D24] cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" /> {tr(lang, 'ग्राहक यादी CSV डाउनलोड', 'ग्राहक सूची CSV डाउनलोड', 'Export Customers CSV')}
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-xl p-3.5 sm:p-4">
          <p className="text-[11px] sm:text-xs text-[#6A746E] dark:text-[#8A9991]">{tr(lang, 'एकूण ग्राहक', 'कुल ग्राहक', 'Total Customers')}</p>
          <p className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#161B18] dark:text-[#F0EDE4] mt-1">{customers.length}</p>
        </div>
        <div className="bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-xl p-3.5 sm:p-4">
          <p className="text-[11px] sm:text-xs text-[#166534] dark:text-[#8FD8B0]">{tr(lang, 'नियमित ग्राहक (Regular)', 'नियमित ग्राहक', 'Regular Customers')}</p>
          <p className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#166534] dark:text-[#8FD8B0] mt-1">{regularCount}</p>
        </div>
        <div className="bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-xl p-3.5 sm:p-4">
          <p className="text-[11px] sm:text-xs text-[#92400E] dark:text-[#E8C56C]">{tr(lang, 'कधीतरी येणारे / रँडम', 'कभी-कभार / रैंडम', 'Random / Walk-in')}</p>
          <p className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#92400E] dark:text-[#E8C56C] mt-1">{randomCount}</p>
        </div>
      </div>

      {/* Add Single Customer Form */}
      <form onSubmit={handleAddCustomer} className="bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-xl p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE2] dark:border-[#1E2F26] pb-3">
          <h2 className="text-sm font-semibold text-[#161B18] dark:text-[#F0EDE4]">
            {tr(lang, 'नवीन ग्राहक जोडा', 'नया ग्राहक जोड़ें', 'Add New Customer')}
          </h2>
          <div className="inline-flex p-1 bg-[#F5F1E6] dark:bg-[#0F1A14] rounded-lg gap-1">
            <button
              type="button"
              onClick={() => setCustomerType('REGULAR')}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer whitespace-nowrap ${
                customerType === 'REGULAR' ? 'bg-[#163828] dark:bg-[#23543D] text-white' : 'text-[#4A544E] dark:text-[#B2BDB7]'
              }`}
            >
              {tr(lang, 'नियमित ग्राहक (Regular)', 'नियमित ग्राहक', 'Regular')}
            </button>
            <button
              type="button"
              onClick={() => setCustomerType('RANDOM')}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer whitespace-nowrap ${
                customerType === 'RANDOM' ? 'bg-[#92400E] text-white' : 'text-[#4A544E] dark:text-[#B2BDB7]'
              }`}
            >
              {tr(lang, 'रँडम / कधीतरी येणारे', 'रैंडम / कभी-कभार', 'Random')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <VoiceField lang={lang} value={name} onChangeText={setName} mode="replace">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={tr(lang, 'ग्राहकाचे नाव *', 'ग्राहक का नाम *', 'Customer Name *')}
              required
              className="w-full px-3 pr-9 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg"
            />
          </VoiceField>
          <VoiceField lang={lang} value={phone} onChangeText={(v) => setPhone(v.replace(/[^\d+]/g, ''))} mode="replace">
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={tr(lang, 'मोबाईल नंबर', 'मोबाइल नंबर', 'Mobile Number')}
              className="w-full px-3 pr-9 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono"
            />
          </VoiceField>
          <select
            value={villageId}
            onChange={(e) => {
              const vid = e.target.value;
              setVillageId(vid);
              const found = DOMBIVLI_VILLAGES.find((v) => v.id === vid);
              if (found?.pincode) setPincode(found.pincode);
            }}
            aria-label={tr(lang, 'डोंबिवली परिसरातील गाव निवडा', 'डोंबिवली क्षेत्र का गांव चुनें', 'Select Village')}
            className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] rounded-lg bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4]"
          >
            {DOMBIVLI_VILLAGES.map((v) => (
              <option key={v.id} value={v.id}>
                {lang === 'mr' ? v.nameMr : lang === 'hi' ? v.nameHi : v.nameEn}
              </option>
            ))}
          </select>
          <input
            value={pincode}
            onChange={(e) => setPincode(e.target.value)}
            placeholder={tr(lang, 'पिनकोड', 'पिनकोड', 'PIN Code')}
            className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono"
          />
          <VoiceField lang={lang} value={address} onChangeText={setAddress} className="sm:col-span-2">
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={tr(lang, 'पूर्ण पत्ता (सोसायटी / फ्लॅट)', 'पूरा पता (सोसायटी / फ्लैट)', 'Full Address (Society / Flat)')}
              className="w-full px-3 pr-9 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg"
            />
          </VoiceField>
          <select
            value={preferredProductId}
            onChange={(e) => {
              const pid = e.target.value;
              setPreferredProductId(pid);
              const found = products.find((p) => p.id === pid);
              if (found?.variantLabel) setSelectedUnit(found.variantLabel);
            }}
            aria-label={tr(lang, 'उत्पादन निवडा', 'उत्पाद चुनें', 'Select Product')}
            className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] rounded-lg bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4]"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {getLocalizedName(p, lang)}
              </option>
            ))}
          </select>
          <select
            value={selectedUnit}
            onChange={(e) => setSelectedUnit(e.target.value)}
            aria-label={tr(lang, 'एकक निवडा', 'इकाई चुनें', 'Select Unit')}
            className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] rounded-lg bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4]"
          >
            {UNIT_OPTIONS.map((u) => (
              <option key={u.value} value={u.value}>
                {lang === 'mr' ? u.labelMr : lang === 'hi' ? u.labelHi : u.labelEn}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0.5}
            step={0.5}
            value={dailyQty}
            onChange={(e) => setDailyQty(Number(e.target.value))}
            placeholder={tr(lang, 'प्रमाण (लि. / नग)', 'मात्रा (ली. / नग)', 'Qty')}
            className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg font-mono"
          />
          <select
            value={packagingType}
            onChange={(e) => setPackagingType(e.target.value as 'MILK_POUCH' | 'GLASS_BOTTLE')}
            className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] rounded-lg bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4]"
          >
            <option value="GLASS_BOTTLE">{formatPackaging('GLASS_BOTTLE', lang)}</option>
            <option value="MILK_POUCH">{formatPackaging('MILK_POUCH', lang)}</option>
          </select>
          <select
            value={paymentPreference}
            onChange={(e) => setPaymentPreference(e.target.value as 'COD' | 'ONLINE_UPI')}
            className="px-3 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] rounded-lg bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4]"
          >
            <option value="COD">{formatPaymentMethod('COD', lang)}</option>
            <option value="ONLINE_UPI">{formatPaymentMethod('ONLINE_UPI', lang)}</option>
          </select>
          <VoiceField lang={lang} value={notes} onChangeText={setNotes}>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={tr(lang, 'टीप (उदा. सकाळी 6:30 वाजता)', 'नोट (जैसे सुबह 6:30)', 'Notes (e.g. morning 6:30)')}
              className="w-full px-3 pr-9 py-2 border border-[#D4CBB4] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg"
            />
          </VoiceField>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#163828] dark:bg-[#23543D] text-white rounded-lg font-medium hover:bg-[#1F4B36] dark:hover:bg-[#2B664A] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" /> {saving ? tr(lang, 'जतन होत आहे…', 'सहेजा जा रहा है…', 'Saving…') : tr(lang, 'ग्राहक जतन करा', 'ग्राहक सहेजें', 'Save Customer')}
          </button>
        </div>
      </form>

      {/* Bulk CSV / TXT List Upload */}
      <div className="bg-[#FBF8F0] dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-xl p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#161B18] dark:text-[#F0EDE4] flex items-center gap-2">
              <Upload className="w-4 h-4 text-[#163828] dark:text-[#8FD8B0]" />
              {tr(lang, 'ग्राहक यादी अपलोड करा (CSV / TXT)', 'ग्राहक सूची अपलोड करें (CSV / TXT)', 'Upload Customer List (CSV / TXT)')}
            </h2>
            <p className="text-[#4A544E] dark:text-[#B2BDB7] mt-0.5">
              {tr(
                lang,
                'Excel मधून CSV (UTF-8) सेव्ह करून अपलोड करा. मराठी किंवा इंग्रजी दोन्ही रकाने चालतील (नाव, मोबाईल, प्रकार, गाव, पत्ता, पिनकोड, उत्पादन, प्रमाण).',
                'Excel से CSV (UTF-8) सेव करके अपलोड करें। हिंदी/मराठी या अंग्रेज़ी कॉलम स्वीकार्य हैं।',
                'Save from Excel as CSV (UTF-8) and upload. Supports both Marathi and English headers.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadSample}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white dark:bg-[#0F1A14] border border-[#D4CBB4] dark:border-[#2A3F34] text-[#161B18] dark:text-[#F0EDE4] rounded-lg hover:bg-[#EFECE2] dark:hover:bg-[#1B2D24] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> {tr(lang, 'नमुना CSV डाउनलोड करा', 'नमूना CSV डाउनलोड करें', 'Download Sample CSV')}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            onChange={handleFileChange}
            className="text-xs text-[#4A544E] dark:text-[#B2BDB7] file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-[#163828] dark:file:bg-[#23543D] file:text-white file:text-xs file:font-medium file:cursor-pointer"
          />
          {uploadFileName && (
            <span className="text-[#4A544E] dark:text-[#B2BDB7] font-mono">{uploadFileName}</span>
          )}
        </div>

        {uploadPreview.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-[#E0D6BC] dark:border-[#24382E]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium text-[#161B18] dark:text-[#F0EDE4]">
                {tr(
                  lang,
                  `अपलोडसाठी तयार: एकूण ${uploadPreview.length} ग्राहक (नियमित: ${previewRegular}, रँडम: ${previewRandom})`,
                  `अपलोड हेतु तैयार: कुल ${uploadPreview.length} ग्राहक (नियमित: ${previewRegular}, रैंडम: ${previewRandom})`,
                  `Ready to upload: ${uploadPreview.length} rows (Regular: ${previewRegular}, Random: ${previewRandom})`
                )}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setUploadPreview([]);
                    setUploadFileName('');
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="px-3 py-1.5 border border-[#D4CBB4] dark:border-[#2A3F34] bg-white dark:bg-[#0F1A14] text-[#161B18] dark:text-[#F0EDE4] rounded-lg cursor-pointer"
                >
                  {tr(lang, 'रद्द करा', 'रद्द करें', 'Cancel')}
                </button>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={handleConfirmUpload}
                  className="px-4 py-1.5 bg-[#163828] dark:bg-[#23543D] text-white rounded-lg font-medium disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  {uploading
                    ? tr(lang, 'अपलोड सुरू आहे…', 'अपलोड हो रहा है…', 'Uploading…')
                    : tr(lang, 'ग्राहक यादी सेव्ह करा', 'ग्राहक सूची सहेजें', 'Save Customer List')}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto bg-white dark:bg-[#0F1A14] border border-[#E0D6BC] dark:border-[#24382E] rounded-lg max-h-56">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#EFECE2] dark:bg-[#1B2D24] border-b border-[#E0D6BC] dark:border-[#24382E] text-[#4A544E] dark:text-[#B2BDB7] sticky top-0">
                  <tr>
                    <th className="py-2 px-3">{tr(lang, 'नाव', 'नाम', 'Name')}</th>
                    <th className="py-2 px-3">{tr(lang, 'प्रकार', 'प्रकार', 'Type')}</th>
                    <th className="py-2 px-3">{tr(lang, 'गाव', 'गांव', 'Village')}</th>
                    <th className="py-2 px-3">{tr(lang, 'उत्पादन', 'उत्पाद', 'Product')}</th>
                    <th className="py-2 px-3 text-right">{tr(lang, 'प्रमाण', 'मात्रा', 'Qty')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE2] dark:divide-[#1E2F26]">
                  {uploadPreview.slice(0, 15).map((r, i) => (
                    <tr key={`${r.name}-${i}`}>
                      <td className="py-1.5 px-3 font-medium text-[#161B18] dark:text-[#F0EDE4]">{r.name}</td>
                      <td className="py-1.5 px-3 text-[#4A544E] dark:text-[#B2BDB7]">
                        {r.customerType === 'REGULAR'
                          ? tr(lang, 'नियमित', 'नियमित', 'Regular')
                          : tr(lang, 'रँडम', 'रैंडम', 'Random')}
                      </td>
                      <td className="py-1.5 px-3 text-[#4A544E] dark:text-[#B2BDB7]">{r.village} ({r.pincode})</td>
                      <td className="py-1.5 px-3 text-[#4A544E] dark:text-[#B2BDB7]">{r.preferredProductName}</td>
                      <td className="py-1.5 px-3 text-right font-mono tabular-nums text-[#161B18] dark:text-[#F0EDE4]">{r.dailyQty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Filters & Customers List */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="inline-flex p-1 bg-[#EFECE2] dark:bg-[#0F1A14] rounded-lg gap-1 overflow-x-auto no-scrollbar max-w-full">
            {([
              ['ALL', tr(lang, `सर्व (${customers.length})`, `सभी (${customers.length})`, `All (${customers.length})`)],
              ['REGULAR', tr(lang, `नियमित (${regularCount})`, `नियमित (${regularCount})`, `Regular (${regularCount})`)],
              ['RANDOM', tr(lang, `रँडम (${randomCount})`, `रैंडम (${randomCount})`, `Random (${randomCount})`)]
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
            className="px-3 py-2 bg-white dark:bg-[#0F1A14] border border-[#D4CBB4] dark:border-[#2A3F34] text-[#161B18] dark:text-[#F0EDE4] rounded-lg"
          >
            <option value="ALL">{tr(lang, 'सर्व गावे (डोंबिवली परिसर)', 'सभी गांव (डोंबिवली क्षेत्र)', 'All Villages')}</option>
            {DOMBIVLI_VILLAGES.filter((v) => v.id !== 'other').map((v) => {
              const label = lang === 'mr' ? v.nameMr : lang === 'hi' ? v.nameHi : v.nameEn;
              return (
                <option key={v.id} value={v.nameMr}>
                  {label}
                </option>
              );
            })}
          </select>

          <VoiceField lang={lang} value={search} onChangeText={setSearch} mode="replace" className="flex-1 min-w-[200px]">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr(lang, 'नाव, मोबाईल किंवा पिनकोड शोधा...', 'नाम, मोबाइल या पिनकोड खोजें...', 'Search name, phone, PIN...')}
              className="w-full px-3 pr-9 py-2 bg-white dark:bg-[#0F1A14] border border-[#D4CBB4] dark:border-[#2A3F34] text-[#161B18] dark:text-[#F0EDE4] rounded-lg"
            />
          </VoiceField>
        </div>

        <div className="overflow-x-auto bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-xl">
          {filteredCustomers.length === 0 ? (
            <p className="p-8 text-center text-xs text-[#6A746E] dark:text-[#8A9991]">
              {tr(
                lang,
                'अद्याप कोणतेही ग्राहक नोंदवलेले नाहीत. वरील फॉर्ममधून नियमित/रँडम ग्राहक जोडा किंवा CSV यादी अपलोड करा.',
                'अभी कोई ग्राहक दर्ज नहीं है। ऊपर फॉर्म से जोड़ें या CSV सूची अपलोड करें।',
                'No customers found. Add a Regular/Random customer above or upload a CSV list.'
              )}
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FBF8F0] dark:bg-[#1B2D24] border-b border-[#E0D6BC] dark:border-[#24382E] text-[#4A544E] dark:text-[#B2BDB7]">
                <tr>
                  <th className="py-2.5 px-4">{tr(lang, 'ग्राहक व मोबाईल', 'ग्राहक व मोबाइल', 'Customer & Phone')}</th>
                  <th className="py-2.5 px-4">{tr(lang, 'प्रकार', 'प्रकार', 'Type')}</th>
                  <th className="py-2.5 px-4">{tr(lang, 'गाव व पिनकोड', 'गांव व पिनकोड', 'Village & PIN')}</th>
                  <th className="py-2.5 px-4">{tr(lang, 'उत्पादन व पॅकिंग', 'उत्पाद व पैकिंग', 'Product & Packing')}</th>
                  <th className="py-2.5 px-4 text-right">{tr(lang, 'प्रमाण', 'मात्रा', 'Qty')}</th>
                  <th className="py-2.5 px-4 text-right">{tr(lang, 'बिलिंगमध्ये जमा', 'बिलिंग में जोड़ा', 'Added to Bill')}</th>
                  <th className="py-2.5 px-4 text-right">{tr(lang, 'कृती', 'कार्रवाई', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE2] dark:divide-[#1E2F26]">
                {filteredCustomers.map((c) => {
                  const matched = orders.filter(
                    (o) =>
                      o.deliveryStatus !== 'CANCELLED' &&
                      o.paymentStatus !== 'PAID' &&
                      o.paymentStatus !== 'COD_COLLECTED' &&
                      ((o.customerId && o.customerId === c.id) ||
                        (o.billingMode === 'ADD_TO_BILL' &&
                          o.customerName.trim().toLowerCase() === c.name.trim().toLowerCase()))
                  );
                  const total = matched.reduce((sum, o) => sum + (o.finalPayable || 0), 0);
                  const waUrl = c.phone
                    ? buildWhatsAppUrl(
                        c.phone,
                        buildCustomerStatementMessage(
                          { name: c.name, village: c.village, pincode: c.pincode },
                          matched,
                          total,
                          settings,
                          lang
                        )
                      )
                    : null;

                  return (
                    <tr key={c.id}>
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-[#161B18] dark:text-[#F0EDE4]">{c.name}</div>
                        <div className="font-mono text-[#6A746E] dark:text-[#8A9991]">{c.phone || '—'}</div>
                      </td>
                      <td className="py-2.5 px-4">
                        <button
                          type="button"
                          onClick={async () => {
                            const nextType: CustomerType = c.customerType === 'REGULAR' ? 'RANDOM' : 'REGULAR';
                            await onSaveCustomer({ ...c, customerType: nextType });
                            onFlash(
                              tr(
                                lang,
                                `${c.name} आता ${nextType === 'REGULAR' ? 'नियमित' : 'रँडम'} ग्राहक म्हणून बदलले.`,
                                `${c.name} को ${nextType === 'REGULAR' ? 'नियमित' : 'रैंडम'} ग्राहक में बदला गया।`,
                                `Moved ${c.name} to ${nextType}.`
                              )
                            );
                          }}
                          className={`px-2.5 py-1 rounded-md font-medium cursor-pointer whitespace-nowrap border ${
                            c.customerType === 'REGULAR'
                              ? 'bg-[#ECFDF5] dark:bg-[#112A1F] text-[#166534] dark:text-[#8FD8B0] border-[#A7F3D0] dark:border-[#1E563B]'
                              : 'bg-[#FFFBEB] dark:bg-[#2A2210] text-[#92400E] dark:text-[#E8C56C] border-[#FDE68A] dark:border-[#5A471E]'
                          }`}
                        >
                          {c.customerType === 'REGULAR'
                            ? tr(lang, 'नियमित', 'नियमित', 'Regular')
                            : tr(lang, 'रँडम', 'रैंडम', 'Random')}
                        </button>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="text-[#161B18] dark:text-[#F0EDE4]">{c.village}</div>
                        <div className="font-mono text-[#6A746E] dark:text-[#8A9991]">{c.pincode}</div>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="text-[#161B18] dark:text-[#F0EDE4]">{c.preferredProductName || '—'}</div>
                        <div className="text-[#6A746E] dark:text-[#8A9991]">{formatPackaging(c.packagingType, lang)} · {formatPaymentMethod(c.paymentPreference, lang)}</div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#161B18] dark:text-[#F0EDE4]">{c.dailyQty}</td>
                      <td className="py-2.5 px-4 text-right">
                        {matched.length > 0 ? (
                          <div>
                            <div className="font-mono font-semibold tabular-nums text-[#163828] dark:text-[#8FD8B0]">{formatINR(total)}</div>
                            <div className="text-[10px] text-[#6A746E] dark:text-[#8A9991]">{matched.length} {tr(lang, 'ऑर्डर्स', 'ऑर्डर', 'orders')}</div>
                          </div>
                        ) : (
                          <span className="font-mono text-[#6A746E] dark:text-[#8A9991]">₹0</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={tr(lang, 'WhatsApp वर बिल तपशील पाठवा', 'WhatsApp पर बिल विवरण भेजें', 'Send Bill Statement on WhatsApp')}
                              aria-label={tr(lang, `${c.name} यांना WhatsApp वर बिल पाठवा`, `${c.name} को WhatsApp पर बिल भेजें`, `Send WhatsApp bill to ${c.name}`)}
                              className="inline-flex items-center justify-center p-1.5 rounded-md bg-[#15803D] hover:bg-[#166534] text-white transition-colors"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteCustomer(c.id);
                              onFlash(tr(lang, `${c.name} हटवले.`, `${c.name} हटाया गया।`, `Deleted ${c.name}.`));
                            }}
                            className="text-[#991B1B] dark:text-[#FCA5A5] p-1 cursor-pointer"
                            aria-label={tr(lang, `${c.name} हटवा`, `${c.name} हटाएं`, `Delete ${c.name}`)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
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

