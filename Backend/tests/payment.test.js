// Payment tests (Phase 2). node:test + node:assert, no new test deps.
//
// Razorpay, Supabase and the Mongo Payment model are stubbed through
// require.cache BEFORE the router is loaded, so no real service is
// ever called and no database is needed. The router is exercised over
// real HTTP (express + fetch on an ephemeral port), including the
// webhook's raw-body parsing, exactly as server.js mounts it.
//
// Run: node --test Backend/tests/payment.test.js   (from the repo root
// or from Backend/ — paths below are resolved from this file)
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const path = require('node:path');
const express = require('express');

const BACKEND_DIR = path.join(__dirname, '..');

// --- env (the router reads these lazily; set them before loading it) ---
process.env.RAZORPAY_KEY_ID = 'rzp_test_fake';
process.env.RAZORPAY_KEY_SECRET = 'fake_key_secret';
process.env.RAZORPAY_WEBHOOK_SECRET = 'fake_webhook_secret';

// ---------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------

// Razorpay: orders.create records the order; payments.fetch returns
// whatever the test staged for that payment id.
const razorpayOrders = new Map();
const stagedPayments = new Map();
let paymentsFetchCount = 0;

class FakeRazorpay {
  orders = {
    create: async (opts) => {
      const order = {
        id: `order_${Math.random().toString(36).slice(2, 10)}`,
        amount: opts.amount,
        currency: opts.currency,
        receipt: opts.receipt,
        status: 'created',
      };
      razorpayOrders.set(order.id, order);
      return order;
    },
  };
  payments = {
    fetch: async (id) => {
      paymentsFetchCount += 1;
      const payment = stagedPayments.get(id);
      if (!payment) {
        const err = new Error('payment not found');
        err.statusCode = 400;
        throw err;
      }
      return payment;
    },
  };
}

// Payment model: in-memory store. Only the methods the routes use
// (new + save, findOne, deleteOne) are implemented.
const paymentStore = new Map();
let paymentSeq = 0;

class FakePayment {
  constructor(data) {
    this._id = `pay_${++paymentSeq}`;
    Object.assign(this, data);
    if (this.status === undefined) this.status = 'created';
  }
  async save() {
    paymentStore.set(this._id, this);
    return this;
  }
  static async findOne(filter) {
    for (const doc of paymentStore.values()) {
      let match = true;
      for (const [key, value] of Object.entries(filter)) {
        if (doc[key] !== value) {
          match = false;
          break;
        }
      }
      if (match) return doc;
    }
    return null;
  }
  static async deleteOne(filter) {
    for (const [id, doc] of paymentStore.entries()) {
      let match = true;
      for (const [key, value] of Object.entries(filter)) {
        if (doc[key] !== value) {
          match = false;
          break;
        }
      }
      if (match) {
        paymentStore.delete(id);
        return { deletedCount: 1 };
      }
    }
    return { deletedCount: 0 };
  }
}

// Supabase: a tiny chainable query fake over the mutable fakeDb below.
const fakeDb = {
  products: [
    { id: 'prod-1', per_page_price: 2, pages: 100, name: 'Workbook A' },
    { id: 'prod-2', per_page_price: 1.5, pages: 50, name: 'Workbook B' },
  ],
  coupons: [
    {
      code: 'SAVE10',
      discount_type: 'percent',
      discount_value: 10,
      is_active: true,
      expiry_date: null,
      min_order_value: null,
      max_uses: null,
      times_used: 0,
    },
    {
      code: 'FLAT50',
      discount_type: 'flat',
      discount_value: 50,
      is_active: true,
      expiry_date: null,
      min_order_value: 500,
      max_uses: null,
      times_used: 0,
    },
    {
      code: 'EXPIRED',
      discount_type: 'percent',
      discount_value: 20,
      is_active: true,
      expiry_date: '2020-01-01',
      min_order_value: null,
      max_uses: null,
      times_used: 0,
    },
  ],
  orders: [],
  order_items: [],
};

function makeSupabaseFake() {
  return {
    from(table) {
      const rows = fakeDb[table] || [];
      const filters = [];
      const query = {
        select() {
          return query;
        },
        eq(col, val) {
          filters.push([col, val, 'eq']);
          return query;
        },
        in(col, vals) {
          filters.push([col, vals, 'in']);
          return query;
        },
        maybeSingle() {
          const found = applyFilters()[0] ?? null;
          return Promise.resolve({ data: found, error: null });
        },
        // Awaiting the query itself (no maybeSingle) resolves the list.
        then(resolve, reject) {
          return Promise.resolve({ data: applyFilters(), error: null }).then(resolve, reject);
        },
      };
      function applyFilters() {
        return rows.filter((row) =>
          filters.every(([col, val, op]) =>
            op === 'in'
              ? val.map(String).includes(String(row[col]))
              : String(row[col]) === String(val)
          )
        );
      }
      return query;
    },
  };
}

