const express = require('express');
const crypto = require('crypto');
const Razorpay = require('razorpay');
const router = express.Router();
const authenticate = require('../middlewares/authenticate');
const { getSupabaseAdmin } = require('../utils/supabaseAdmin');
const { calculateItemBasePrice, calculateCouponDiscount, priceOrder, loadLabSettings } = require('../utils/pricing');

// Secure Razorpay payments (Phase 2, Supabase-only storage).
//
// The browser never decides what an order costs. The server fetches
// product prices from Supabase, applies the same pricing and coupon
// rules the checkout page shows, creates the Razorpay order, and
// only marks money as received after (a) the HMAC signature checks
// out AND (b) a live fetch from Razorpay confirms the payment is
// captured for exactly this order and amount. The `payments` table
// row is the source of truth for whether money was actually received.
//
// Endpoints:
//   POST /create-order  (auth)  server-priced Razorpay order
//   POST /cod-order     (auth)  server-priced Cash-on-Delivery order:
//                               the server recomputes every rupee and
//                               writes orders/order_items itself (the
//                               browser used to insert both directly
//                               to Supabase with a client-computed
//                               total — anyone could order at Rs 1)
//   POST /verify        (auth)  verify a checkout payment
//   POST /webhook       (no auth — the Razorpay signature is the auth)
//
// The old POST /razorpay-order endpoint is gone: it took the amount
// from the client, so any amount could be charged for any order.
//
// Storage note: the payment record is created in Supabase AFTER the
// Razorpay order exists, because `payments.razorpay_order_id` is
// NOT NULL — a record without a Razorpay order id cannot be saved.
// If the insert fails after the Razorpay order was created, the
// request answers 502 and the (unpaid, unrecorded) Razorpay order is
// simply never payable through this API, since verify requires a
// payment record to exist.

// Lazily created on first use, so missing RAZORPAY_KEY_ID /
// RAZORPAY_KEY_SECRET does not crash the server at require-time.
// Missing env fails loudly per request (503) instead of silently.
let razorpayClient = null;

function getRazorpay() {
  if (razorpayClient) return razorpayClient;
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!keyId || !keySecret) return null;
  razorpayClient = new Razorpay({ key_id: keyId, key_secret: keySecret });
  return razorpayClient;
}

function verifyCheckoutSignature(orderId, paymentId, signature, secret) {
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(signature, 'utf8');
  // timingSafeEqual throws when the buffers differ in length.
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function isValidPageType(value) {
  return value === 'single' || value === 'double';
}

// Normalize and validate the items a client may send. The client may
// only choose products, quantities and a page type — never a price or
// an amount. Duplicates of the same product + page type are merged.
function normalizeItems(items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    return { error: 'Items must be a non-empty list (max 50 items).' };
  }
  const merged = new Map();
  for (const item of items) {
    if (!item || typeof item !== 'object') {
      return { error: 'Each item needs a productId and quantity.' };
    }
    if (typeof item.productId !== 'string' || !item.productId.trim()) {
      return { error: 'Each item needs a productId.' };
    }
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100) {
      return { error: 'Each quantity must be a whole number between 1 and 100.' };
    }
    // pageType selects between the two server-defined price formulas
    // (single vs double side). It is a product option, not a price:
    // the rupee value for each option is computed server-side.
    const pageType = item.pageType === undefined ? 'double' : item.pageType;
    if (!isValidPageType(pageType)) {
      return { error: "pageType must be 'single' or 'double'." };
    }
    const key = `${item.productId.trim()}|${pageType}`;
    if (merged.has(key)) {
      const existing = merged.get(key);
      existing.quantity += item.quantity;
      if (existing.quantity > 100) {
        return { error: 'Total quantity for a product must not exceed 100.' };
      }
    } else {
      merged.set(key, { productId: item.productId.trim(), quantity: item.quantity, pageType });
    }
  }
  return { value: [...merged.values()] };
}

// Price the normalized items from Supabase product rows. Returns
// { pricedItems, subtotal } or { error }.
async function priceItemsFromSupabase(supabase, items) {
  const productIds = [...new Set(items.map((i) => i.productId))];
  let { data: products, error } = await supabase
    .from('products')
    .select('id, per_page_price, pages, discount_percent')
    .in('id', productIds);
  if (error) {
    // discount_percent column may not exist yet (migration 010 not run):
    // fall back so ordering keeps working with the global discount only.
    ({ data: products, error } = await supabase
      .from('products')
      .select('id, per_page_price, pages')
      .in('id', productIds));
  }
  if (error) {
    console.error('Product lookup error:', error.message);
    return { error: 'Could not load product prices. Please try again.', status: 502 };
  }
  const productById = new Map((products || []).map((p) => [String(p.id), p]));
  const { settings } = await loadLabSettings(supabase);
  const pricedItems = [];
  for (const item of items) {
    const product = productById.get(item.productId);
    if (!product) {
      return { error: `Product not found: ${item.productId}`, status: 400 };
    }
    // No is_active column exists on products (admin deletes a book to
    // retire it), so existence is the availability check; the pricing
    // inputs still have to be sane numbers.
    const perPagePrice = Number(product.per_page_price);
    const pages = Number(product.pages);
    if (!Number.isFinite(perPagePrice) || perPagePrice < 0 ||
        !Number.isFinite(pages) || pages < 0) {
      return { error: 'This workbook is not available for ordering right now.', status: 400 };
    }
    pricedItems.push({
      productId: item.productId,
      quantity: item.quantity,
      pageType: item.pageType,
      unitPrice: calculateItemBasePrice(product, item.pageType, settings),
    });
  }
  const subtotal = pricedItems.reduce((acc, it) => acc + it.unitPrice * it.quantity, 0);
  return { value: { pricedItems, subtotal } };
}

