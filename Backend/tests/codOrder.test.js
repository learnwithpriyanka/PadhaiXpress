// COD order tests (POST /api/payment/cod-order). node:test +
// node:assert, same stubbing pattern as payment.test.js: Razorpay,
// Supabase and authenticate are stubbed through require.cache BEFORE
// the router loads, so no real service or database is touched and no
// real order is ever placed.
//
// Run: node --test Backend/tests/codOrder.test.js
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const express = require('express');

const BACKEND_DIR = path.join(__dirname, '..');
process.env.RAZORPAY_KEY_ID = 'rzp_test_fake';
process.env.RAZORPAY_KEY_SECRET = 'fake_key_secret';

// prod-1: per-page 2 x 100 pages. Single: 200*1.30+70 = 330.
//         Double: 200*0.75+70 = 220.
// prod-2: per-page 1.5 x 50 pages = 75. Double: 75*0.75+70 = 126.25.
const fakeDb = {
  products: [
    { id: 'prod-1', per_page_price: 2, pages: 100, price: 150 },
    { id: 'prod-2', per_page_price: 1.5, pages: 50, price: 100 },
  ],
  coupons: [],
  lab_pricing_settings: [],
  orders: [],
  order_items: [],
  coupon_usages: [],
  cart_items: [],
  users: [],
};
let rowSeq = 0;
let simulateMissingIdempotencyColumn = false;

function seedCoupons() {
  fakeDb.coupons = [
    { id: 'c1', code: 'SAVE10', discount_type: 'percent', discount_value: 10, is_active: true, expiry_date: null, min_order_value: null, max_uses: null, times_used: 0 },
    { id: 'c2', code: 'FLAT50', discount_type: 'flat', discount_value: 50, is_active: true, expiry_date: null, min_order_value: 500, max_uses: null, times_used: 0 },
    { id: 'c3', code: 'EXPIRED', discount_type: 'percent', discount_value: 20, is_active: true, expiry_date: '2020-01-01', min_order_value: null, max_uses: null, times_used: 0 },
    { id: 'c4', code: 'INACTIVE', discount_type: 'percent', discount_value: 20, is_active: false, expiry_date: null, min_order_value: null, max_uses: null, times_used: 0 },
    { id: 'c5', code: 'MAXED', discount_type: 'flat', discount_value: 10, is_active: true, expiry_date: null, min_order_value: null, max_uses: 1, times_used: 1 },
  ];
}

function makeSupabaseFake() {
  return {
    from(table) {
      if (!fakeDb[table]) fakeDb[table] = [];
      const rows = fakeDb[table];
      let op = 'select';
      let payload = null;
      const filters = [];

      const missingColumn = () =>
        simulateMissingIdempotencyColumn && table === 'orders' &&
        (filters.some(([col]) => col === 'idempotency_key') ||
          (op === 'insert' && payload && !Array.isArray(payload) && 'idempotency_key' in payload));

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
        if (missingColumn()) {
          return { data: null, error: { message: 'column orders.idempotency_key does not exist' } };
        }
        if (op === 'insert') {
          const toInsert = Array.isArray(payload) ? payload : [payload];
          // Unique (user_id, idempotency_key) like migration 008.
          if (table === 'orders') {
            for (const item of toInsert) {
              if (item.idempotency_key &&
                  rows.some((r) => r.user_id === item.user_id && r.idempotency_key === item.idempotency_key)) {
                return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } };
              }
            }
          }
          const inserted = toInsert.map((item) => {
            const row = { ...item };
            if (row.id === undefined) row.id = `id_${++rowSeq}`;
            if (row.created_at === undefined) row.created_at = new Date().toISOString();
            rows.push(row);
            return row;
          });
          return { data: inserted, error: null };
        }
        if (op === 'update') {
          const matched = applyFilters(rows);
          for (const row of matched) Object.assign(row, payload);
          return { data: matched, error: null };
        }
        if (op === 'delete') {
          const matched = applyFilters(rows);
          for (const row of matched) rows.splice(rows.indexOf(row), 1);
          return { data: matched, error: null };
        }
        return { data: applyFilters(rows), error: null };
      }

      const query = {
        select() { return query; },
        insert(data) { op = 'insert'; payload = data; return query; },
        update(patch) { op = 'update'; payload = patch; return query; },
        delete() { op = 'delete'; return query; },
        eq(col, val) { filters.push([col, val, 'eq']); return query; },
        ilike(col, val) { filters.push([col, val, 'ilike']); return query; },
        in(col, vals) { filters.push([col, vals, 'in']); return query; },
        maybeSingle() {
          const { data, error } = execute();
          return Promise.resolve({ data: error ? null : (data?.[0] ?? null), error });
        },
        single() {
          const { data, error } = execute();
          return Promise.resolve({ data: error ? null : (data?.[0] ?? null), error });
        },
        then(resolve, reject) {
          return Promise.resolve(execute()).then(resolve, reject);
        },
      };
      return query;
    },
  };
}

