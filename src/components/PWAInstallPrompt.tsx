import React, { useEffect, useState } from 'react';
import { Download, MoreVertical, Share2, Smartphone, WifiOff, X } from 'lucide-react';
import { LangCode } from '../lib/types';
import { tr } from '../lib/i18n';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'gg_pwa_prompt_dismissed_at';
const DISMISS_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function isDismissedRecently(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    return Date.now() - Number(raw) < DISMISS_TTL_MS;
  } catch {
    return false;
  }
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));
    setIsMobile(/android|iphone|ipad|ipod|mobile/.test(ua));
    setDismissed(isDismissedRecently());

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    isMobile,
    dismissed,
    install,
    dismiss
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}

export const PWAInstallBanner: React.FC<{ lang: LangCode }> = ({ lang }) => {
  const { isInstallable, isInstalled, isIOS, isMobile, dismissed, install, dismiss } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Already running as installed app or user dismissed recently
  if (isInstalled || dismissed) return null;

  // Show immediately when browser fires beforeinstallprompt, or on mobile browsers for shortcut guidance
  const shouldShow = isInstallable || isIOS || isMobile;
  if (!shouldShow) return null;

  return (
    <>
      <div className="fixed bottom-[72px] md:bottom-5 left-3 right-3 md:left-auto md:right-5 md:w-[390px] z-40 no-print">
        <div className="bg-white/95 dark:bg-[#14211B]/95 backdrop-blur-md border border-[#C99A2E]/60 dark:border-[#C99A2E]/50 rounded-2xl p-3.5 shadow-xl flex items-center gap-3">
          <img
            src="/pwa-192x192.png"
            alt="Mauli Govardhan Goshala"
            className="w-11 h-11 rounded-xl object-cover border border-[#C99A2E]/70 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#163828] dark:text-[#ECF1EE] truncate">
              {tr(lang, 'माऊली गोवर्धन गोशाळा अॅप इंस्टॉल करा', 'माऊली गोवर्धन गोशाला ऐप इंस्टॉल करें', 'Install Mauli Govardhan Goshala')}
            </p>
            <p className="text-[11px] text-[#4A544E] dark:text-[#A9B7AF] line-clamp-2 leading-snug mt-0.5">
              {tr(
                lang,
                'होम स्क्रीनवर शॉर्टकट तयार करा — थेट १ टॅपमध्ये ऑर्डर करा!',
                'होम स्क्रीन पर शॉर्टकट बनाएं — 1 टैप में ऑर्डर करें!',
                'Create a home screen shortcut for 1-tap ordering!'
              )}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isInstallable ? (
              <button
                type="button"
                onClick={install}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#163828] dark:bg-[#C99A2E] text-white dark:text-[#10291D] text-xs font-semibold hover:opacity-95 active:scale-95 transition whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {tr(lang, 'इंस्टॉल', 'इंस्टॉल', 'Install')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowGuide(true)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#163828] dark:bg-[#C99A2E] text-white dark:text-[#10291D] text-xs font-semibold hover:opacity-95 active:scale-95 transition whitespace-nowrap cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5" />
                {tr(lang, 'शॉर्टकट', 'शॉर्टकट', 'Shortcut')}
              </button>
            )}
            <button
              type="button"
              onClick={dismiss}
              aria-label={tr(lang, 'बंद करा', 'बंद करें', 'Dismiss')}
              className="p-1.5 rounded-lg text-[#6A746E] dark:text-[#8FA197] hover:bg-[#EFECE2] dark:hover:bg-[#1F3329] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Step-by-step Create Shortcut / Install Guide Modal (for iOS Safari / WhatsApp in-app browser) */}
      {showGuide && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4 no-print">
          <div className="bg-white dark:bg-[#14211B] border border-[#E0D6BC] dark:border-[#24382E] rounded-t-3xl sm:rounded-2xl max-w-sm w-full p-6 space-y-4 pb-safe shadow-2xl">
            <div className="sm:hidden w-10 h-1.5 bg-[#D4CBB4] dark:bg-[#2F4A3D] rounded-full mx-auto -mt-2 mb-2" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="Mauli Govardhan Goshala"
                  className="w-10 h-10 rounded-xl border border-[#C99A2E]"
                />
                <h3 className="font-display text-lg font-semibold text-[#163828] dark:text-[#8FD8B0]">
                  {tr(lang, 'शॉर्टकट व अॅप इंस्टॉल करा', 'शॉर्टकट व ऐप इंस्टॉल करें', 'Add Shortcut & Install')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 text-[#4A544E] dark:text-[#B4C2BA] cursor-pointer"
                aria-label={tr(lang, 'बंद करा', 'बंद करें', 'Close')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-xs text-[#4A544E] dark:text-[#BAC7C0] space-y-3 leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-semibold text-[#163828] dark:text-[#E8C56C]">1.</span>
                  <span>
                    {tr(lang, 'Safari मधील खालच्या ', 'Safari के नीचे ', 'Tap the ')}
                    <strong className="inline-flex items-center gap-1 text-[#161B18] dark:text-white">
                      <Share2 className="w-3.5 h-3.5" /> Share
                    </strong>
                    {tr(lang, ' बटनावर टॅप करा.', ' बटन पर टैप करें।', ' button in Safari.')}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-semibold text-[#163828] dark:text-[#E8C56C]">2.</span>
                  <span>
                    {tr(
                      lang,
                      'खाली स्क्रोल करून "Add to Home Screen" निवडा.',
                      'नीचे स्क्रॉल कर "Add to Home Screen" चुनें।',
                      'Scroll down and tap "Add to Home Screen".'
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-semibold text-[#163828] dark:text-[#E8C56C]">3.</span>
                  <span>
                    {tr(
                      lang,
                      'उजवीकडील "Add" वर क्लिक करा — तुमच्या होम स्क्रीनवर माऊली गोवर्धन गोशाळा अॅप दिसेल!',
                      '"Add" दबाएं — आपकी होम स्क्रीन पर ऐप जुड़ जाएगा!',
                      'Tap "Add" — Mauli Govardhan Goshala appears on your home screen!'
                    )}
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="text-xs text-[#4A544E] dark:text-[#BAC7C0] space-y-3 leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-semibold text-[#163828] dark:text-[#E8C56C]">1.</span>
                  <span>
                    {tr(lang, 'ब्राउझरच्या उजव्या कोपऱ्यातील ', 'ब्राउज़र के ऊपर दाएं कोने में ', 'Tap the ')}
                    <strong className="inline-flex items-center gap-0.5 text-[#161B18] dark:text-white">
                      <MoreVertical className="w-3.5 h-3.5" /> ३ डॉट्स
                    </strong>
                    {tr(lang, ' वर टॅप करा.', ' पर टैप करें।', ' menu icon.')}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-semibold text-[#163828] dark:text-[#E8C56C]">2.</span>
                  <span>
                    {tr(
                      lang,
                      '"Install app" किंवा "Add to Home screen" हा पर्याय निवडा.',
                      '"Install app" या "Add to Home screen" चुनें।',
                      'Select "Install app" or "Add to Home screen".'
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-semibold text-[#163828] dark:text-[#E8C56C]">3.</span>
                  <span>
                    {tr(
                      lang,
                      'जर WhatsApp मधून लिंक उघडली असेल तर आधी "Open in Chrome" निवडा.',
                      'अगर लिंक WhatsApp में खुली है तो पहले "Open in Chrome" चुनें।',
                      'If opened inside WhatsApp, tap "Open in Chrome" first for instant install.'
                    )}
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-[#163828] dark:bg-[#224738] text-white text-sm font-medium cursor-pointer"
            >
              {tr(lang, 'समजले, बंद करा', 'समझ गया, बंद करें', 'Got it, Close')}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const PWAInstallHeaderButton: React.FC<{ lang: LangCode; compact?: boolean }> = ({ lang, compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOS, setShowIOS] = useState(false);

  if (isInstalled) return null;
  if (!isInstallable && !isIOS) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => (isInstallable ? install() : setShowIOS(true))}
        className={`inline-flex items-center gap-1 rounded bg-[#15803D] text-white font-semibold hover:bg-[#166534] transition-colors whitespace-nowrap cursor-pointer ${
          compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1 text-[11px]'
        }`}
      >
        <Download className="w-3 h-3" />
        <span>{tr(lang, 'अॅप इंस्टॉल', 'ऐप इंस्टॉल', 'Install App')}</span>
      </button>
      {showIOS && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#14211B] rounded-2xl max-w-xs w-full p-5 space-y-3 text-xs text-[#4A544E] dark:text-[#BAC7C0]">
            <p className="font-semibold text-sm text-[#163828] dark:text-[#8FD8B0]">
              {tr(lang, 'iPhone / iPad वर अॅप जोडा', 'iPhone / iPad पर ऐप जोड़ें', 'Install on iPhone / iPad')}
            </p>
            <p>
              {tr(
                lang,
                'Safari मध्ये Share → Add to Home Screen निवडा.',
                'Safari में Share → Add to Home Screen चुनें।',
                'In Safari, tap Share → Add to Home Screen.'
              )}
            </p>
            <button
              type="button"
              onClick={() => setShowIOS(false)}
              className="w-full py-2 rounded-lg bg-[#163828] text-white font-medium cursor-pointer"
            >
              {tr(lang, 'बंद करा', 'बंद करें', 'Close')}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC<{ lang: LangCode }> = ({ lang }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#92400E] text-white text-xs font-medium shadow-lg no-print">
      <WifiOff className="w-3.5 h-3.5" />
      <span>{tr(lang, 'ऑफलाइन मोड — जतन केलेली माहिती दिसत आहे.', 'ऑफ़लाइन मोड — सहेजा डेटा दिख रहा है।', 'Offline mode — showing saved data.')}</span>
    </div>
  );
};