// Validate a coupon code against the Supabase `coupons` table using
// exactly the rules the checkout page shows. Returns { coupon } or
// { error }.
async function loadCoupon(supabase, couponCode, subtotal) {
  const code = String(couponCode).trim();
  // Case-insensitive: SAVE10, save10 and Save10 are the same coupon.
  const { data: coupon, error } = await supabase
    .from('coupons')
    .select('*')
    .ilike('code', code.replace(/[%_\\]/g, '\\$&'))
    .eq('is_active', true)
    .maybeSingle();
  if (error) {
    console.error('Coupon lookup error:', error.message);
    return { error: 'Could not check the coupon. Please try again.', status: 502 };
  }
  if (!coupon) {
    return { error: 'Invalid or expired coupon code.', status: 400 };
  }
  if (coupon.expiry_date && new Date(coupon.expiry_date) < new Date()) {
    return { error: 'This coupon has expired.', status: 400 };
  }
  if (coupon.min_order_value && subtotal < Number(coupon.min_order_value)) {
    return {
      error: `Minimum order value for this coupon is \u20B9${coupon.min_order_value}`,
      status: 400,
    };
  }
  if (
    coupon.max_uses &&
    Number(coupon.times_used || 0) >= Number(coupon.max_uses)
  ) {
    return { error: 'This coupon has reached its usage limit.', status: 400 };
  }
  return { value: coupon };
}

// --- Supabase `payments` table -------------------------------------------
// The table stores snake_case columns; the route logic below works
// with a camelCase view of the same record. `items` is stored as-is
// in the jsonb column (amounts are in paise; the authoritative
// charged amount is `amount`).

// The delivery address is ALSO embedded in the payments.items jsonb
// (which has existed since migration 001) as a metadata element, so
// it survives even when payments.address (migration 013) does not
// exist live yet. 2027-01-02 live: a real ₹694.80 paid order landed
// with "ADDRESS TO BE CONFIRMED" because the address column insert
// silently fell back to no-address and the webhook finalized first
// (no browser body to take the address from). The metadata element
// has no productId, so item consumers (order_items, coupon subtotal)
// already ignore it; mapPaymentRow strips it back out.
const ADDRESS_META_KEY = '__px_delivery_address';

function itemsWithAddress(items, address) {
  const list = Array.isArray(items) ? items : [];
  if (!address) return list;
  return [...list, { [ADDRESS_META_KEY]: address }];
}

function mapPaymentRow(row) {
  if (!row) return null;
  const rawItems = Array.isArray(row.items) ? row.items : [];
  const meta = rawItems.find((it) => it && typeof it === 'object' && it[ADDRESS_META_KEY]);
  return {
    id: row.id,
    razorpay_order_id: row.razorpay_order_id,
    razorpay_payment_id: row.razorpay_payment_id,
    userId: row.user_id,
    items: rawItems.filter((it) => !(it && typeof it === 'object' && it[ADDRESS_META_KEY])),
    amount: row.amount,
    currency: row.currency,
    couponCode: row.coupon_code,
    supabaseOrderId: row.supabase_order_id,
    address: row.address || (meta ? meta[ADDRESS_META_KEY] : null),
    status: row.status,
    verifiedAt: row.verified_at,
  };
}

async function insertPayment(supabase, data) {
  const rowData = {
    razorpay_order_id: data.razorpayOrderId,
    user_id: data.userId,
    // Address rides inside items jsonb unconditionally (see above);
    // the address column, when it exists, is a second copy.
    items: itemsWithAddress(data.items, data.address),
    amount: data.amount,
    currency: data.currency,
    coupon_code: data.couponCode ?? null,
    supabase_order_id: data.supabaseOrderId ?? null,
    status: 'created',
  };
  let { data: row, error } = await supabase.from('payments')
    .insert(data.address ? { ...rowData, address: data.address } : rowData)
    .select().single();
  if (error && data.address && /address/.test(error.message || '')) {
    // payments.address missing live (013 not run): the items-jsonb
    // copy above still carries the address to finalize/webhook.
    console.error('payments.address missing live; address kept in items jsonb');
    ({ data: row, error } = await supabase.from('payments')
      .insert(rowData).select().single());
    if (!error && row) row = { ...row, address: data.address };
  }
  if (error) throw error;
  return mapPaymentRow(row);
}

// Server-side order finalization (the urgent fix): a captured payment
// MUST become an order on the server, idempotently. Previously the
// browser inserted orders/order_items after verify; any failure there
// (RLS, network, tab close) left money captured, no order, and the
// customer was asked to pay again.
// True when PostgREST/Postgres says a column does not exist yet
// (migration not run). Finalize must still create the order without
// that column — captured money can never wait on a migration.
function isMissingColumn(error, column) {
  const msg = `${error?.code || ''} ${error?.message || ''}`;
  return /PGRST204|42703|column/i.test(msg) && (!column || msg.includes(column));
}

// Extract the offending column name from PostgREST/Postgres errors:
//   PGRST204 "Could not find the 'razorpay_payment_id' column of 'orders'..."
//   42703    'column "page_type" of relation "order_items" does not exist'
//   42703    'column orders.razorpay_payment_id does not exist'
function missingColumnName(error) {
  const msg = String(error?.message || '');
  const m = msg.match(/'([a-zA-Z_][a-zA-Z0-9_]*)'\s+column/)
    || msg.match(/column\s+"?([a-zA-Z_][a-zA-Z0-9_]*)"?(?:\.[a-zA-Z_][a-zA-Z0-9_]*)?\s+(?:of|does not exist)/)
    || msg.match(/column\s+[a-zA-Z_][a-zA-Z0-9_]*\.([a-zA-Z_][a-zA-Z0-9_]*)\s+does not exist/);
  return m ? m[1] : null;
}

function stageError(error, stage) {
  const err = error instanceof Error ? error : new Error(error?.message || stage);
  err.code = error?.code || err.code;
  err.details = error?.details;
  err.stage = stage;
  return err;
}

