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

// Base price of one workbook. `product` has per_page_price + pages.
export function labBookPrice(product, pageType, settings = DEFAULT_LAB_SETTINGS) {
  const base = (Number(product?.per_page_price) || 0) * (Number(product?.pages) || 0);
  const price = pageType === 'single'
    ? base * Number(settings.single_multiplier) + Number(settings.binding_charge)
    : base * Number(settings.double_multiplier) + Number(settings.binding_charge);
  return Number(price.toFixed(2));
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