let currentUserId = 'user-uuid-1';
function fakeAuthenticate(req, res, next) {
  if (!req.headers.authorization) return res.status(401).json({ error: 'No token' });
  req.user = { id: currentUserId, email: 'test@example.com' };
  next();
}

function stubModule(resolvedPath, exportsValue) {
  require.cache[resolvedPath] = { id: resolvedPath, filename: resolvedPath, loaded: true, exports: exportsValue };
}
stubModule(require.resolve('razorpay', { paths: [BACKEND_DIR] }), class FakeRazorpay {});
stubModule(path.join(BACKEND_DIR, 'utils', 'supabaseAdmin.js'), {
  getSupabaseAdmin: () => makeSupabaseFake(),
});
stubModule(path.join(BACKEND_DIR, 'middlewares', 'authenticate.js'), fakeAuthenticate);

const paymentRoutes = require('../routes/paymentRoutes');
const { calculateItemBasePrice, priceOrder, clearLabSettingsCache } = require('../utils/pricing');

const app = express();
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
  seedCoupons();
  fakeDb.lab_pricing_settings = [];
  fakeDb.orders = [];
  fakeDb.order_items = [];
  fakeDb.coupon_usages = [];
  fakeDb.cart_items = [{ id: 'cart-1', user_id: 'user-uuid-1', product_id: 'prod-1', quantity: 2 }];
  rowSeq = 0;
  currentUserId = 'user-uuid-1';
  simulateMissingIdempotencyColumn = false;
  clearLabSettingsCache();
}

const ADDRESS = {
  fullName: 'Test Student',
  phoneNumber: '9876543210',
  streetAddress: 'K L University Campus',
  city: 'Vaddeswaram',
  state: 'Andhra Pradesh',
  pinCode: '522302',
  landmark: 'KL University',
};