// Insert row(s), iteratively stripping whichever column the live DB
// says does not exist (bounded). The live orders/order_items tables
// predate the migrations in this repo, so their exact column set is
// unknown; captured money must never wait on a migration.
async function insertStrippingMissingColumns(supabase, table, rows) {
  const isArray = Array.isArray(rows);
  let current = (isArray ? rows : [rows]).map((r) => ({ ...r }));
  for (let attempt = 0; attempt < 8; attempt++) {
    const payload = isArray ? current : current[0];
    const { data, error } = await supabase.from(table).insert(payload).select();
    if (!error) return { data: isArray ? data : (data && data[0]), error: null };
    if (!isMissingColumn(error)) return { data: null, error };
    let col = missingColumnName(error);
    if (!col || !(col in current[0])) {
      // Unparseable name: strip known-optional columns one at a time.
      col = ['razorpay_payment_id', 'razorpay_order_id', 'razorpay_signature',
        'page_type', 'idempotency_key', 'address']
        .find((c) => c in current[0]);
      if (!col) return { data: null, error };
    }
    console.error(`${table}.${col} missing live, retrying without it`);
    current = current.map((r) => { const c = { ...r }; delete c[col]; return c; });
  }
  return { data: null, error: { code: 'STRIP_LIMIT', message: 'too many missing columns' } };
}

async function updateStrippingMissingColumns(supabase, table, patch, id) {
  let current = { ...patch };
  for (let attempt = 0; attempt < 8; attempt++) {
    const { error } = await supabase.from(table).update(current).eq('id', id);
    if (!error) return null;
    if (!isMissingColumn(error)) return error;
    let col = missingColumnName(error);
    if (!col || !(col in current)) {
      col = ['razorpay_payment_id', 'razorpay_order_id', 'razorpay_signature',
        'verified_at', 'supabase_order_id'].find((c) => c in current);
      if (!col) return error;
    }
    delete current[col];
    if (Object.keys(current).length === 0) return null;
  }
  return { code: 'STRIP_LIMIT', message: 'too many missing columns' };
}

async function linkPaymentToOrder(supabase, paymentId, orderId) {
  const err = await updateStrippingMissingColumns(
    supabase, 'payments', { supabase_order_id: orderId }, paymentId);
  if (err) {
    // Link column type/missing must not un-confirm a created order;
    // replay finds the order via razorpay_payment_id / this retry.
    console.error('Payment-order link error:', err.code || '', err.message);
  }
}

// Insert order_items; failure must NOT lose a paid order. Returns
// true when items are stored. On replay (order exists, items empty)
// this is retried, so a transient failure self-heals.
async function ensureOrderItems(supabase, order, payment) {
  const items = (payment.items || []).filter((it) => it && it.productId);
  if (!items.length) return true;
  const { data: existing, error: readError } = await supabase
    .from('order_items').select('id').eq('order_id', order.id);
  if (!readError && existing && existing.length) return true;
  const rows = items.map((it) => ({
    order_id: order.id, product_id: it.productId,
    quantity: it.quantity, price: it.unitPrice ?? 0,
    page_type: it.pageType || 'double',
  }));
  let { error } = await insertStrippingMissingColumns(supabase, 'order_items', rows);
  if (error) {
    // Minimal known-good shape (mirrors the oldest order_items writes).
    ({ error } = await insertStrippingMissingColumns(supabase, 'order_items',
      rows.map(({ order_id, product_id, quantity, price }) =>
        ({ order_id, product_id, quantity, price }))));
  }
  if (error) {
    console.error('order_items insert failed, keeping paid order:',
      error.code || '', error.message, error.details || '');
    return false;
  }
  return true;
}

const PLACEHOLDER_ADDRESS = 'ADDRESS TO BE CONFIRMED - paid online, contact customer';

function isPlaceholderAddress(address) {
  return !address || String(address).startsWith('ADDRESS TO BE CONFIRMED');
}

// Last address source before the placeholder: the customer's saved
// profile (users.name/phone/address, written by the profile page).
// Best effort — any failure just means the placeholder is used and
// admin contacts the customer (name/phone shown in admin orders).
async function profileAddress(supabase, userId) {
  try {
    const { data: user, error } = await supabase
      .from('users').select('*').eq('id', userId).maybeSingle();
    if (error || !user || !user.address) return null;
    const lines = [];
    if (user.name) lines.push(user.name);
    lines.push(String(user.address));
    if (user.phone) lines.push(`Phone: ${user.phone}`);
    return lines.join('\n');
  } catch {
    return null;
  }
}

// An order finalized earlier with the placeholder (webhook race /
// missing column) gets its real address back on any later confirm
// that knows it — never overwrite a real address.
async function healPlaceholderAddress(supabase, order, address) {
  if (!order || !address || isPlaceholderAddress(address)) return order;
  if (!isPlaceholderAddress(order.address)) return order;
  const err = await updateStrippingMissingColumns(
    supabase, 'orders', { address }, order.id);
  if (err) {
    console.error('Heal order address error:', err.code || '', err.message);
    return order;
  }
  return { ...order, address };
}