// Authenticate: the test user is 'user-uuid-1' unless a test changes it.
let currentUserId = 'user-uuid-1';
function fakeAuthenticate(req, res, next) {
  req.user = { id: currentUserId, email: 'test@example.com' };
  next();
}

// Install the stubs before the router is required.
function stubModule(resolvedPath, exportsValue) {
  require.cache[resolvedPath] = {
    id: resolvedPath,
    filename: resolvedPath,
    loaded: true,
    exports: exportsValue,
  };
}
stubModule(require.resolve('razorpay', { paths: [BACKEND_DIR] }), FakeRazorpay);
stubModule(path.join(BACKEND_DIR, 'utils', 'supabaseAdmin.js'), {
  getSupabaseAdmin: () => makeSupabaseFake(),
});
stubModule(path.join(BACKEND_DIR, 'models', 'paymentModel.js'), FakePayment);
stubModule(path.join(BACKEND_DIR, 'middlewares', 'authenticate.js'), fakeAuthenticate);

// ---------------------------------------------------------------------------
// App under test — mounted exactly like server.js does it.
// ---------------------------------------------------------------------------
const paymentRoutes = require('../routes/paymentRoutes');

const app = express();
app.use('/api/payment/webhook', express.raw({ type: 'application/json' }));
app.use(express.json());
app.use('/api/payment', paymentRoutes);

let server;
let base;
before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

function resetState() {
  paymentStore.clear();
  razorpayOrders.clear();
  stagedPayments.clear();
  paymentsFetchCount = 0;
  currentUserId = 'user-uuid-1';
  fakeDb.orders = [];
  fakeDb.order_items = [];
}

