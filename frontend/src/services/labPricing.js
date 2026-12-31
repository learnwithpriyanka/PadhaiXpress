import { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';

// One Lab Workbook price everywhere: book list, cart, checkout and the
// backend payment all use these admin-configured settings
// (GET /api/lab-pricing/settings). Defaults equal the old hardcoded
// values, so nothing changes until admin edits rates.
export const DEFAULT_LAB_SETTINGS = {
  single_multiplier: 1.30,
  double_multiplier: 0.75,
  binding_charge: 70,
  delivery_charge: 40,
  free_delivery_threshold: 700,
  processing_charge: 8,
  tax_rate_percent: 4,
  // Global Lab Workbook discount %. Code default 0 so nothing changes
  // until migration 010 runs (it sets 10) or admin edits it.
  discount_percent: 0,
  // Master ON/OFF switch (migration 011). Default true so the %
  // above behaves as before until admin turns discount OFF.
  discount_enabled: true,
  // Max discount across all books, computed server-side for the home
  // banner. null = not loaded yet, banner falls back to global %.
  max_discount_percent: null,
  // Home Special Offer banner (migration 012), admin-controlled.
  offer_banner_enabled: true,
  offer_title: 'New Year Special Offer',
  offer_coupon_code: '',
  printer_single_rate: 0.85,
  printer_double_rate: 0.43,
  printer_book_charge: 53,
};

const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8080' : '');
let cache = null;
let inflight = null;

export async function fetchLabSettings() {
  if (cache) return cache;
  if (!inflight) {
    inflight = (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch(`${API_URL}/api/lab-pricing/settings`, {
          headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {},
        });
        const data = await res.json().catch(() => ({}));
        cache = { ...DEFAULT_LAB_SETTINGS, ...(data.settings || {}) };
      } catch {
        cache = { ...DEFAULT_LAB_SETTINGS };
      }
      return cache;
    })();
  }
  return inflight;
}

export function clearLabSettingsCache() { cache = null; inflight = null; }

// React hook: starts with defaults, updates when settings load.
export function useLabPricing() {
  const [settings, setSettings] = useState(cache || DEFAULT_LAB_SETTINGS);
  useEffect(() => { let live = true; fetchLabSettings().then((s) => { if (live) setSettings(s); }); return () => { live = false; }; }, []);
  return settings;
}

// Discount % for one book: per-book override (products.discount_percent)
// wins when set; empty/null means the global Lab Pricing discount.
// 0 = no discount. Clamped 0-100.
export function labDiscountPercent(product, settings = DEFAULT_LAB_SETTINGS) {
  // Master switch OFF = no discount anywhere (global or per-book).
  if (settings.discount_enabled === false) return 0;
  const raw = product?.discount_percent;
  const v = raw === null || raw === undefined || raw === ''
    ? Number(settings.discount_percent) || 0
    : Number(raw) || 0;
  return Math.min(100, Math.max(0, v));
}

// Price before discount (shown struck through). `product` has
// per_page_price + pages.
export function labBookOriginalPrice(product, pageType, settings = DEFAULT_LAB_SETTINGS) {
  const base = (Number(product?.per_page_price) || 0) * (Number(product?.pages) || 0);
  const price = pageType === 'single'
    ? base * Number(settings.single_multiplier) + Number(settings.binding_charge)
    : base * Number(settings.double_multiplier) + Number(settings.binding_charge);
  return Number(price.toFixed(2));
}

// Price the customer actually pays — discount applied. Book list, cart,
// checkout and backend payment all use this, so shown = charged.
export function labBookPrice(product, pageType, settings = DEFAULT_LAB_SETTINGS) {
  const original = labBookOriginalPrice(product, pageType, settings);
  const pct = labDiscountPercent(product, settings);
  return Number((original * (1 - pct / 100)).toFixed(2));
}

export function labDeliveryCharge(subtotal, settings = DEFAULT_LAB_SETTINGS) {
  return subtotal > Number(settings.free_delivery_threshold) ? 0 : Number(settings.delivery_charge);
}

// Printer payout for one book (staff only; rates never sent to customers).
export function labPrinterCost(pages, pageType, settings = DEFAULT_LAB_SETTINGS) {
  const isSingle = String(pageType || '').toLowerCase().includes('single');
  const rate = isSingle ? Number(settings.printer_single_rate) : Number(settings.printer_double_rate);
  return (Number(pages) || 0) * rate + Number(settings.printer_book_charge);
}