async function finalizePaidOrder(supabase, payment, razorpayPaymentId, fallbackAddress) {
  // Resolve the delivery address once, best source first: stored on
  // the payment at create-order (column or items jsonb), then the
  // verify request body, then the saved profile. Placeholder only
  // when none of those has it.
  let knownAddress = payment.address || fallbackAddress || null;
  if (isPlaceholderAddress(knownAddress)) {
    knownAddress = await profileAddress(supabase, payment.userId);
  }
  // Retry payment for an existing order: mark it paid/confirmed.
  if (payment.supabaseOrderId) {
    const { data: existing } = await supabase.from('orders')
      .select('*').eq('id', payment.supabaseOrderId).maybeSingle();
    if (existing) {
      if (!['online', 'razorpay'].includes(existing.payment_method) ||
          !existing.razorpay_payment_id) {
        // Live payment_method vocabulary is uncertain (old code wrote
        // 'razorpay', admin UI reads 'online'): try both on check
        // constraint violation (23514), then status-only.
        const variants = [
          { payment_method: 'online', status: 'confirmed',
            razorpay_payment_id: razorpayPaymentId,
            razorpay_order_id: payment.razorpay_order_id },
          { payment_method: 'razorpay', status: 'paid',
            razorpay_payment_id: razorpayPaymentId,
            razorpay_order_id: payment.razorpay_order_id },
          { status: 'confirmed' },
        ];
        let updError = null;
        for (const variant of variants) {
          updError = await updateStrippingMissingColumns(
            supabase, 'orders', variant, existing.id);
          if (!updError || updError.code !== '23514') break;
        }
        if (updError) {
          console.error('Mark order paid error:', updError.code || '', updError.message);
          existing.items_warning = true;
        } else {
          existing.payment_method = 'online'; existing.status = 'confirmed';
          existing.razorpay_payment_id = razorpayPaymentId;
        }
      }
      if (!(await ensureOrderItems(supabase, existing, payment))) {
        existing.items_warning = true;
      }
      return healPlaceholderAddress(supabase, existing, knownAddress);
    }
  }
  // Already finalized (verify replay / webhook race): reuse, never duplicate.
  const { data: byPayment } = await supabase.from('orders')
    .select('*').eq('razorpay_payment_id', razorpayPaymentId).maybeSingle();
  if (byPayment) {
    await linkPaymentToOrder(supabase, payment.id, byPayment.id);
    if (!(await ensureOrderItems(supabase, byPayment, payment))) {
      byPayment.items_warning = true;
    }
    return healPlaceholderAddress(supabase, byPayment, knownAddress);
  }
  // Money is captured: the order must exist even if address capture
  // was missed (old cached frontend). Admin confirms address by phone.
  const address = knownAddress || PLACEHOLDER_ADDRESS;
  // Mirror the COD insert shape exactly (known to work live); only
  // payment_method differs. If a live check constraint rejects
  // 'online' (old code wrote 'razorpay' / status 'paid'), fall back
  // through the older vocabulary, then omit the constrained field.
  const baseRow = {
    user_id: payment.userId, address, total: round2(payment.amount / 100),
    status: 'placed', payment_method: 'online',
    razorpay_payment_id: razorpayPaymentId,
    razorpay_order_id: payment.razorpay_order_id,
  };
  const variants = [
    baseRow,
    { ...baseRow, payment_method: 'razorpay' },
    { ...baseRow, payment_method: 'razorpay', status: 'paid' },
    (() => { const r = { ...baseRow }; delete r.payment_method; return r; })(),
    (() => { const r = { ...baseRow }; delete r.payment_method; delete r.status; return r; })(),
  ];
  let order = null; let orderError = null;
  for (const variant of variants) {
    ({ data: order, error: orderError } =
      await insertStrippingMissingColumns(supabase, 'orders', variant));
    if (!orderError) break;
    if (orderError.code === '23505') {
      // Unique index on razorpay_payment_id (013): concurrent finalize won.
      const { data: winner } = await supabase.from('orders')
        .select('*').eq('razorpay_payment_id', razorpayPaymentId).maybeSingle();
      if (winner) return winner;
    }
    // Only a check-constraint rejection justifies trying another
    // vocabulary; FK/RLS/NOT-NULL failures would fail every variant.
    if (orderError.code !== '23514') break;
    console.error('orders check constraint rejected variant, trying next:',
      orderError.message, orderError.details || '');
  }
  if (orderError || !order) {
    throw stageError(orderError || { message: 'order insert returned no row' },
      'orders_insert');
  }
  order = { ...order, razorpay_payment_id: razorpayPaymentId, payment_method: 'online' };
  if (!(await ensureOrderItems(supabase, order, payment))) {
    order.items_warning = true;
  }
  await linkPaymentToOrder(supabase, payment.id, order.id);
  try { await supabase.from('cart_items').delete().eq('user_id', payment.userId); } catch {}
  return order;
}

async function findPaymentByOrderId(supabase, razorpayOrderId) {
  const { data: row, error } = await supabase
    .from('payments')
    .select('*')
    .eq('razorpay_order_id', razorpayOrderId)
    .maybeSingle();
  if (error) throw error;
  return mapPaymentRow(row);
}

async function updatePayment(supabase, id, patch) {
  const error = await updateStrippingMissingColumns(supabase, 'payments', patch, id);
  if (error) throw stageError(error, 'payments_update');
}

// Non-sensitive diagnostic for the customer banner / screenshot:
// stage + Postgres/PostgREST code only, never messages or PII.
function diagnosticCode(err, fallbackStage) {
  const stage = String(err?.stage || fallbackStage || 'verify')
    .replace(/[^a-z0-9_]/gi, '_');
  const code = String(err?.code || 'unknown').replace(/[^a-z0-9_]/gi, '_');
  return `${stage}:${code}`;
}

// Shared final step of create-order: create the Razorpay order for
// the server-computed amount, save the payment record, and return
// the public checkout details. The Razorpay order is created first
// because `payments.razorpay_order_id` is NOT NULL; if the record
// insert then fails, the request answers 502 and the unpaid,
// unrecorded Razorpay order can never be paid through this API
// (verify requires a payment record to exist).
async function createRazorpayOrderForPayment(req, res, supabase, razorpay, paymentData) {
  let razorOrder;
  try {
    razorOrder = await razorpay.orders.create({
      amount: paymentData.amount,
      currency: paymentData.currency,
      receipt: `px_${crypto.randomUUID()}`,
    });
  } catch (err) {
    console.error('Razorpay order error:', err.message);
    return res.status(502).json({ error: 'Payment gateway is unavailable. Please try again.' });
  }

  let payment;
  try {
    payment = await insertPayment(supabase, {
      ...paymentData,
      razorpayOrderId: razorOrder.id,
    });
  } catch (err) {
    console.error('Payment record error:', err.message);
    return res.status(502).json({ error: 'Could not save the payment order. Please try again.' });
  }

  return res.json({
    order_id: razorOrder.id,
    amount: payment.amount,
    currency: payment.currency,
    key_id: process.env.RAZORPAY_KEY_ID,
  });
}


