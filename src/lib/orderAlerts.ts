import { LangCode, OrderRecord } from './types';
import { formatINR } from './i18n';

const SEEN_STORAGE_KEY = 'gg_admin_seen_order_ids';
const SOUND_STORAGE_KEY = 'gg_admin_order_sound_enabled';
const MAX_SEEN_IDS = 300;

export function loadSeenOrderIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(SEEN_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((x): x is string => typeof x === 'string'));
    }
  } catch {
    // ignore storage errors
  }
  return new Set();
}

export function saveSeenOrderIds(ids: Set<string>): void {
  try {
    const arr = Array.from(ids).slice(-MAX_SEEN_IDS);
    window.localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(arr));
  } catch {
    // ignore storage errors
  }
}

export function hasInitializedSeenOrders(): boolean {
  try {
    return window.localStorage.getItem(SEEN_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

export function loadAlertSoundEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(SOUND_STORAGE_KEY);
    if (raw === '0') return false;
    return true;
  } catch {
    return true;
  }
}

export function saveAlertSoundEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

/**
 * Plays a pleasant two-tone bell chime using Web Audio API.
 * Safe no-op if browser blocks autoplay or AudioContext is unavailable.
 */
export function playNewOrderChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const notes = [
      { freq: 880, start: 0, dur: 0.16, gain: 0.16 },
      { freq: 1174.66, start: 0.14, dur: 0.28, gain: 0.18 },
      { freq: 1318.51, start: 0.30, dur: 0.32, gain: 0.12 }
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(n.gain, now + n.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // ignore audio errors
  }
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function showBrowserOrderNotification(
  order: OrderRecord,
  resolvedPhone: string,
  lang: LangCode,
  onClick?: () => void
): void {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return;
  if (Notification.permission !== 'granted') return;
  try {
    const title = lang === 'en'
      ? `New Order: ${order.orderNumber}`
      : lang === 'hi'
      ? `नया ऑर्डर: ${order.orderNumber}`
      : `नवीन ऑर्डर आली: ${order.orderNumber}`;
    const phonePart = resolvedPhone ? ` · ${resolvedPhone}` : '';
    const body = `${order.customerName}${phonePart}\n${formatINR(order.finalPayable)} — ${order.itemSummary}`;
    const n = new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: `gg-order-${order.id}`,
      requireInteraction: true
    });
    n.onclick = () => {
      try {
        window.focus();
        onClick?.();
        n.close();
      } catch {
        // ignore
      }
    };
  } catch {
    // Some mobile browsers require ServiceWorkerRegistration.showNotification
    try {
      navigator.serviceWorker?.ready.then((reg) => {
        reg.showNotification(
          lang === 'en' ? `New Order: ${order.orderNumber}` : `नवीन ऑर्डर आली: ${order.orderNumber}`,
          {
            body: `${order.customerName}${resolvedPhone ? ` · ${resolvedPhone}` : ''} — ${formatINR(order.finalPayable)}`,
            icon: '/pwa-192x192.png',
            tag: `gg-order-${order.id}`
          }
        ).catch(() => {});
      }).catch(() => {});
    } catch {
      // ignore
    }
  }
}
