import { supabase } from '../supabaseClient';

// API layer for the Express backend (Phase 2: secure payments).
// Every call sends the Supabase session token as a Bearer token; the
// backend validates it and derives the user id from it — the browser
// never sends a user id, and never sends an amount.
//
// VITE_API_URL is documented in frontend/.env.example. In production the
// backend serves this frontend from the same origin, so the fallback is
// same-origin (''); in development it is the local backend.
const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8080' : '');

async function api(path, { method = 'GET', body } = {}) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token;

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.data = data; err.status = res.status;
    // Seconds until a rate-limit bucket resets, when the server
    // sends it — payment confirmation waits this long and retries
    // instead of dead-ending a paid order on a 429.
    const retryAfter = Number(res.headers.get('Retry-After'));
    if (Number.isFinite(retryAfter) && retryAfter > 0) err.retryAfter = retryAfter;
    throw err;
  }
  return data;
}

// Create a Razorpay order on the server. The server prices the items
// from its own product data (per-page price, pages, page type) and
// applies the coupon rules — the browser sends only product ids,
// quantities and a page type, never an amount.
// items: [{ productId, quantity, pageType?: 'single' | 'double' }]
// Returns { order_id, amount (paise), currency, key_id }.
export function createPaymentOrder(items, couponCode, address) {
  return api('/api/payment/create-order', {
    method: 'POST',
    body: { items, couponCode: couponCode || undefined, address },
  });
}

// Create a Razorpay order to re-pay an existing unpaid Supabase order
// (the "Pay Now" retry on the orders page). The server charges the
// order's own stored total — never a client-sent amount.
export function createRetryPaymentOrder(orderId) {
  return api('/api/payment/create-order', {
    method: 'POST',
    body: { orderId },
  });
}

// Place a Cash-on-Delivery order. The server recomputes every rupee
// from its own product/pricing data, revalidates the coupon, and
// writes the order itself — the browser sends only product ids,
// quantities, page types, address fields and the coupon code, never
// a price or total. idempotencyKey makes a double-tap / retry return
// the same order instead of placing a second one.
// payload: { items, address, couponCode?, idempotencyKey }
// Returns { order, pricing, items } (order.total is the server total).
export function createCodOrder(payload) {
  return api('/api/payment/cod-order', {
    method: 'POST',
    body: payload,
  });
}

// Ask the server to verify a Razorpay payment. The server checks the
// HMAC signature and confirms the payment with Razorpay before
// answering. Only a { verified: true } answer means money arrived.
// payload: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
export function verifyPayment(payload) {
  return api('/api/payment/verify', {
    method: 'POST',
    body: payload,
  });
}

// ---- Print Your Project (Custom Workbook; separate from Lab Workbook) ----
export const getPrintSettings = () => api('/api/print/settings');
export const updatePrintSettings = (settings) => api('/api/print/settings', { method: 'PUT', body: settings });
export const createPrintOrder = (payload) => api('/api/print/orders', { method: 'POST', body: payload });
export const verifyPrintPayment = (orderId, payload) => api(`/api/print/orders/${orderId}/verify`, { method: 'POST', body: payload });
export const listPrintOrders = () => api('/api/print/orders');
export const setPrintOrderStatus = (orderId, status) => api(`/api/print/orders/${orderId}/status`, { method: 'PATCH', body: { status } });
export const assignPrintOrder = (orderId, patch) => api(`/api/print/orders/${orderId}/assign`, { method: 'POST', body: patch });
export const listPrintStaff = () => api('/api/print/staff');
export const getPrintFileUrl = (orderId, index) => api(`/api/print/orders/${orderId}/files/${index}`);

// Contact form: stored server-side via POST /api/contact. Throws with
// the server's honest error when unavailable — caller offers mailto.
export function sendContactMessage(payload) {
  return api('/api/contact', { method: 'POST', body: payload });
}

// Cancel own order. The server enforces the Placed-only rule and
// refuses (409) once printing has started. type: 'regular' | 'custom'.
export function cancelOrder(orderId, type) {
  return api(`/api/auth/orders/${orderId}/cancel`, {
    method: 'POST',
    body: { type },
  });
}