// Record a coupon usage (who, which coupon, how much discount) and
// bump coupons.times_used, once a payment is verified paid. Best
// effort: a tracking failure must never fail a verified payment.
// Idempotent per payment_id so verify + webhook cannot double-count.
async function recordCouponUsage(supabase, payment, razorpayPaymentId) {
  try {
    if (!payment.couponCode) return;
    const { data: existing } = await supabase
      .from('coupon_usages').select('id').eq('payment_id', razorpayPaymentId).maybeSingle();
    if (existing) return;
    const { data: coupon } = await supabase
      .from('coupons').select('*').eq('code', payment.couponCode).maybeSingle();
    const subtotal = (payment.items || []).reduce(
      (acc, it) => acc + (Number(it.unitPrice) || 0) * (Number(it.quantity) || 0), 0);
    const discount = calculateCouponDiscount(coupon, subtotal);
    let userEmail = null; let userName = null;
    const { data: userRow } = await supabase
      .from('users').select('email, name').eq('id', payment.userId).maybeSingle();
    if (userRow) { userEmail = userRow.email || null; userName = userRow.name || null; }
    await supabase.from('coupon_usages').insert({
      coupon_code: payment.couponCode,
      user_id: payment.userId,
      user_email: userEmail,
      user_name: userName,
      discount_amount: discount,
      order_total: payment.amount ? payment.amount / 100 : null,
      order_id: payment.supabaseOrderId,
      payment_id: razorpayPaymentId,
    });
    if (coupon) {
      await supabase.from('coupons')
        .update({ times_used: Number(coupon.times_used || 0) + 1 })
        .eq('id', coupon.id);
    }
  } catch (err) {
    console.error('Coupon usage tracking error:', err.message);
  }
}

// --- Cash on Delivery -----------------------------------------------------
// POST /api/payment/cod-order (auth)
// Body: {
//   items: [{ productId, quantity, pageType? }],   // ids + qty only
//   address: { fullName, phoneNumber, streetAddress, city, state,
//              pinCode, landmark? },
//   couponCode?,                                    // code only
//   idempotencyKey?                                 // client UUID
// }
// Any client-sent price/total/discount is ignored entirely. The server
// loads products + lab pricing settings, revalidates the coupon with
// the same rules as the online path (loadCoupon), recomputes
// subtotal/discount/delivery/processing/tax via priceOrder (the exact
// mirror of the frontend labPricing helper, so list = cart = checkout
// = COD total), and inserts orders + order_items with the service
// role. order_items.price stores the server unit price (it used to
// store the raw products.price, which matched no displayed price).
//
// Idempotency: same user + idempotencyKey returns the existing order
// instead of placing a second one. Durable storage is
// orders.idempotency_key + a unique index (migration
// 008_cod_idempotency.sql). Until that migration is run the code
// falls back to a short-lived in-process map, so a double-tap /
// retry in the same server process still cannot duplicate the order;
// the migration makes it survive restarts and multiple instances.

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const codRecentByKey = new Map(); // `${userId}|${key}` -> { order, at }
const codInFlightByKey = new Map(); // `${userId}|${key}` -> Promise

function validateCodAddress(address) {
  if (!address || typeof address !== 'object') {
    return { error: 'Please fill in the delivery address.' };
  }
  const clean = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const fullName = clean(address.fullName, 120);
  const streetAddress = clean(address.streetAddress ?? address.address, 300);
  const city = clean(address.city, 80);
  const state = clean(address.state, 80);
  const landmark = clean(address.landmark, 160);
  const pinCode = clean(address.pinCode ?? address.pincode, 6);
  // Accept +91 / 91 / 0 prefixes, then require a 10-digit Indian mobile.
  let phone = String(address.phoneNumber ?? address.phone ?? '').replace(/\D/g, '');
  if (phone.length === 12 && phone.startsWith('91')) phone = phone.slice(2);
  if (phone.length === 11 && phone.startsWith('0')) phone = phone.slice(1);
  if (!fullName || !streetAddress || !city || !state) {
    return { error: 'Please fill in all required address fields.' };
  }
  if (!/^[6-9]\d{9}$/.test(phone)) {
    return { error: 'Please enter a valid 10-digit mobile number.' };
  }
  if (!/^[1-9]\d{5}$/.test(pinCode)) {
    return { error: 'Please enter a valid 6-digit PIN code.' };
  }
  // Same stored format the checkout page always wrote, so admin /
  // printer / delivery views keep reading one address string.
  const addressText =
    `${fullName}\n${streetAddress}\n${landmark ? landmark + '\n' : ''}` +
    `${city}, ${state} - ${pinCode}\nPhone: ${phone}`;
  return { value: { fullName, phone, addressText } };
}

async function findCodOrderByKey(supabase, userId, key) {
  const recent = codRecentByKey.get(`${userId}|${key}`);
  if (recent && Date.now() - recent.at < 10 * 60 * 1000) return recent.order;
  const { data, error } = await supabase
    .from('orders')
    .select('id, user_id, address, total, status, payment_method, created_at')
    .eq('user_id', userId)
    .eq('idempotency_key', key)
    .maybeSingle();
  if (error) return null; // column not migrated yet — in-process map above still guards
  return data || null;
}

// Coupon usage for COD, mirroring recordCouponUsage (online): one
// coupon_usages row per order + times_used bump. Best effort — a
// tracking failure must not un-place a placed order — but guarded by
// an order_id lookup so a replay can never double-count.
async function recordCodCouponUsage(supabase, { coupon, user, fullName, discount, total, orderId }) {
  try {
    const { data: existing } = await supabase
      .from('coupon_usages').select('id').eq('order_id', String(orderId)).maybeSingle();
    if (existing) return;
    await supabase.from('coupon_usages').insert({
      coupon_code: coupon.code,
      user_id: user.id,
      user_email: user.email || null,
      user_name: fullName || null,
      discount_amount: discount,
      order_total: total,
      order_id: String(orderId),
      payment_id: null,
    });
    await supabase.from('coupons')
      .update({ times_used: Number(coupon.times_used || 0) + 1 })
      .eq('id', coupon.id);
  } catch (err) {
    console.error('COD coupon usage tracking error:', err.message);
  }
}

