import React, { useState } from 'react';
import { Heart, LogOut, MapPin, Plus, Trash2, X } from 'lucide-react';
import { CustomerAddress, LangCode, Product, ServiceablePincode } from '../lib/types';
import { DOMBIVLI_VILLAGES } from '../lib/defaults';
import { formatINR, getLocalizedName, tr, TRANSLATIONS } from '../lib/i18n';

interface Props {
  open: boolean;
  onClose: () => void;
  lang: LangCode;
  user: { uid: string; email: string | null; displayName: string | null } | null;
  addresses: CustomerAddress[];
  pincodes: ServiceablePincode[];
  wishlistProducts: Product[];
  onSaveAddress: (addr: CustomerAddress) => Promise<void>;
  onDeleteAddress: (id: string) => Promise<void>;
  onRemoveWishlist: (productId: string) => void;
  onSignOut: () => Promise<void>;
}

export const AccountModal: React.FC<Props> = ({
  open,
  onClose,
  lang,
  user,
  addresses,
  pincodes,
  wishlistProducts,
  onSaveAddress,
  onDeleteAddress,
  onRemoveWishlist,
  onSignOut
}) => {
  const t = TRANSLATIONS[lang];
  const [label, setLabel] = useState('घर');
  const [recipientName, setRecipientName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [selectedVillageId, setSelectedVillageId] = useState('dombivli-east');
  const [city, setCity] = useState('डोंबिवली पूर्व');
  const [district, setDistrict] = useState('Thane');
  const [pincode, setPincode] = useState('421201');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!open || !user) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const cleanPin = pincode.trim();
    const isInPincodes = pincodes.some((p) => p.active && p.pincode === cleanPin && p.state === 'Maharashtra');
    const isDombivliVillage = DOMBIVLI_VILLAGES.some((v) => v.pincode && v.pincode === cleanPin);
    if (!isInPincodes && !isDombivliVillage) {
      setMsg({
        ok: false,
        text: tr(
          lang,
          `पिनकोड ${cleanPin} सध्या सुरू नाही. कृपया डोंबिवली परिसरातील गाव निवडा किंवा 421201, 421202, 421204, 421301 वापरा.`,
          `पिनकोड ${cleanPin} अभी सक्रिय नहीं है। कृपया डोंबिवली क्षेत्र का गांव चुनें या 421201, 421202, 421204, 421301 चुनें।`,
          `PIN ${cleanPin} is not currently enabled. Choose a Dombivli nearby village or try 421201, 421202, 421204, 421301.`
        )
      });
      return;
    }
    await onSaveAddress({
      id: `addr-${Date.now()}`,
      userId: user.uid,
      label: label.trim() || tr(lang, 'घर', 'घर', 'Home'),
      recipientName: recipientName.trim() || user.displayName || tr(lang, 'ग्राहक', 'ग्राहक', 'Customer'),
      phone: phone.trim(),
      line1: line1.trim(),
      city: city.trim(),
      district: district.trim(),
      state: 'Maharashtra',
      pincode: pincode.trim(),
      isDefault: addresses.length === 0,
      createdAt: new Date().toISOString()
    });
    setLine1('');
    setMsg({
      ok: true,
      text: tr(lang, 'महाराष्ट्र डिलिव्हरी पत्ता जतन केला.', 'महाराष्ट्र डिलीवरी पता सहेजा गया।', 'Maharashtra delivery address saved.')
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4">
      <div className="bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-t-3xl sm:rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-6 pb-safe">
        <div className="sm:hidden w-10 h-1.5 bg-[#D4CBB4] dark:bg-[#2F4A3D] rounded-full mx-auto -mt-2 mb-2" />
        <div className="flex items-start justify-between border-b border-[#E0D6BC] dark:border-[#24382E] pb-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#163828] dark:text-[#8FD8B0]">
              {tr(lang, 'माझे खाते, पत्ते आणि विशलिस्ट', 'मेरा खाता, पते और विशलिस्ट', 'My Account, Addresses & Wishlist')}
            </h2>
            <p className="text-xs text-[#6A746E] dark:text-[#8FA197] mt-0.5">{user.displayName} · {user.email}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                onClose();
                await onSignOut();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#2E1313] border border-[#FECACA] dark:border-[#6B2121] rounded-lg hover:bg-[#FEE2E2] dark:hover:bg-[#3B1919] transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t.signOut}</span>
            </button>
            <button onClick={onClose} className="p-1.5 text-[#4A544E] dark:text-[#B4C2BA] hover:text-[#161B18] dark:hover:text-white cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Saved Wishlist */}
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#161B18] dark:text-[#ECF1EE]">
            <Heart className="w-4 h-4 text-[#991B1B] dark:text-[#FCA5A5]" />
            <span>{tr(lang, `जतन केलेली विशलिस्ट (${wishlistProducts.length})`, `सहेजी गई विशलिस्ट (${wishlistProducts.length})`, `Saved Wishlist (${wishlistProducts.length})`)}</span>
          </div>
          {wishlistProducts.length === 0 ? (
            <p className="text-xs text-[#6A746E] dark:text-[#8FA197]">
              {tr(lang, 'कोणत्याही उत्पादनावरील हार्ट चिन्हावर क्लिक करून येथे जतन करा.', 'किसी भी उत्पाद पर दिल चिह्न दबाकर यहाँ सहेजें।', 'Tap the heart icon on any dairy product to save it here.')}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {wishlistProducts.map((p) => (
                <div key={p.id} className="flex items-center justify-between p-3 bg-[#FBF8F0] dark:bg-[#192921] border border-[#E0D6BC] dark:border-[#24382E] rounded-xl text-xs">
                  <div>
                    <p className="font-semibold text-[#161B18] dark:text-[#ECF1EE]">{getLocalizedName(p, lang)}</p>
                    <p className="font-mono text-[#4A544E] dark:text-[#B4C2BA]">
                      {formatINR(p.oneTimePrice)} / {formatINR(p.subscriptionPrice)} ({t.subscription})
                    </p>
                  </div>
                  <button onClick={() => onRemoveWishlist(p.id)} className="text-[#991B1B] dark:text-[#FCA5A5] hover:underline cursor-pointer">
                    {tr(lang, 'काढा', 'हटाएं', 'Remove')}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Multiple Maharashtra Addresses */}
        <section className="space-y-3 pt-4 border-t border-[#E0D6BC] dark:border-[#24382E]">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#161B18] dark:text-[#ECF1EE]">
            <MapPin className="w-4 h-4 text-[#163828] dark:text-[#8FD8B0]" />
            <span>{tr(lang, 'डिलिव्हरी पत्ते (फक्त महाराष्ट्र)', 'डिलीवरी पते (केवल महाराष्ट्र)', 'Delivery Addresses (Maharashtra Only)')}</span>
          </div>

          {addresses.map((a) => (
            <div key={a.id} className="flex items-start justify-between p-3 border border-[#E0D6BC] dark:border-[#24382E] rounded-xl text-xs">
              <div>
                <p className="font-semibold text-[#161B18] dark:text-[#ECF1EE]">{a.label} · {a.recipientName}</p>
                <p className="text-[#4A544E] dark:text-[#B4C2BA]">{a.line1}, {a.city}, {a.district}, {t.stateMaharashtra} – {a.pincode}</p>
                <p className="text-[#6A746E] dark:text-[#8FA197] font-mono">{a.phone}</p>
              </div>
              <button onClick={() => onDeleteAddress(a.id)} className="p-1 text-[#991B1B] dark:text-[#FCA5A5] cursor-pointer">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}

          <form onSubmit={handleAdd} className="space-y-3 bg-[#F8F8F6] dark:bg-[#192921] p-4 rounded-xl border border-[#E0D6BC] dark:border-[#24382E] text-xs">
            <p className="font-medium text-[#161B18] dark:text-[#ECF1EE]">{tr(lang, 'नवीन डिलिव्हरी पत्ता जोडा', 'नया डिलीवरी पता जोड़ें', 'Add New Delivery Address')}</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={tr(lang, 'प्रकार (घर / ऑफिस)', 'प्रकार (घर / ऑफिस)', 'Label (Home/Office)')} className="px-2.5 py-2 border border-[#D4CBB4] dark:border-[#2E483C] rounded-lg bg-white dark:bg-[#0F1914] text-[#161B18] dark:text-[#ECF1EE]" />
              <input value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder={tr(lang, 'प्राप्तकर्त्याचे नाव', 'प्राप्तकर्ता का नाम', 'Recipient Name')} className="px-2.5 py-2 border border-[#D4CBB4] dark:border-[#2E483C] rounded-lg bg-white dark:bg-[#0F1914] text-[#161B18] dark:text-[#ECF1EE]" required />
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t.phone} className="px-2.5 py-2 border border-[#D4CBB4] dark:border-[#2E483C] rounded-lg bg-white dark:bg-[#0F1914] text-[#161B18] dark:text-[#ECF1EE]" required />
            </div>
            <input value={line1} onChange={(e) => setLine1(e.target.value)} placeholder={tr(lang, 'फ्लॅट, सोसायटी, रस्ता', 'फ्लैट, सोसायटी, सड़क', 'Flat, Society, Road')} className="w-full px-2.5 py-2 border border-[#D4CBB4] dark:border-[#2E483C] rounded-lg bg-white dark:bg-[#0F1914] text-[#161B18] dark:text-[#ECF1EE]" required />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <select
                value={selectedVillageId}
                onChange={(e) => {
                  const vid = e.target.value;
                  setSelectedVillageId(vid);
                  const found = DOMBIVLI_VILLAGES.find((v) => v.id === vid);
                  if (found) {
                    setCity(lang === 'mr' ? found.nameMr : lang === 'hi' ? found.nameHi : found.nameEn);
                    setDistrict(found.district);
                    if (found.pincode) setPincode(found.pincode);
                  }
                }}
                aria-label={tr(lang, 'डोंबिवली परिसरातील गाव निवडा', 'डोंबिवली क्षेत्र का गांव चुनें', 'Select Village / Area')}
                className="px-2.5 py-2 border border-[#D4CBB4] dark:border-[#2E483C] rounded-lg bg-white dark:bg-[#0F1914] text-[#161B18] dark:text-[#ECF1EE]"
              >
                {DOMBIVLI_VILLAGES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {lang === 'mr' ? v.nameMr : lang === 'hi' ? v.nameHi : v.nameEn}
                  </option>
                ))}
              </select>
              <input value={city} onChange={(e) => setCity(e.target.value)} placeholder={tr(lang, 'गाव / परिसर', 'गांव / क्षेत्र', 'Village / Area')} className="px-2.5 py-2 border border-[#D4CBB4] dark:border-[#2E483C] rounded-lg bg-white dark:bg-[#0F1914] text-[#161B18] dark:text-[#ECF1EE]" required />
              <input value={pincode} onChange={(e) => setPincode(e.target.value)} placeholder={t.pincode} className="px-2.5 py-2 border border-[#D4CBB4] dark:border-[#2E483C] rounded-lg bg-white dark:bg-[#0F1914] text-[#161B18] dark:text-[#ECF1EE] font-mono" required />
            </div>
            {msg && <p className={msg.ok ? 'text-[#166534] dark:text-[#6EE7B7]' : 'text-[#991B1B] dark:text-[#FCA5A5]'}>{msg.text}</p>}
            <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#163828] dark:bg-[#224738] text-white rounded-lg cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> {tr(lang, 'पत्ता जतन करा', 'पता सहेजें', 'Save Address')}
            </button>
          </form>
        </section>

        <p className="text-[11px] text-[#6A746E] dark:text-[#8FA197] pt-2 border-t border-[#E0D6BC] dark:border-[#24382E]">
          {tr(
            lang,
            'टीप: मोबाईल OTP लॉगिनसाठी Firebase Console मध्ये Phone Authentication सुरू करणे आवश्यक आहे. Google साइन इन लगेच वापरण्यासाठी सुरू आहे.',
            'नोट: मोबाइल OTP लॉगिन के लिए Firebase Console में Phone Authentication सक्षम करना आवश्यक है। Google साइन इन तुरंत उपलब्ध है।',
            'Note: Firebase Mobile OTP Login requires enabling Phone Authentication in Firebase Console (Authentication → Sign-in method → Phone). Google Sign-In is already active for immediate use.'
          )}
        </p>
      </div>
    </div>
  );
};
