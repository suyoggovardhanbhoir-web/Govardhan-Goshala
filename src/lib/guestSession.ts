import { BottleReturn, InvoiceRecord, OrderRecord, SubscriptionRecord } from './types';

const GUEST_ID_KEY = 'gg_guest_id';
const GUEST_ORDERS_KEY = 'gg_guest_orders';
const GUEST_INVOICES_KEY = 'gg_guest_invoices';
const GUEST_SUBS_KEY = 'gg_guest_subscriptions';
const GUEST_RETURNS_KEY = 'gg_guest_returns';
const GUEST_WISHLIST_KEY = 'gg_guest_wishlist';

export function getOrCreateGuestId(): string {
  try {
    const existing = window.localStorage.getItem(GUEST_ID_KEY);
    if (existing && /^guest-[a-zA-Z0-9_-]+$/.test(existing)) {
      return existing;
    }
    const created = `guest-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    window.localStorage.setItem(GUEST_ID_KEY, created);
    return created;
  } catch {
    return `guest-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function loadGuestOrders(): OrderRecord[] {
  return readJson<OrderRecord[]>(GUEST_ORDERS_KEY, []);
}

export function saveGuestOrder(order: OrderRecord, invoice?: InvoiceRecord): void {
  const existing = loadGuestOrders().filter((o) => o.id !== order.id);
  writeJson(GUEST_ORDERS_KEY, [order, ...existing].slice(0, 50));
  if (invoice) {
    const existingInv = loadGuestInvoices().filter((i) => i.id !== invoice.id);
    writeJson(GUEST_INVOICES_KEY, [invoice, ...existingInv].slice(0, 50));
  }
}

export function loadGuestInvoices(): InvoiceRecord[] {
  return readJson<InvoiceRecord[]>(GUEST_INVOICES_KEY, []);
}

export function loadGuestSubscriptions(): SubscriptionRecord[] {
  return readJson<SubscriptionRecord[]>(GUEST_SUBS_KEY, []);
}

export function saveGuestSubscription(sub: SubscriptionRecord): void {
  const existing = loadGuestSubscriptions().filter((s) => s.id !== sub.id);
  writeJson(GUEST_SUBS_KEY, [sub, ...existing].slice(0, 50));
}

export function loadGuestReturns(): BottleReturn[] {
  return readJson<BottleReturn[]>(GUEST_RETURNS_KEY, []);
}

export function saveGuestReturn(ret: BottleReturn): void {
  const existing = loadGuestReturns().filter((r) => r.id !== ret.id);
  writeJson(GUEST_RETURNS_KEY, [ret, ...existing].slice(0, 50));
}

export function loadGuestWishlist(): string[] {
  return readJson<string[]>(GUEST_WISHLIST_KEY, []);
}

export function saveGuestWishlist(ids: string[]): void {
  writeJson(GUEST_WISHLIST_KEY, ids.slice(0, 100));
}

const GUEST_RANDOM_CUSTOMERS_KEY = 'gg_random_customers';

export interface LocalRandomCustomer {
  id: string;
  name: string;
  phone?: string;
  village: string;
  pincode: string;
  customerType: 'RANDOM';
}

export function loadLocalRandomCustomers(): LocalRandomCustomer[] {
  return readJson<LocalRandomCustomer[]>(GUEST_RANDOM_CUSTOMERS_KEY, []);
}

export function saveLocalRandomCustomer(name: string, village: string, pincode: string, phone?: string): void {
  const cleanName = name.trim().slice(0, 120);
  if (!cleanName) return;
  const prevMatch = loadLocalRandomCustomers().find(
    (c) => c.name.toLowerCase() === cleanName.toLowerCase()
  );
  const existing = loadLocalRandomCustomers().filter(
    (c) => c.name.toLowerCase() !== cleanName.toLowerCase()
  );
  const cleanPhone = (phone || prevMatch?.phone || '').trim().slice(0, 24);
  const entry: LocalRandomCustomer = {
    id: `local-${Date.now()}`,
    name: cleanName,
    ...(cleanPhone ? { phone: cleanPhone } : {}),
    village: village.trim().slice(0, 100),
    pincode: pincode.trim().slice(0, 10),
    customerType: 'RANDOM'
  };
  writeJson(GUEST_RANDOM_CUSTOMERS_KEY, [entry, ...existing].slice(0, 50));
}