async function placeCodOrder(req, res, supabase) {
  const { items, address, couponCode, idempotencyKey } = req.body || {};

  const key = typeof idempotencyKey === 'string' ? idempotencyKey.trim() : '';
  if (key && (key.length < 8 || key.length > 128)) {
    return res.status(400).json({ error: 'Invalid idempotency key.' });
  }
  if (key) {
    const existing = await findCodOrderByKey(supabase, req.user.id, key);
    if (existing) {
      return res.status(200).json({
        order: existing,
        pricing: { total: Number(existing.total) },
        idempotentReplay: true,
      });
    }
  }

  const { value: addr, error: addrError } = validateCodAddress(address);
  if (addrError) return res.status(400).json({ error: addrError });

  const { value: normalized, error: itemsError } = normalizeItems(items);
  if (itemsError) return res.status(400).json({ error: itemsError });

  const { value: priced, error: priceError, status } =
    await priceItemsFromSupabase(supabase, normalized);
  if (priceError) return res.status(status || 400).json({ error: priceError });

  let coupon = null;
  if (couponCode !== undefined && couponCode !== null && String(couponCode).trim() !== '') {
    const { value: couponRow, error: couponError, status: couponStatus } =
      await loadCoupon(supabase, couponCode, priced.subtotal);
    if (couponError) return res.status(couponStatus || 400).json({ error: couponError });
    coupon = couponRow;
  }

  const { settings } = await loadLabSettings(supabase);
  const pricing = priceOrder(priced.pricedItems, coupon, settings);
  const total = round2(pricing.total);
  if (!Number.isFinite(total) || total <= 0) {
    return res.status(400).json({ error: 'Nothing to charge for this order.' });
  }

  const orderRow = {
    user_id: req.user.id,
    address: addr.addressText,
    total,
    status: 'placed',
    payment_method: 'cod',
  };
  let { data: order, error: orderError } = await supabase
    .from('orders')
    .insert(key ? { ...orderRow, idempotency_key: key } : orderRow)
    .select()
    .single();
  if (orderError && key && /idempotency_key/.test(orderError.message || '')) {
    // Migration 008 not run yet — place the order; the in-process
    // map below still guards duplicate submits.
    ({ data: order, error: orderError } = await supabase
      .from('orders').insert(orderRow).select().single());
  }
  if (orderError && key && orderError.code === '23505') {
    // Lost a concurrent race on the unique index: return the winner.
    const existing = await findCodOrderByKey(supabase, req.user.id, key);
    if (existing) {
      return res.status(200).json({
        order: existing,
        pricing: { total: Number(existing.total) },
        idempotentReplay: true,
      });
    }
  }
  if (orderError || !order) {
    console.error('COD order insert error:', orderError?.message);
    return res.status(502).json({ error: 'Could not place the order. Please try again.' });
  }

  const { error: itemsInsertError } = await supabase.from('order_items').insert(
    priced.pricedItems.map((it) => ({
      order_id: order.id,
      product_id: it.productId,
      quantity: it.quantity,
      price: it.unitPrice, // server unit price, same as checkout shows
      page_type: it.pageType,
    }))
  );
  if (itemsInsertError) {
    console.error('COD order items insert error:', itemsInsertError.message);
    // Do not leave a bare order with no items behind.
    await supabase.from('orders').delete().eq('id', order.id);
    return res.status(502).json({ error: 'Could not place the order. Please try again.' });
  }

  if (coupon) {
    await recordCodCouponUsage(supabase, {
      coupon, user: req.user, fullName: addr.fullName,
      discount: round2(pricing.discount), total, orderId: order.id,
    });
  }

  // The ordered cart is consumed. Best effort: the frontend also
  // clears its cart state on success.
  try {
    await supabase.from('cart_items').delete().eq('user_id', req.user.id);
  } catch { /* cart cleanup must not fail a placed order */ }

  if (key) codRecentByKey.set(`${req.user.id}|${key}`, { order, at: Date.now() });

  return res.status(201).json({
    order,
    pricing: {
      subtotal: round2(pricing.subtotal),
      discount: round2(pricing.discount),
      delivery: round2(pricing.delivery),
      processing: round2(pricing.processing),
      tax: round2(pricing.tax),
      total,
      couponCode: coupon ? coupon.code : null,
    },
    items: priced.pricedItems,
  });
}

router.post('/cod-order', authenticate, async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return res.status(503).json({ error: 'Ordering is not configured yet.' });
    }
    // Serialize concurrent submits with the same key in this process
    // so the second one replays the first instead of racing it.
    const key = typeof req.body?.idempotencyKey === 'string'
      ? req.body.idempotencyKey.trim() : '';
    if (!key) return await placeCodOrder(req, res, supabase);
    const flightKey = `${req.user.id}|${key}`;
    const inFlight = codInFlightByKey.get(flightKey);
    if (inFlight) await inFlight.catch(() => {});
    let release;
    codInFlightByKey.set(flightKey, new Promise((r) => { release = r; }));
    try {
      return await placeCodOrder(req, res, supabase);
    } finally {
      codInFlightByKey.delete(flightKey);
      release();
    }
  } catch (error) {
    console.error('COD order error:', error.message);
    return res.status(500).json({ error: 'Failed to place the order. Please try again.' });
  }
});