async function postCod(body, { auth = true } = {}) {
  const res = await fetch(`${base}/api/payment/cod-order`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(auth ? { Authorization: 'Bearer fake-token' } : {}),
    },
    body: JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

test('cod-order requires auth', async () => {
  resetState();
  const { status } = await postCod({ items: [], address: ADDRESS }, { auth: false });
  assert.equal(status, 401);
  assert.equal(fakeDb.orders.length, 0);
});

test('cod-order recomputes the total server-side and ignores client prices/totals', async () => {
  resetState();
  const { status, data } = await postCod({
    items: [{ productId: 'prod-1', quantity: 2, pageType: 'single', price: 1, unitPrice: 1 }],
    address: ADDRESS,
    total: 1,
    discount: 9999,
    idempotencyKey: 'key-tamper-0001',
  });
  assert.equal(status, 201, JSON.stringify(data));
  // Parity with the shared pricing mirror: 330 x2 = 660 subtotal,
  // delivery 40 (<=700), processing 8, tax 26.40 -> 734.40.
  const expected = priceOrder(
    [{ unitPrice: calculateItemBasePrice(fakeDb.products[0], 'single'), quantity: 2 }], null);
  assert.equal(data.order.total, 734.4);
  assert.equal(data.order.total, Math.round(expected.total * 100) / 100);
  assert.equal(data.pricing.subtotal, 660);
  assert.equal(data.pricing.delivery, 40);
  assert.equal(data.pricing.processing, 8);
  assert.equal(data.pricing.tax, 26.4);
  assert.equal(data.order.payment_method, 'cod');
  assert.equal(data.order.status, 'placed');
  assert.equal(data.order.user_id, 'user-uuid-1');
  assert.match(data.order.address, /Test Student\nK L University Campus\nKL University\nVaddeswaram, Andhra Pradesh - 522302\nPhone: 9876543210/);
  // order_items.price is the server unit price, not products.price (150).
  assert.equal(fakeDb.order_items.length, 1);
  assert.equal(fakeDb.order_items[0].price, 330);
  assert.equal(fakeDb.order_items[0].page_type, 'single');
  assert.equal(fakeDb.order_items[0].quantity, 2);
  // Cart consumed.
  assert.equal(fakeDb.cart_items.length, 0);
});

test('cod-order free delivery above the threshold', async () => {
  resetState();
  const { status, data } = await postCod({
    items: [{ productId: 'prod-1', quantity: 3, pageType: 'single' }],
    address: ADDRESS,
    idempotencyKey: 'key-free-delivery',
  });
  assert.equal(status, 201);
  assert.equal(data.pricing.subtotal, 990);
  assert.equal(data.pricing.delivery, 0);
  assert.equal(data.order.total, 1037.6); // 990 + 0 + 8 + 39.60
});

test('cod-order uses admin lab pricing settings when configured', async () => {
  resetState();
  fakeDb.lab_pricing_settings = [{ id: 1, binding_charge: 100 }];
  clearLabSettingsCache();
  const { status, data } = await postCod({
    items: [{ productId: 'prod-1', quantity: 1, pageType: 'single' }],
    address: ADDRESS,
    idempotencyKey: 'key-custom-settings',
  });
  assert.equal(status, 201, JSON.stringify(data));
  assert.equal(fakeDb.order_items[0].price, 360); // 200*1.30 + 100
  assert.equal(data.order.total, 422.4); // 360 + 40 + 8 + 14.40
});

test('cod-order revalidates coupon server-side and records usage once', async () => {
  resetState();
  const { status, data } = await postCod({
    items: [{ productId: 'prod-1', quantity: 2, pageType: 'single' }],
    address: ADDRESS,
    couponCode: 'save10', // case-insensitive, like checkout
    idempotencyKey: 'key-coupon-0001',
  });
  assert.equal(status, 201, JSON.stringify(data));
  assert.equal(data.pricing.discount, 66);
  assert.equal(data.order.total, 668.4); // 660-66 + 40 + 8 + 26.40
  assert.equal(fakeDb.coupon_usages.length, 1);
  assert.equal(fakeDb.coupon_usages[0].coupon_code, 'SAVE10');
  assert.equal(fakeDb.coupon_usages[0].discount_amount, 66);
  assert.equal(fakeDb.coupon_usages[0].order_id, String(data.order.id));
  assert.equal(fakeDb.coupons.find((c) => c.code === 'SAVE10').times_used, 1);
});

test('cod-order rejects expired / inactive / maxed / below-minimum coupons', async () => {
  resetState();
  for (const [code, pattern] of [
    ['EXPIRED', /expired/i],
    ['INACTIVE', /Invalid or expired/i],
    ['MAXED', /usage limit/i],
    ['NOPE', /Invalid or expired/i],
  ]) {
    const { status, data } = await postCod({
      items: [{ productId: 'prod-1', quantity: 2, pageType: 'single' }],
      address: ADDRESS, couponCode: code, idempotencyKey: `key-${code}-0001`,
    });
    assert.equal(status, 400, code);
    assert.match(data.error, pattern);
  }
  const belowMin = await postCod({
    items: [{ productId: 'prod-2', quantity: 1, pageType: 'double' }], // 126.25 < 500
    address: ADDRESS, couponCode: 'FLAT50', idempotencyKey: 'key-flat50-min',
  });
  assert.equal(belowMin.status, 400);
  assert.match(belowMin.data.error, /Minimum order value/);
  assert.equal(fakeDb.orders.length, 0);
  assert.equal(fakeDb.coupon_usages.length, 0);
});

test('cod-order validates address, phone, PIN, items and quantities', async () => {
  resetState();
  const cases = [
    [{ items: [{ productId: 'prod-1', quantity: 1 }], address: { ...ADDRESS, phoneNumber: '12345' } }, /mobile/i],
    [{ items: [{ productId: 'prod-1', quantity: 1 }], address: { ...ADDRESS, phoneNumber: '1234567890' } }, /mobile/i],
    [{ items: [{ productId: 'prod-1', quantity: 1 }], address: { ...ADDRESS, pinCode: '52230' } }, /PIN/i],
    [{ items: [{ productId: 'prod-1', quantity: 1 }], address: { ...ADDRESS, fullName: ' ' } }, /address/i],
    [{ items: [{ productId: 'prod-1', quantity: 1 }] }, /address/i],
    [{ items: [], address: ADDRESS }, /Items/i],
    [{ items: [{ productId: 'prod-1', quantity: 0 }], address: ADDRESS }, /quantity/i],
    [{ items: [{ productId: 'prod-1', quantity: 101 }], address: ADDRESS }, /quantity/i],
    [{ items: [{ productId: 'prod-1', quantity: 1.5 }], address: ADDRESS }, /quantity/i],
    [{ items: [{ productId: 'prod-1', quantity: 1, pageType: 'triple' }], address: ADDRESS }, /pageType/i],
    [{ items: [{ productId: 'no-such', quantity: 1 }], address: ADDRESS }, /Product not found/i],
  ];
  for (const [body, pattern] of cases) {
    const { status, data } = await postCod(body);
    assert.equal(status, 400, JSON.stringify(body));
    assert.match(data.error, pattern);
  }
  assert.equal(fakeDb.orders.length, 0);
});

test('cod-order accepts +91 phone prefix and stores the 10-digit number', async () => {
  resetState();
  const { status, data } = await postCod({
    items: [{ productId: 'prod-1', quantity: 1, pageType: 'double' }],
    address: { ...ADDRESS, phoneNumber: '+91 98765 43210' },
    idempotencyKey: 'key-phone-prefix',
  });
  assert.equal(status, 201, JSON.stringify(data));
  assert.match(data.order.address, /Phone: 9876543210/);
  assert.equal(data.order.total, 276.8); // 220 + 40 + 8 + 8.80
});

test('cod-order is idempotent: same user + key returns the existing order', async () => {
  resetState();
  const body = {
    items: [{ productId: 'prod-1', quantity: 2, pageType: 'single' }],
    address: ADDRESS, couponCode: 'SAVE10', idempotencyKey: 'key-replay-0001',
  };
  const first = await postCod(body);
  assert.equal(first.status, 201);
  const second = await postCod(body);
  assert.equal(second.status, 200);
  assert.equal(second.data.idempotentReplay, true);
  assert.equal(second.data.order.id, first.data.order.id);
  assert.equal(fakeDb.orders.length, 1);
  assert.equal(fakeDb.order_items.length, 1);
  assert.equal(fakeDb.coupon_usages.length, 1);
  assert.equal(fakeDb.coupons.find((c) => c.code === 'SAVE10').times_used, 1);

  // A different key is a genuinely new order.
  const third = await postCod({ ...body, idempotencyKey: 'key-replay-0002' });
  assert.equal(third.status, 201);
  assert.notEqual(third.data.order.id, first.data.order.id);
  assert.equal(fakeDb.orders.length, 2);
});

test('cod-order idempotency still guards duplicates before migration 008 runs', async () => {
  resetState();
  simulateMissingIdempotencyColumn = true;
  const body = {
    items: [{ productId: 'prod-1', quantity: 1, pageType: 'double' }],
    address: ADDRESS, idempotencyKey: 'key-pre-migration',
  };
  const first = await postCod(body);
  assert.equal(first.status, 201, JSON.stringify(first.data));
  const second = await postCod(body);
  assert.equal(second.status, 200);
  assert.equal(second.data.order.id, first.data.order.id);
  assert.equal(fakeDb.orders.length, 1);
});
