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
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) return null;
  razorpayClient = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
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
  const { data: products, error } = await supabase
    .from('products')
    .select('id, per_page_price, pages')
    .in('id', productIds);
  if (error) {
    console.error('Product lookup error:', error.message);
    return { error: 'Could not load product prices. Please try again.', status: 502 };
  }
  const productById = new Map((products || []).map((p) => [String(p.id), p]));
  const pricedItems = [];
  for (const item of items) {
    const product = productById.get(item.productId);
    if (!product) {
      return { error: `Product not found: ${item.productId}`, status: 400 };
    }
    pricedItems.push({
      productId: item.productId,
      quantity: item.quantity,
      unitPrice: calculateItemBasePrice(product, item.pageType, (await loadLabSettings(supabase)).settings),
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

function mapPaymentRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    razorpay_order_id: row.razorpay_order_id,
    razorpay_payment_id: row.razorpay_payment_id,
    userId: row.user_id,
    items: row.items || [],
    amount: row.amount,
    currency: row.currency,
    couponCode: row.coupon_code,
    supabaseOrderId: row.supabase_order_id,
    status: row.status,
    verifiedAt: row.verified_at,
  };
}

async function insertPayment(supabase, data) {
  const { data: row, error } = await supabase
    .from('payments')
    .insert({
      razorpay_order_id: data.razorpayOrderId,
      user_id: data.userId,
      items: data.items,
      amount: data.amount,
      currency: data.currency,
      coupon_code: data.couponCode ?? null,
      supabase_order_id: data.supabaseOrderId ?? null,
      status: 'created',
    })
    .select()
    .single();
  if (error) throw error;
  return mapPaymentRow(row);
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
  const { error } = await supabase.from('payments').update(patch).eq('id', id);
  if (error) throw error;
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

    const { orderId, items, couponCode } = req.body || {};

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
        .select('id, user_id, total, status, payment_method')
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
      if (order.status === 'confirmed' || order.payment_method === 'online') {
        return res.status(409).json({ error: 'This order is already paid.' });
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
    });
  } catch (error) {
    console.error('Create payment order error:', error.message);
    return res.status(500).json({ error: 'Failed to create payment order' });
  }
});

// POST /api/payment/verify
//
// The browser reports a checkout result; the server decides whether
// money actually arrived. Order of checks:
//   (a) all three fields present
//   (b) HMAC-SHA256 signature over "order_id|payment_id" — a forged
//       callback never reaches the database
//   (c) the payment record exists and belongs to this user
//   (d) idempotency: already paid with this payment id -> success,
//       already paid with a different one -> 409
//   (e) live fetch from Razorpay: status must be `captured`, and the
//       order id and amount must match the server-computed record
//   (f) only then mark the record paid
router.post('/verify', authenticate, async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};

    if (
      !razorpay_order_id || typeof razorpay_order_id !== 'string' ||
      !razorpay_payment_id || typeof razorpay_payment_id !== 'string' ||
      !razorpay_signature || typeof razorpay_signature !== 'string'
    ) {
      return res.status(400).json({
        error: 'razorpay_order_id, razorpay_payment_id and razorpay_signature are required.',
      });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) {
      return res.status(503).json({ error: 'Payment is not configured' });
    }

    if (
      !verifyCheckoutSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature, secret)
    ) {
      return res.status(400).json({ error: 'Invalid payment signature' });
    }

    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return res.status(503).json({ error: 'Payment is not configured' });
    }

    const payment = await findPaymentByOrderId(supabase, razorpay_order_id);
    if (!payment) {
      return res.status(404).json({ error: 'Payment order not found.' });
    }
    if (payment.userId !== req.user.id) {
      return res.status(403).json({ error: 'This payment belongs to another user.' });
    }

    if (payment.status === 'paid') {
      if (payment.razorpay_payment_id === razorpay_payment_id) {
        return res.json({
          verified: true,
          order_id: payment.razorpay_order_id,
          payment_id: payment.razorpay_payment_id,
          amount: payment.amount,
        });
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
      return res.status(502).json({ error: 'Could not confirm the payment with Razorpay. Please try again.' });
    }

    if (
      fetched.status !== 'captured' ||
      fetched.order_id !== razorpay_order_id ||
      fetched.amount !== payment.amount
    ) {
      return res.status(402).json({ error: 'Payment not verified' });
    }

    await updatePayment(supabase, payment.id, {
      razorpay_payment_id,
      status: 'paid',
      verified_at: new Date().toISOString(),
    });
    await recordCouponUsage(supabase, payment, razorpay_payment_id);

    return res.json({
      verified: true,
      order_id: payment.razorpay_order_id,
      payment_id: razorpay_payment_id,
      amount: payment.amount,
    });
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
        if (payment && payment.status !== 'paid') {
          if (entity.status === 'captured' && entity.amount === payment.amount) {
            await updatePayment(supabase, payment.id, {
              razorpay_payment_id: entity.id,
              status: 'paid',
              verified_at: new Date().toISOString(),
            });
            await recordCouponUsage(supabase, payment, entity.id);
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