// POST /api/payment/create-order
//
// Fresh checkout: body { items: [{ productId, quantity, pageType? }], couponCode? }
// The amount is computed on the server from Supabase product prices.
// A client-sent amount is ignored entirely.
//
// Retry: body { orderId } — re-pay an existing unpaid Supabase order.
// The amount is the order's own stored total, fetched server-side.
// (Needed because the original order may have had a coupon discount
// that is not stored anywhere the retry could re-derive; charging a
// recomputed, higher amount would overcharge the customer.)
router.post('/create-order', authenticate, async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return res.status(503).json({ error: 'Payment is not configured' });
    }
    const razorpay = getRazorpay();
    if (!razorpay) {
      return res.status(503).json({ error: 'Payment is not configured' });
    }

    const { orderId, items, couponCode, address } = req.body || {};
    let addressText = null;

    let pricedItems;
    let amountPaise;
    let coupon = null;
    let supabaseOrderId = null;

    if (orderId !== undefined) {
      if (typeof orderId !== 'string' || !orderId.trim()) {
        return res.status(400).json({ error: 'A valid orderId is required.' });
      }
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .select('id, user_id, total, status, payment_method, address')
        .eq('id', orderId.trim())
        .maybeSingle();
      if (orderError) {
        console.error('Retry order lookup error:', orderError.message);
        return res.status(502).json({ error: 'Could not load the order. Please try again.' });
      }
      if (!order) {
        return res.status(404).json({ error: 'Order not found.' });
      }
      if (order.user_id !== req.user.id) {
        return res.status(403).json({ error: 'This order belongs to another user.' });
      }
      if (order.status === 'confirmed' || ['online', 'razorpay'].includes(order.payment_method)) {
        return res.status(409).json({ error: 'This order is already paid.' });
      }
      const retryStatus = String(order.status || '').toLowerCase();
      if (retryStatus === 'cancelled' || retryStatus === 'canceled') {
        return res.status(409).json({ error: 'This order is cancelled and cannot be paid.' });
      }
      if (retryStatus === 'delivered') {
        return res.status(409).json({ error: 'This order is already delivered.' });
      }
      const { data: orderItems, error: itemsError } = await supabase
        .from('order_items')
        .select('product_id, quantity, page_type, price')
        .eq('order_id', order.id);
      if (itemsError) {
        console.error('Retry order items lookup error:', itemsError.message);
        return res.status(502).json({ error: 'Could not load the order. Please try again.' });
      }
      if (!orderItems || orderItems.length === 0) {
        return res.status(400).json({ error: 'This order has no items to pay for.' });
      }
      amountPaise = Math.round(Number(order.total) * 100);
      if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
        return res.status(400).json({ error: 'This order has no payable amount.' });
      }
      pricedItems = orderItems.map((it) => ({
        productId: String(it.product_id),
        quantity: Number(it.quantity),
        unitPrice: Number(it.price) || 0,
      }));
      supabaseOrderId = String(order.id);
      // Carry the existing order's address on the payment record so
      // finalize can heal a placeholder address instead of keeping it.
      if (!isPlaceholderAddress(order.address)) addressText = order.address;
    } else {
      const { value: normalized, error: itemsError } = normalizeItems(items);
      if (itemsError) {
        return res.status(400).json({ error: itemsError });
      }
      const { value: priced, error: priceError, status } = await priceItemsFromSupabase(
        supabase,
        normalized
      );
      if (priceError) {
        return res.status(status || 400).json({ error: priceError });
      }
      pricedItems = priced.pricedItems;

      if (couponCode !== undefined && couponCode !== null && String(couponCode).trim() !== '') {
        const { value: couponRow, error: couponError, status: couponStatus } = await loadCoupon(
          supabase,
          couponCode,
          priced.subtotal
        );
        if (couponError) {
          return res.status(couponStatus || 400).json({ error: couponError });
        }
        coupon = couponRow;
      }

      if (address !== undefined) {
        const { value: addr, error: addrError } = validateCodAddress(address);
        if (addrError) return res.status(400).json({ error: addrError });
        addressText = addr.addressText;
      } else {
        // Old cached frontend sent no address: fall back to the
        // saved profile address so the paid order still has one.
        addressText = await profileAddress(supabase, req.user.id);
      }
      const pricing = priceOrder(pricedItems, coupon, (await loadLabSettings(supabase)).settings);
      amountPaise = Math.round(pricing.total * 100);
      if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
        return res.status(400).json({ error: 'Nothing to charge for this order.' });
      }
    }

    return createRazorpayOrderForPayment(req, res, supabase, razorpay, {
      userId: req.user.id,
      items: pricedItems,
      amount: amountPaise,
      currency: 'INR',
      couponCode: coupon ? coupon.code : null,
      supabaseOrderId,
      address: addressText,
    });
  } catch (error) {
    console.error('Create payment order error:', error.message);
    return res.status(500).json({ error: 'Failed to create payment order' });
  }
});