async function postJson(pathname, body) {
  const res = await fetch(`${base}${pathname}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function postRaw(pathname, rawBody, signature) {
  const res = await fetch(`${base}${pathname}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Razorpay-Signature': signature,
    },
    body: rawBody,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

function checkoutSignature(orderId, paymentId) {
  return crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}

function webhookSignature(rawBody) {
  return crypto
    .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');
}

// prod-1 single-side: per-page 2 x 100 pages = 200; 200 * 1.30 + 70 = 330.
// 2 units -> subtotal 660; delivery 40 (<= 700); processing 8;
// tax 660 * 0.04 = 26.4; total 734.40 -> 73440 paise.
const SINGLE_TWO_UNITS = {
  items: [{ productId: 'prod-1', quantity: 2, pageType: 'single' }],
  expectedAmountPaise: 73440,
};

async function createTestOrder(body = SINGLE_TWO_UNITS.items) {
  const payload = Array.isArray(body) ? { items: body } : body;
  const { status, data } = await postJson('/api/payment/create-order', payload);
  assert.equal(status, 200, `create-order failed: ${JSON.stringify(data)}`);
  return data;
}

function stageCapturedPayment(orderId, amount, paymentId = 'pay_test1') {
  stagedPayments.set(paymentId, {
    id: paymentId,
    order_id: orderId,
    amount,
    status: 'captured',
  });
  return paymentId;
}

// ---------------------------------------------------------------------------
// create-order
// ---------------------------------------------------------------------------

test('create-order computes the amount from product prices and ignores a client-sent amount', async () => {
  resetState();
  const { status, data } = await postJson('/api/payment/create-order', {
    items: SINGLE_TWO_UNITS.items,
    amount: 1, // a manipulated amount — must be ignored entirely
    couponCode: undefined,
  });
  assert.equal(status, 200);
  assert.equal(data.amount, SINGLE_TWO_UNITS.expectedAmountPaise);
  assert.equal(data.currency, 'INR');
  assert.ok(data.order_id);
  assert.equal(data.key_id, 'rzp_test_fake');
  const razorOrder = razorpayOrders.get(data.order_id);
  assert.ok(razorOrder, 'Razorpay order was created');
  assert.equal(razorOrder.amount, SINGLE_TWO_UNITS.expectedAmountPaise);
});

test('create-order applies a percent coupon with the same rules as the checkout page', async () => {
  resetState();
  // SAVE10: 10% of 660 = 66 discount -> 594 + 40 + 8 + 26.4 = 668.40
  const { status, data } = await postJson('/api/payment/create-order', {
    items: SINGLE_TWO_UNITS.items,
    couponCode: 'SAVE10',
  });
  assert.equal(status, 200);
  assert.equal(data.amount, 66840);
});

test('create-order rejects an expired coupon', async () => {
  resetState();
  const { status, data } = await postJson('/api/payment/create-order', {
    items: SINGLE_TWO_UNITS.items,
    couponCode: 'EXPIRED',
  });
  assert.equal(status, 400);
  assert.match(data.error, /expired/i);
});

test('create-order rejects an unknown product and bad quantities', async () => {
  resetState();
  const missing = await postJson('/api/payment/create-order', {
    items: [{ productId: 'no-such-product', quantity: 1 }],
  });
  assert.equal(missing.status, 400);
  assert.match(missing.data.error, /Product not found/);

  const zeroQty = await postJson('/api/payment/create-order', {
    items: [{ productId: 'prod-1', quantity: 0 }],
  });
  assert.equal(zeroQty.status, 400);

  const empty = await postJson('/api/payment/create-order', { items: [] });
  assert.equal(empty.status, 400);
});

// ---------------------------------------------------------------------------
// verify
// ---------------------------------------------------------------------------

test('verify accepts a valid HMAC signature and a captured payment', async () => {
  resetState();
  const created = await createTestOrder();
  const paymentId = stageCapturedPayment(created.order_id, created.amount);
  const signature = checkoutSignature(created.order_id, paymentId);

  const { status, data } = await postJson('/api/payment/verify', {
    razorpay_order_id: created.order_id,
    razorpay_payment_id: paymentId,
    razorpay_signature: signature,
  });
  assert.equal(status, 200);
  assert.equal(data.verified, true);
  assert.equal(data.order_id, created.order_id);
  assert.equal(data.payment_id, paymentId);
  assert.equal(data.amount, created.amount);

  const record = await FakePayment.findOne({ razorpay_order_id: created.order_id });
  assert.equal(record.status, 'paid');
  assert.equal(record.razorpay_payment_id, paymentId);
  assert.ok(record.verifiedAt);
});

test('verify rejects a tampered signature', async () => {
  resetState();
  const created = await createTestOrder();
  const paymentId = stageCapturedPayment(created.order_id, created.amount);
  const goodSignature = checkoutSignature(created.order_id, paymentId);
  const tampered = goodSignature.slice(0, -1) + (goodSignature.endsWith('0') ? '1' : '0');

  const { status, data } = await postJson('/api/payment/verify', {
    razorpay_order_id: created.order_id,
    razorpay_payment_id: paymentId,
    razorpay_signature: tampered,
  });
  assert.equal(status, 400);
  assert.match(data.error, /Invalid payment signature/);

  const record = await FakePayment.findOne({ razorpay_order_id: created.order_id });
  assert.equal(record.status, 'created');
});

test('verify is idempotent: a second verify with the same payment id succeeds without re-checking Razorpay', async () => {
  resetState();
  const created = await createTestOrder();
  const paymentId = stageCapturedPayment(created.order_id, created.amount);
  const signature = checkoutSignature(created.order_id, paymentId);
  const payload = {
    razorpay_order_id: created.order_id,
    razorpay_payment_id: paymentId,
    razorpay_signature: signature,
  };

  const first = await postJson('/api/payment/verify', payload);
  assert.equal(first.status, 200);
  assert.equal(paymentsFetchCount, 1);

  const second = await postJson('/api/payment/verify', payload);
  assert.equal(second.status, 200);
  assert.equal(second.data.verified, true);
  // The second verify short-circuited on the paid record — no new
  // Razorpay fetch, no duplicate record.
  assert.equal(paymentsFetchCount, 1);
  assert.equal(paymentStore.size, 1);
});

test('verify returns 409 when an already-paid order is presented with a different payment id', async () => {
  resetState();
  const created = await createTestOrder();
  const firstPaymentId = stageCapturedPayment(created.order_id, created.amount, 'pay_first');
  const firstSignature = checkoutSignature(created.order_id, firstPaymentId);
  const first = await postJson('/api/payment/verify', {
    razorpay_order_id: created.order_id,
    razorpay_payment_id: firstPaymentId,
    razorpay_signature: firstSignature,
  });
  assert.equal(first.status, 200);

  const secondPaymentId = stageCapturedPayment(created.order_id, created.amount, 'pay_second');
  const secondSignature = checkoutSignature(created.order_id, secondPaymentId);
  const second = await postJson('/api/payment/verify', {
    razorpay_order_id: created.order_id,
    razorpay_payment_id: secondPaymentId,
    razorpay_signature: secondSignature,
  });
  assert.equal(second.status, 409);
  assert.match(second.data.error, /already paid/);
});

test('verify rejects a payment Razorpay has not captured, or for the wrong amount', async () => {
  resetState();
  const created = await createTestOrder();

  // Authorized but not captured.
  stagedPayments.set('pay_auth', {
    id: 'pay_auth',
    order_id: created.order_id,
    amount: created.amount,
    status: 'authorized',
  });
  const authRes = await postJson('/api/payment/verify', {
    razorpay_order_id: created.order_id,
    razorpay_payment_id: 'pay_auth',
    razorpay_signature: checkoutSignature(created.order_id, 'pay_auth'),
  });
  assert.equal(authRes.status, 402);
  assert.match(authRes.data.error, /not verified/i);

  // Captured, but for a different (manipulated) amount.
  stagedPayments.set('pay_wrong_amount', {
    id: 'pay_wrong_amount',
    order_id: created.order_id,
    amount: 100, // Rs 1 instead of the server-computed amount
    status: 'captured',
  });
  const amountRes = await postJson('/api/payment/verify', {
    razorpay_order_id: created.order_id,
    razorpay_payment_id: 'pay_wrong_amount',
    razorpay_signature: checkoutSignature(created.order_id, 'pay_wrong_amount'),
  });
  assert.equal(amountRes.status, 402);

  const record = await FakePayment.findOne({ razorpay_order_id: created.order_id });
  assert.equal(record.status, 'created');
});

test('verify rejects missing fields and an order owned by another user', async () => {
  resetState();
  const missing = await postJson('/api/payment/verify', {
    razorpay_order_id: 'order_x',
    razorpay_payment_id: 'pay_x',
  });
  assert.equal(missing.status, 400);

  const created = await createTestOrder();
  const paymentId = stageCapturedPayment(created.order_id, created.amount);
  currentUserId = 'someone-else';
  const wrongUser = await postJson('/api/payment/verify', {
    razorpay_order_id: created.order_id,
    razorpay_payment_id: paymentId,
    razorpay_signature: checkoutSignature(created.order_id, paymentId),
  });
  assert.equal(wrongUser.status, 403);
});

// ---------------------------------------------------------------------------
// webhook
// ---------------------------------------------------------------------------

test('webhook marks a payment paid on a valid payment.captured signature', async () => {
  resetState();
  const created = await createTestOrder();
  const rawBody = JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: 'pay_hook1',
          order_id: created.order_id,
          amount: created.amount,
          status: 'captured',
        },
      },
    },
  });

  const { status, data } = await postRaw(
    '/api/payment/webhook',
    rawBody,
    webhookSignature(rawBody)
  );
  assert.equal(status, 200);
  assert.equal(data.received, true);

  const record = await FakePayment.findOne({ razorpay_order_id: created.order_id });
  assert.equal(record.status, 'paid');
  assert.equal(record.razorpay_payment_id, 'pay_hook1');
});

test('webhook rejects an invalid signature and changes nothing', async () => {
  resetState();
  const created = await createTestOrder();
  const rawBody = JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: 'pay_hook2',
          order_id: created.order_id,
          amount: created.amount,
          status: 'captured',
        },
      },
    },
  });

  const { status } = await postRaw('/api/payment/webhook', rawBody, 'bad-signature');
  assert.equal(status, 400);

  const record = await FakePayment.findOne({ razorpay_order_id: created.order_id });
  assert.equal(record.status, 'created');
  assert.equal(record.razorpay_payment_id, undefined);
});

test('webhook marks a payment failed on payment.failed', async () => {
  resetState();
  const created = await createTestOrder();
  const rawBody = JSON.stringify({
    event: 'payment.failed',
    payload: {
      payment: {
        entity: {
          id: 'pay_hook3',
          order_id: created.order_id,
          amount: created.amount,
          status: 'failed',
        },
      },
    },
  });

  const { status } = await postRaw(
    '/api/payment/webhook',
    rawBody,
    webhookSignature(rawBody)
  );
  assert.equal(status, 200);

  const record = await FakePayment.findOne({ razorpay_order_id: created.order_id });
  assert.equal(record.status, 'failed');
});
