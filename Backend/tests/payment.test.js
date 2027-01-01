// Payment tests (Phase 2, Supabase-only storage). node:test +
// node:assert, no new test deps.
//
// Razorpay and Supabase are stubbed through require.cache BEFORE the
// router is loaded, so no real service is ever called and no
// database is needed. The Supabase fake is a chainable query builder
// over the mutable fakeDb below, supporting the operations the
// routes use (insert/select/update/delete, eq/in, single/
// maybeSingle, order, range, count). The router is exercised over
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

// Supabase: a chainable query fake over the mutable fakeDb below.
// Supports the operations the payment routes use: insert/select/
// update/delete, eq/in, single/maybeSingle, order, range, count,
// and awaiting the query itself (thenable, resolves the list).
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
  payments: [],
};

let rowSeq = 0;
// Tests can inject insert errors per table: fn(payload) -> error|null
let insertFailureFor = null;

function makeSupabaseFake() {
  return {
    from(table) {
      if (!fakeDb[table]) fakeDb[table] = [];
      const rows = fakeDb[table];
      let op = 'select';
      let payload = null;
      let countOpt = null;
      const filters = [];
      let orderBy = null;
      let rangeFrom = null;
      let rangeTo = null;

      function applyFilters(list) {
        return list.filter((row) =>
          filters.every(([col, val, kind]) =>
            kind === 'in'
              ? val.map(String).includes(String(row[col]))
              : kind === 'ilike'
                ? String(row[col]).toLowerCase() === String(val).replace(/\\(.)/g, '$1').toLowerCase()
                : String(row[col]) === String(val)
          )
        );
      }

      function execute() {
        if (op === 'insert') {
          if (insertFailureFor) {
            const injected = insertFailureFor(table, payload);
            if (injected) return { data: null, error: injected, count: null };
          }
          const toInsert = Array.isArray(payload) ? payload : [payload];
          const inserted = toInsert.map((item) => {
            const row = { ...item };
            if (row.id === undefined) row.id = `id_${++rowSeq}`;
            if (row.created_at === undefined) row.created_at = new Date().toISOString();
            if (row.updated_at === undefined) row.updated_at = new Date().toISOString();
            rows.push(row);
            return row;
          });
          return { data: inserted, error: null, count: null };
        }
        if (op === 'update') {
          const matched = applyFilters(rows);
          for (const row of matched) Object.assign(row, payload);
          return { data: matched, error: null, count: null };
        }
        if (op === 'delete') {
          const matched = applyFilters(rows);
          for (const row of matched) {
            const idx = rows.indexOf(row);
            if (idx !== -1) rows.splice(idx, 1);
          }
          return { data: matched, error: null, count: null };
        }
        // select
        let result = applyFilters(rows);
        if (orderBy) {
          const [col, opts] = orderBy;
          const asc = opts?.ascending !== false;
          result = [...result].sort((a, b) => {
            if (a[col] < b[col]) return asc ? -1 : 1;
            if (a[col] > b[col]) return asc ? 1 : -1;
            return 0;
          });
        }
        const total = result.length;
        if (rangeFrom !== null) result = result.slice(rangeFrom, rangeTo + 1);
        if (countOpt && countOpt.count === 'exact' && countOpt.head) {
          return { data: null, error: null, count: total };
        }
        return { data: result, error: null, count: null };
      }

      const query = {
        select(_cols, opts) {
          if (op === 'select') countOpt = opts || null;
          return query;
        },
        insert(data) {
          op = 'insert';
          payload = data;
          return query;
        },
        update(patch) {
          op = 'update';
          payload = patch;
          return query;
        },
        delete() {
          op = 'delete';
          return query;
        },
        eq(col, val) {
          filters.push([col, val, 'eq']);
          return query;
        },
        ilike(col, val) {
          filters.push([col, val, 'ilike']);
          return query;
        },
        in(col, vals) {
          filters.push([col, vals, 'in']);
          return query;
        },
        order(col, opts) {
          orderBy = [col, opts];
          return query;
        },
        range(from, to) {
          rangeFrom = from;
          rangeTo = to;
          return query;
        },
        maybeSingle() {
          const { data, error } = execute();
          return Promise.resolve({ data: (data && data[0]) ?? null, error: error || null });
        },
        single() {
          const { data, error } = execute();
          return Promise.resolve({ data: (data && data[0]) ?? null, error: error || null });
        },
        // Awaiting the query itself (no maybeSingle/single) resolves
        // the list (or the count, for head queries).
        then(resolve, reject) {
          return Promise.resolve(execute()).then(resolve, reject);
        },
      };
      return query;
    },
  };
}

