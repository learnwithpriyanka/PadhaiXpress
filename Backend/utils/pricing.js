// Server-side pricing. This MUST match the frontend's formula exactly
// (frontend/src/orderdetails/OrderdetailPage.jsx and
// frontend/src/cartcomponent/ShoppingCart.jsx `calculateItemBasePrice`,
// and the coupon rules in OrderdetailPage.jsx `handleApplyCoupon`).
// Prices are computed here from product rows fetched with the
// service-role client. The browser never sends an amount — it only
// picks products, quantities and a page type; every rupee is derived
// from server-side data.
//
// All money here is in rupees (floats, as in the frontend); callers
// convert to paise with Math.round(total * 100) exactly once, at the
// point a Razorpay order is created.

const FREE_DELIVERY_ABOVE = 700;
const DELIVERY_CHARGE = 40;
const PROCESSING_CHARGE = 8;
const TAX_RATE = 0.04;

// Admin-configurable Lab Workbook pricing (lab_pricing_settings table,
// migration 006). Defaults equal the previously hardcoded values.
const DEFAULT_LAB_SETTINGS = {
  single_multiplier: 1.30,
  double_multiplier: 0.75,
  binding_charge: 70,
  delivery_charge: 40,
  free_delivery_threshold: 700,
  processing_charge: 8,
  tax_rate_percent: 4,
  discount_percent: 0, // migration 010 sets 10; 0 until then
  discount_enabled: true, // migration 011; master ON/OFF switch
  offer_banner_enabled: true, // migration 012; home Special Offer banner
  offer_title: 'New Year Special Offer',
  offer_coupon_code: '', // khaali = banner me coupon nahi dikhega
  printer_single_rate: 0.85,
  printer_double_rate: 0.43,
  printer_book_charge: 53,
};

let settingsCache = { value: null, at: 0 };
// Load settings from Supabase (service-role client), cached 30s.
// Falls back to defaults if the table does not exist yet.
async function loadLabSettings(supabase) {
  if (settingsCache.value && Date.now() - settingsCache.at < 30000) return settingsCache.value;
  let settings = { ...DEFAULT_LAB_SETTINGS };
  let configured = false;
  if (supabase) {
    try {
      const { data, error } = await supabase.from('lab_pricing_settings').select('*').eq('id', 1).maybeSingle();
      if (!error && data) { settings = { ...DEFAULT_LAB_SETTINGS, ...data }; configured = true; }
    } catch { /* defaults */ }
  }
  const result = { settings, configured };
  settingsCache = { value: result, at: Date.now() };
  return result;
}
function clearLabSettingsCache() { settingsCache = { value: null, at: 0 }; }

function round2(n) {
  return Math.round(n * 100) / 100;
}

// Base price of one printed unit, in rupees. `product` is a row from
// the Supabase `products` table ({ per_page_price, pages }).
// Single side costs 30% more than the double-side base, double side
// costs 25% less, plus a flat Rs 70 binding charge — exactly as the
// frontend computes it. Rounded to 2 decimals per unit, as there.
function labDiscountPercent(product, settings = DEFAULT_LAB_SETTINGS) {
  if (settings.discount_enabled === false) return 0;
  const raw = product?.discount_percent;
  const v = raw === null || raw === undefined || raw === ''
    ? Number(settings.discount_percent) || 0
    : Number(raw) || 0;
  return Math.min(100, Math.max(0, v));
}

// Maximum discount actually available on any Lab Workbook, for the
// home Special Offer banner ("Up to X% OFF"). Computed from each
// book's effective discount (per-book override wins, blank = global),
// so the banner percent is never higher than a real book's discount.
// No products yet = the global discount. Master switch OFF = 0.
function maxDiscountPercent(settings = DEFAULT_LAB_SETTINGS, products = []) {
  if (settings.discount_enabled === false) return 0;
  const global = Math.min(100, Math.max(0, Number(settings.discount_percent) || 0));
  if (!Array.isArray(products) || products.length === 0) return global;
  return products.reduce((max, product) => Math.max(max, labDiscountPercent(product, settings)), 0);
}

function calculateItemBasePrice(product, pageType, settings = DEFAULT_LAB_SETTINGS) {
  const perPagePrice = Number(product?.per_page_price) || 0;
  const pages = Number(product?.pages) || 0;
  const doublePrice = perPagePrice * pages;
  const basePrice =
    pageType === 'single'
      ? doublePrice * Number(settings.single_multiplier) + Number(settings.binding_charge)
      : doublePrice * Number(settings.double_multiplier) + Number(settings.binding_charge);
  const pct = labDiscountPercent(product, settings);
  return round2(round2(basePrice) * (1 - pct / 100));
}

// Discount in rupees for a coupon row applied to a subtotal (rupees).
// Mirrors the frontend: percent -> round(subtotal * value / 100),
// anything else -> flat round(value). Never exceeds the subtotal.
function calculateCouponDiscount(coupon, subtotal) {
  if (!coupon) return 0;
  let discount = 0;
  if (coupon.discount_type === 'percent') {
    discount = Math.round((subtotal * Number(coupon.discount_value || 0)) / 100);
  } else {
    discount = Math.round(Number(coupon.discount_value || 0));
  }
  return Math.min(Math.max(0, discount), subtotal);
}

// Full order pricing in rupees.
// items: [{ unitPrice (rupees, per unit), quantity }]
// coupon: a row from the Supabase `coupons` table, or null.
// Returns { subtotal, discount, delivery, processing, tax, total }.
// Delivery is free above Rs 700 of subtotal (before discount); the
// processing fee is a flat Rs 8; GST is 4% of the subtotal.
function priceOrder(items, coupon, settings = DEFAULT_LAB_SETTINGS) {
  const subtotal = items.reduce(
    (acc, item) => acc + item.unitPrice * item.quantity,
    0
  );
  const discount = calculateCouponDiscount(coupon, subtotal);
  const delivery = subtotal > Number(settings.free_delivery_threshold) ? 0 : Number(settings.delivery_charge);
  const processing = Number(settings.processing_charge);
  const tax = subtotal * (Number(settings.tax_rate_percent) / 100);
  const total = Math.max(0, subtotal - discount) + delivery + processing + tax;
  return { subtotal, discount, delivery, processing, tax, total };
}

// Home Special Offer banner text (migration 012). Plain text only.
function sanitizeOfferText(value, max) {
  return String(value ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

module.exports = {
  sanitizeOfferText,
  DEFAULT_LAB_SETTINGS,
  loadLabSettings,
  clearLabSettingsCache,
  calculateItemBasePrice,
  labDiscountPercent,
  maxDiscountPercent,
  calculateCouponDiscount,
  priceOrder,
  FREE_DELIVERY_ABOVE,
  DELIVERY_CHARGE,
  PROCESSING_CHARGE,
  TAX_RATE,
};
