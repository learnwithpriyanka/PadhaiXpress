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

function round2(n) {
  return Math.round(n * 100) / 100;
}

// Base price of one printed unit, in rupees. `product` is a row from
// the Supabase `products` table ({ per_page_price, pages }).
// Single side costs 30% more than the double-side base, double side
// costs 25% less, plus a flat Rs 70 binding charge — exactly as the
// frontend computes it. Rounded to 2 decimals per unit, as there.
function calculateItemBasePrice(product, pageType) {
  const perPagePrice = Number(product?.per_page_price) || 0;
  const pages = Number(product?.pages) || 0;
  const doublePrice = perPagePrice * pages;
  const basePrice =
    pageType === 'single'
      ? doublePrice * 1.3 + 70
      : doublePrice * 0.75 + 70;
  return round2(basePrice);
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
function priceOrder(items, coupon) {
  const subtotal = items.reduce(
    (acc, item) => acc + item.unitPrice * item.quantity,
    0
  );
  const discount = calculateCouponDiscount(coupon, subtotal);
  const delivery = subtotal > FREE_DELIVERY_ABOVE ? 0 : DELIVERY_CHARGE;
  const processing = PROCESSING_CHARGE;
  const tax = subtotal * TAX_RATE;
  const total = Math.max(0, subtotal - discount) + delivery + processing + tax;
  return { subtotal, discount, delivery, processing, tax, total };
}

module.exports = {
  calculateItemBasePrice,
  calculateCouponDiscount,
  priceOrder,
  FREE_DELIVERY_ABOVE,
  DELIVERY_CHARGE,
  PROCESSING_CHARGE,
  TAX_RATE,
};