// Payment record lookup for assertions: the `payments` table rows in
// fakeDb, keyed by Razorpay order id.
function findPayment(orderId) {
  return fakeDb.payments.find((p) => p.razorpay_order_id === orderId) || null;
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
  razorpayOrders.clear();
  stagedPayments.clear();
  paymentsFetchCount = 0;
  currentUserId = 'user-uuid-1';
  fakeDb.orders = [];
  fakeDb.order_items = [];
  fakeDb.payments = [];
  rowSeq = 0;
  insertFailureFor = null;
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

  const record = findPayment(created.order_id);
  assert.equal(record.status, 'paid');
  assert.equal(record.razorpay_payment_id, paymentId);
  assert.ok(record.verified_at);
});

test('verify recovers a stale/tampered signature when Razorpay confirms capture', async () => {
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
  // Signature mismatch must not strand captured money: the
  // server-side Razorpay fetch (captured + order + amount + own
  // row) is authoritative, so this finalizes.
  assert.equal(status, 200);
  assert.equal(data.verified, true);
  const record = findPayment(created.order_id);
  assert.equal(record.status, 'paid');
});

test('verify with a bad signature still rejects not-captured and wrong-amount payments', async () => {
  resetState();
  const created = await createTestOrder();
  stagedPayments.set('pay_badsig_auth', {
    id: 'pay_badsig_auth', order_id: created.order_id,
    amount: created.amount, status: 'authorized',
  });
  const authRes = await postJson('/api/payment/verify', {
    razorpay_order_id: created.order_id,
    razorpay_payment_id: 'pay_badsig_auth',
    razorpay_signature: 'deadbeef',
  });
  assert.equal(authRes.status, 402);
  assert.equal(authRes.data.diagnostic_code, 'razorpay_check:not_captured');

  stagedPayments.set('pay_badsig_amount', {
    id: 'pay_badsig_amount', order_id: created.order_id,
    amount: 100, status: 'captured',
  });
  const amountRes = await postJson('/api/payment/verify', {
    razorpay_order_id: created.order_id,
    razorpay_payment_id: 'pay_badsig_amount',
    razorpay_signature: 'deadbeef',
  });
  assert.equal(amountRes.status, 402);
  assert.equal(amountRes.data.diagnostic_code, 'razorpay_check:amount_mismatch');
  assert.equal(findPayment(created.order_id).status, 'created');
});

test('verify recovers a mixed triple: stale order_id, real captured payment', async () => {
  resetState();
  const stale = await createTestOrder();
  const fresh = await createTestOrder();
  const paymentId = stageCapturedPayment(fresh.order_id, fresh.amount, 'pay_mixed1');
  // Client sends the earlier attempt's order_id + signature with
  // the new attempt's payment_id (many attempts in one session).
  const { status, data } = await postJson('/api/payment/verify', {
    razorpay_order_id: stale.order_id,
    razorpay_payment_id: paymentId,
    razorpay_signature: checkoutSignature(stale.order_id, 'pay_old_attempt'),
  });
  assert.equal(status, 200);
  assert.equal(data.verified, true);
  assert.equal(data.order_id, fresh.order_id);
  assert.equal(findPayment(fresh.order_id).status, 'paid');
  assert.equal(findPayment(stale.order_id).status, 'created');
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
  assert.equal(fakeDb.payments.length, 1);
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

  const record = findPayment(created.order_id);
  assert.equal(record.status, 'created');
});

