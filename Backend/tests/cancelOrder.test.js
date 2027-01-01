// Order-cancel rule tests (POST /api/auth/orders/:id/cancel).
// Rule (Navnit, 2027-01-01): cancel allowed only while Placed;
// Printed or beyond must be refused server-side. Supabase and
// authenticate are stubbed through require.cache before the router
// loads, so no real database is touched.
//
// Run: node --test Backend/tests/cancelOrder.test.js
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const express = require('express');

const BACKEND_DIR = path.join(__dirname, '..');

const fakeDb = {
  orders: [
    { id: 'reg-placed', user_id: 'user-1', status: 'placed' },
    { id: 'reg-paid', user_id: 'user-1', status: 'paid' },
    { id: 'reg-printed', user_id: 'user-1', status: 'printed' },
    { id: 'reg-delivered', user_id: 'user-1', status: 'delivered' },
    { id: 'reg-other', user_id: 'user-2', status: 'placed' },
  ],
  custom_workbook_orders: [
    { id: 'cus-placed', user_id: 'user-1', status: 'placed' },
    { id: 'cus-accepted', user_id: 'user-1', status: 'accepted_by_printer' },
    { id: 'cus-printing', user_id: 'user-1', status: 'printing' },
    { id: 'cus-cancelled', user_id: 'user-1', status: 'cancelled' },
  ],
};

// Minimal chainable Supabase stub supporting the queries cancelOrder uses:
// update(patch).eq().eq().in().select() and select().eq().eq().maybeSingle()
function makeQuery(table) {
  const filters = [];
  let patch = null;
  const q = {
    update(p) { patch = p; return q; },
    select() { return q; },
    eq(col, val) { filters.push((r) => r[col] === val); return q; },
    in(col, vals) { filters.push((r) => vals.includes(r[col])); return q; },
    async maybeSingle() {
      const row = fakeDb[table].find((r) => filters.every((f) => f(r)));
      return { data: row || null, error: null };
    },
    then(resolve) {
      const rows = fakeDb[table].filter((r) => filters.every((f) => f(r)));
      if (patch) rows.forEach((r) => Object.assign(r, patch));
      resolve({ data: rows, error: null });
    },
  };
  return q;
}
const fakeSupabase = { from: (table) => makeQuery(table) };

function stub(modulePath, exports) {
  const resolved = require.resolve(modulePath);
  require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports };
}
stub(path.join(BACKEND_DIR, 'utils/supabaseAdmin.js'), {
  getSupabaseAdmin: () => fakeSupabase,
});
stub(path.join(BACKEND_DIR, 'middlewares/authenticate.js'), (req, res, next) => {
  req.user = { id: 'user-1' };
  next();
});

const authRoutes = require(path.join(BACKEND_DIR, 'routes/authRoutes.js'));
let server;
let base;
before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

async function cancel(id, type) {
  const res = await fetch(`${base}/api/auth/orders/${id}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type }),
  });
  return { status: res.status, body: await res.json() };
}
const row = (table, id) => fakeDb[table].find((r) => r.id === id);

test('regular Placed order can be cancelled', async () => {
  const r = await cancel('reg-placed', 'regular');
  assert.equal(r.status, 200);
  assert.equal(row('orders', 'reg-placed').status, 'cancelled');
});

test('regular paid (online, pre-print) order can be cancelled', async () => {
  const r = await cancel('reg-paid', 'regular');
  assert.equal(r.status, 200);
  assert.equal(row('orders', 'reg-paid').status, 'cancelled');
});

test('regular Printed order is refused with 409 and unchanged', async () => {
  const r = await cancel('reg-printed', 'regular');
  assert.equal(r.status, 409);
  assert.equal(row('orders', 'reg-printed').status, 'printed');
});

test('regular Delivered order is refused with 409', async () => {
  const r = await cancel('reg-delivered', 'regular');
  assert.equal(r.status, 409);
  assert.equal(row('orders', 'reg-delivered').status, 'delivered');
});

test('custom Placed and accepted_by_printer can be cancelled', async () => {
  assert.equal((await cancel('cus-placed', 'custom')).status, 200);
  assert.equal((await cancel('cus-accepted', 'custom')).status, 200);
});

test('custom printing (Printed stage) is refused with 409', async () => {
  const r = await cancel('cus-printing', 'custom');
  assert.equal(r.status, 409);
  assert.equal(row('custom_workbook_orders', 'cus-printing').status, 'printing');
});

test('already cancelled returns 409', async () => {
  assert.equal((await cancel('cus-cancelled', 'custom')).status, 409);
});

test("another user's order returns 404 and is unchanged", async () => {
  const r = await cancel('reg-other', 'regular');
  assert.equal(r.status, 404);
  assert.equal(row('orders', 'reg-other').status, 'placed');
});

test('invalid type returns 400', async () => {
  assert.equal((await cancel('reg-printed', 'bogus')).status, 400);
});