// POST /api/payment/verify
//
// The browser reports a checkout result; the server decides whether
// money actually arrived. Authoritative proof is the server-side
// Razorpay API fetch: payment captured, its order_id matches the
// payments row, amount matches the server-computed record, and the
// row belongs to the authenticated user. The client HMAC signature
// is checked and logged, but a mismatch NEVER dead-ends a genuinely
// captured payment (2027-01-02 live: signature:mismatch on a real
// UPI payment after many attempts — a stale/mixed pending triple
// from an earlier attempt, or a key rotation between attempts,
// must not strand money that Razorpay confirms captured). A forged
// callback still cannot pass: it would need a real captured
// payment, for this user's own payments row, for the exact amount.
router.post('/verify', authenticate, async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};

    if (
      !razorpay_order_id || typeof razorpay_order_id !== 'string' ||
      !razorpay_payment_id || typeof razorpay_payment_id !== 'string'
    ) {
      return res.status(400).json({
        error: 'razorpay_order_id and razorpay_payment_id are required.',
      });
    }

    const secret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    if (!secret) {
      return res.status(503).json({ error: 'Payment is not configured' });
    }

    const signatureValid = typeof razorpay_signature === 'string' && razorpay_signature
      ? verifyCheckoutSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature, secret)
      : false;
    if (!signatureValid) {
      // Not fatal: recovery via the Razorpay API fetch below.
      console.error('Checkout signature mismatch (recovering via Razorpay fetch):', razorpay_payment_id);
    }

    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return res.status(503).json({ error: 'Payment is not configured' });
    }

    // Verify may carry the address as text (checkout pending state)
    // or as the structured object; accept both.
    let address = typeof req.body?.address === 'string'
      ? req.body.address.slice(0, 1000) : null;
    if (!address && req.body?.address && typeof req.body.address === 'object') {
      const { value: addr } = validateCodAddress(req.body.address);
      if (addr) address = addr.addressText;
    }
    const finalizeAndRespond = async (payment) => {
      try {
        const order = await finalizePaidOrder(supabase, payment, razorpay_payment_id, address);
        return res.json({
          verified: true, order,
          order_id: payment.razorpay_order_id,
          payment_id: razorpay_payment_id,
          amount: payment.amount,
        });
      } catch (err) {
        console.error('Finalize paid order error:', err.code || '', err.message, err.details || '');
        return res.status(502).json({ verified: true, orderPending: true,
          payment_id: razorpay_payment_id,
          diagnostic_code: diagnosticCode(err, 'finalize'),
          error: 'Payment received. Your order is being confirmed — please do not pay again. Tap Confirm Order again in a moment or contact support with payment ID ' + razorpay_payment_id + '.' });
      }
    };

    let payment;
    try {
      payment = await findPaymentByOrderId(supabase, razorpay_order_id);
    } catch (err) {
      console.error('Payment lookup error:', err.code || '', err.message);
      return res.status(502).json({ error: 'Could not load the payment. Please try again.',
        diagnostic_code: diagnosticCode(err, 'payment_lookup') });
    }
    if (payment && payment.userId !== req.user.id) {
      return res.status(403).json({ error: 'This payment belongs to another user.' });
    }

    // Idempotent replay of an already-paid row: no Razorpay fetch.
    if (payment && payment.status === 'paid') {
      if (payment.razorpay_payment_id === razorpay_payment_id) {
        return finalizeAndRespond(payment);
      }
      return res.status(409).json({ error: 'This order was already paid with a different payment.' });
    }

    const razorpay = getRazorpay();
    if (!razorpay) {
      return res.status(503).json({ error: 'Payment is not configured' });
    }

    let fetched;
    try {
      fetched = await razorpay.payments.fetch(razorpay_payment_id);
    } catch (err) {
      console.error('Razorpay payment fetch error:', err.message);
      return res.status(502).json({ error: 'Could not confirm the payment with Razorpay. Please try again.', diagnostic_code: 'razorpay_fetch:failed' });
    }

    // Mixed/stale triple recovery: the client sent an order_id from
    // an earlier attempt, but Razorpay says this payment belongs to
    // a different order. Trust Razorpay: re-lookup by its order_id.
    if (!payment || fetched.order_id !== payment.razorpay_order_id) {
      let authoritative = null;
      try {
        authoritative = fetched.order_id
          ? await findPaymentByOrderId(supabase, fetched.order_id)
          : null;
      } catch (err) {
        console.error('Payment lookup error:', err.code || '', err.message);
        return res.status(502).json({ error: 'Could not load the payment. Please try again.',
          diagnostic_code: diagnosticCode(err, 'payment_lookup') });
      }
      if (!authoritative) {
        return res.status(402).json({ error: 'Payment not verified',
          diagnostic_code: 'razorpay_check:order_mismatch' });
      }
      if (authoritative.userId !== req.user.id) {
        return res.status(403).json({ error: 'This payment belongs to another user.' });
      }
      payment = authoritative;
      if (payment.status === 'paid') {
        if (payment.razorpay_payment_id === razorpay_payment_id) {
          return finalizeAndRespond(payment);
        }
        return res.status(409).json({ error: 'This order was already paid with a different payment.' });
      }
    }

    if (
      fetched.status !== 'captured' ||
      fetched.order_id !== payment.razorpay_order_id ||
      Number(fetched.amount) !== Number(payment.amount)
    ) {
      const reason = fetched.status !== 'captured' ? 'not_captured'
        : fetched.order_id !== payment.razorpay_order_id ? 'order_mismatch' : 'amount_mismatch';
      console.error('Razorpay verify mismatch:', reason);
      return res.status(402).json({ error: 'Payment not verified',
        diagnostic_code: `razorpay_check:${reason}` });
    }

    try {
      await updatePayment(supabase, payment.id, {
        razorpay_payment_id,
        status: 'paid',
        verified_at: new Date().toISOString(),
      });
    } catch (err) {
      // Money is captured; a payments-row bookkeeping failure must
      // not block order creation. Finalize below is the priority.
      console.error('Mark payment paid error:', err.code || '', err.message);
    }
    await recordCouponUsage(supabase, payment, razorpay_payment_id);
    return finalizeAndRespond(payment);
  } catch (error) {
    console.error('Payment verify error:', error.message);
    return res.status(500).json({ error: 'Failed to verify payment' });
  }
});

// POST /api/payment/webhook
//
// No auth middleware here — the Razorpay webhook signature IS the
// auth. server.js mounts express.raw() for this path BEFORE the JSON
// parser, so req.body is the raw Buffer the signature was computed
// over. A missing RAZORPAY_WEBHOOK_SECRET means webhooks cannot be
// verified, so every call is rejected (400) rather than trusted.
// Valid events always answer 200 quickly; Razorpay retries non-2xx.
router.post('/webhook', async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const signature = req.headers['x-razorpay-signature'];
  const rawBody = req.body;

  if (!secret || !signature || !Buffer.isBuffer(rawBody)) {
    return res.status(400).json({ error: 'Invalid webhook signature' });
  }

  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(signature, 'utf8');
  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return res.status(400).json({ error: 'Invalid webhook signature' });
  }

  let event;
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return res.status(400).json({ error: 'Invalid webhook payload' });
  }

  try {
    const entity = event.payload?.payment?.entity;
    if (entity?.order_id) {
      const supabase = getSupabaseAdmin();
      if (!supabase) {
        console.error('Webhook handling error: Supabase is not configured');
        return res.status(200).json({ received: true });
      }
      if (event.event === 'payment.captured') {
        const payment = await findPaymentByOrderId(supabase, entity.order_id);
        // Idempotent: an already-paid record is left untouched.
        if (payment && payment.status === 'paid' && !payment.supabaseOrderId) {
          try { await finalizePaidOrder(supabase, payment, entity.id, null); }
          catch (err) { console.error('Webhook finalize error:', err.message); }
        } else if (payment && payment.status !== 'paid') {
          if (entity.status === 'captured' && entity.amount === payment.amount) {
            await updatePayment(supabase, payment.id, {
              razorpay_payment_id: entity.id,
              status: 'paid',
              verified_at: new Date().toISOString(),
            });
            await recordCouponUsage(supabase, payment, entity.id);
            // Browser may never come back: create the order here too.
            try { await finalizePaidOrder(supabase, payment, entity.id, null); }
            catch (err) { console.error('Webhook finalize error:', err.message); }
          }
        }
      } else if (event.event === 'payment.failed') {
        const payment = await findPaymentByOrderId(supabase, entity.order_id);
        if (payment && payment.status === 'created') {
          await updatePayment(supabase, payment.id, { status: 'failed' });
        }
      }
    }
  } catch (err) {
    // The signature was valid, so the event is accepted even if our
    // own bookkeeping failed — a 4xx/5xx here would make Razorpay
    // retry an event we already received.
    console.error('Webhook handling error:', err.message);
  }

  return res.status(200).json({ received: true });
});

module.exports = router;