test('verify rejects missing fields and an order owned by another user', async () => {
  resetState();
  const missing = await postJson('/api/payment/verify', {
    razorpay_order_id: 'order_x',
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

  const record = findPayment(created.order_id);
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

  const record = findPayment(created.order_id);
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

  const record = findPayment(created.order_id);
  assert.equal(record.status, 'failed');
});

// --- Server-side order finalization (2027-01-01 complaint) ---
const TEST_ADDRESS = {
  fullName: 'Test Student', phoneNumber: '9876543210',
  streetAddress: 'K L University Campus', city: 'Vaddeswaram',
  state: 'Andhra Pradesh', pinCode: '522302', landmark: 'KL University',
};

test('verify creates the order server-side; replay does not duplicate', async () => {
  resetState();
  const created = await createTestOrder({ items: SINGLE_TWO_UNITS.items, address: TEST_ADDRESS });
  stageCapturedPayment(created.order_id, created.amount, 'pay_final1');
  const payload = {
    razorpay_order_id: created.order_id,
    razorpay_payment_id: 'pay_final1',
    razorpay_signature: checkoutSignature(created.order_id, 'pay_final1'),
  };
  const first = await postJson('/api/payment/verify', payload);
  assert.equal(first.status, 200, JSON.stringify(first.data));
  assert.equal(first.data.verified, true);
  assert.ok(first.data.order?.id, 'order returned');
  assert.equal(fakeDb.orders.length, 1);
  assert.equal(fakeDb.orders[0].payment_method, 'online');
  assert.equal(fakeDb.orders[0].razorpay_payment_id, 'pay_final1');
  assert.equal(Number(fakeDb.orders[0].total), created.amount / 100);
  assert.equal(fakeDb.order_items.length, 1);
  const second = await postJson('/api/payment/verify', payload);
  assert.equal(second.status, 200);
  assert.equal(second.data.order.id, first.data.order.id);
  assert.equal(fakeDb.orders.length, 1, 'no duplicate order on replay');
});

test('webhook captured creates the order even if browser never returns', async () => {
  resetState();
  const created = await createTestOrder({ items: SINGLE_TWO_UNITS.items, address: TEST_ADDRESS });
  const rawBody = JSON.stringify({
    event: 'payment.captured',
    payload: { payment: { entity: {
      id: 'pay_hook_final', order_id: created.order_id,
      amount: created.amount, status: 'captured',
    } } },
  });
  const { status } = await postRaw('/api/payment/webhook', rawBody, webhookSignature(rawBody));
  assert.equal(status, 200);
  assert.equal(fakeDb.orders.length, 1);
  assert.equal(fakeDb.orders[0].razorpay_payment_id, 'pay_hook_final');
});


// --- Robust finalize against unknown live schema (2027-01-02 stuck) ---
async function verifyPayloadFor(created, paymentId) {
  stageCapturedPayment(created.order_id, created.amount, paymentId);
  return postJson('/api/payment/verify', {
    razorpay_order_id: created.order_id,
    razorpay_payment_id: paymentId,
    razorpay_signature: checkoutSignature(created.order_id, paymentId),
  });
}

test('finalize strips multiple missing orders columns iteratively', async () => {
  resetState();
  const created = await createTestOrder({ items: SINGLE_TWO_UNITS.items, address: TEST_ADDRESS });
  insertFailureFor = (table, payload) => {
    if (table !== 'orders') return null;
    for (const col of ['razorpay_payment_id', 'razorpay_order_id']) {
      if (col in payload) return { code: 'PGRST204',
        message: `Could not find the '${col}' column of 'orders' in the schema cache` };
    }
    return null;
  };
  const res = await verifyPayloadFor(created, 'pay_strip1');
  assert.equal(res.status, 200, JSON.stringify(res.data));
  assert.equal(fakeDb.orders.length, 1);
  assert.equal(fakeDb.order_items.length, 1);
});

test('finalize falls back to legacy payment_method on check constraint', async () => {
  resetState();
  const created = await createTestOrder({ items: SINGLE_TWO_UNITS.items, address: TEST_ADDRESS });
  insertFailureFor = (table, payload) =>
    table === 'orders' && payload.payment_method === 'online'
      ? { code: '23514', message: 'new row violates check constraint "orders_payment_method_check"' }
      : null;
  const res = await verifyPayloadFor(created, 'pay_check1');
  assert.equal(res.status, 200, JSON.stringify(res.data));
  assert.equal(fakeDb.orders.length, 1);
  assert.equal(fakeDb.orders[0].payment_method, 'razorpay');
});

test('order_items failure keeps the paid order confirmed with warning', async () => {
  resetState();
  const created = await createTestOrder({ items: SINGLE_TWO_UNITS.items, address: TEST_ADDRESS });
  insertFailureFor = (table) =>
    table === 'order_items'
      ? { code: '23503', message: 'insert violates foreign key constraint' }
      : null;
  const res = await verifyPayloadFor(created, 'pay_items1');
  assert.equal(res.status, 200, JSON.stringify(res.data));
  assert.equal(res.data.verified, true);
  assert.equal(fakeDb.orders.length, 1, 'paid order must not be deleted');
  assert.equal(res.data.order.items_warning, true);
});

test('hard orders insert failure returns diagnostic code in 502', async () => {
  resetState();
  const created = await createTestOrder({ items: SINGLE_TWO_UNITS.items, address: TEST_ADDRESS });
  insertFailureFor = (table) =>
    table === 'orders'
      ? { code: '42501', message: 'permission denied for table orders' }
      : null;
  const res = await verifyPayloadFor(created, 'pay_hard1');
  assert.equal(res.status, 502);
  assert.equal(res.data.orderPending, true);
  assert.equal(res.data.diagnostic_code, 'orders_insert:42501');
});

// --- Delivery address must survive missing payments.address (2027-01-02) ---
test('address round-trips via items jsonb when payments.address column is missing; webhook finalize keeps it', async () => {
  resetState();
  insertFailureFor = (table, payload) =>
    table === 'payments' && payload && 'address' in payload
      ? { code: 'PGRST204', message: "Could not find the 'address' column of 'payments' in the schema cache" }
      : null;
  const created = await createTestOrder({ items: SINGLE_TWO_UNITS.items, address: TEST_ADDRESS });
  insertFailureFor = null;
  const record = findPayment(created.order_id);
  assert.ok(record, 'payment row saved without address column');
  assert.equal(record.address, undefined, 'column really absent in this simulation');
  // Webhook finalizes with no browser body — address must come from storage.
  const rawBody = JSON.stringify({
    event: 'payment.captured',
    payload: { payment: { entity: {
      id: 'pay_addr1', order_id: created.order_id,
      amount: created.amount, status: 'captured',
    } } },
  });
  const { status } = await postRaw('/api/payment/webhook', rawBody, webhookSignature(rawBody));
  assert.equal(status, 200);
  assert.equal(fakeDb.orders.length, 1);
  assert.match(fakeDb.orders[0].address, /Test Student/);
  assert.match(fakeDb.orders[0].address, /Phone: 9876543210/);
  assert.doesNotMatch(fakeDb.orders[0].address, /ADDRESS TO BE CONFIRMED/);
  assert.equal(fakeDb.order_items.length, 1, 'meta element must not become an order item');
});

test('profile saved address is used when checkout sends no address', async () => {
  resetState();
  fakeDb.users = [{
    id: 'user-uuid-1', name: 'Profile Student', phone: '9123456789',
    email: 'test@example.com', address: 'Hostel Road, Vaddeswaram, Andhra Pradesh - 522302',
  }];
  try {
    const created = await createTestOrder({ items: SINGLE_TWO_UNITS.items });
    const res = await verifyPayloadFor(created, 'pay_addr2');
    assert.equal(res.status, 200, JSON.stringify(res.data));
    assert.match(fakeDb.orders[0].address, /Profile Student/);
    assert.match(fakeDb.orders[0].address, /Hostel Road/);
    assert.match(fakeDb.orders[0].address, /Phone: 9123456789/);
  } finally {
    fakeDb.users = [];
  }
});

test('placeholder address on an existing paid order heals on confirm replay', async () => {
  resetState();
  fakeDb.orders.push({
    id: 'ord-heal', user_id: 'user-uuid-1', total: 694.80, status: 'placed',
    payment_method: 'online', razorpay_payment_id: 'pay_heal',
    address: 'ADDRESS TO BE CONFIRMED - paid online, contact customer',
  });
  fakeDb.payments.push({
    id: 'pay-row-heal', razorpay_order_id: 'order_heal',
    razorpay_payment_id: 'pay_heal', user_id: 'user-uuid-1',
    items: [{ productId: 'prod-1', quantity: 1, unitPrice: 330 },
      { __px_delivery_address: 'Real Student\nK L University Campus\nPhone: 9876543210' }],
    amount: 69480, currency: 'INR', coupon_code: null,
    supabase_order_id: null, status: 'paid',
  });
  const res = await postJson('/api/payment/verify', {
    razorpay_order_id: 'order_heal',
    razorpay_payment_id: 'pay_heal',
    razorpay_signature: checkoutSignature('order_heal', 'pay_heal'),
  });
  assert.equal(res.status, 200, JSON.stringify(res.data));
  assert.match(fakeDb.orders[0].address, /Real Student/);
  assert.doesNotMatch(fakeDb.orders[0].address, /ADDRESS TO BE CONFIRMED/);
});
