// Rate-limit REMOVAL regression tests (owner instruction
// 2027-01-02: "rate limit wala extra layer hata do, payment pehle
// jaisa karo"). The limiter layer blocked admin pages and a real
// paid order's confirmation (rate_limit:429), so it was removed
// entirely: server.js mounts no limiter and utils/rateLimiters.js
// exports pass-through no-ops. These tests prove nothing 429s.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const {
  apiLimiter,
  contactLimiter,
  paymentLimiter,
  paymentVerifyLimiter,
} = require('../utils/rateLimiters');

let server;
let base;

before(async () => {
  const app = express();
  app.use(express.json());
  // Even if something mounted these again, they must not limit.
  app.use('/api/', apiLimiter);
  app.use('/api/contact', contactLimiter);
  app.use('/api/payment/create-order', paymentLimiter);
  app.use('/api/payment/verify', paymentVerifyLimiter);
  app.post('/api/payment/verify', (req, res) => res.json({ verified: true }));
  app.post('/api/payment/create-order', (req, res) => res.json({ ok: true }));
  app.post('/api/contact', (req, res) => res.json({ ok: true }));
  app.get('/api/admin/orders', (req, res) => res.json({ ok: true }));
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

async function post(pathname, body) {
  const res = await fetch(base + pathname, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  return res.status;
}

test('server.js mounts no rate limiter', () => {
  const serverSrc = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.doesNotMatch(serverSrc, /rateLimiters|apiLimiter|paymentLimiter|contactLimiter/);
});

test('500 payment confirmations never 429', async () => {
  for (let i = 0; i < 500; i++) {
    const status = await post('/api/payment/verify', {
      razorpay_payment_id: 'pay_UJAMqGCbRI6PAF',
    });
    assert.equal(status, 200, `verify #${i + 1} should pass`);
  }
});

test('create-order and contact are not limited either', async () => {
  for (let i = 0; i < 50; i++) {
    assert.equal(await post('/api/payment/create-order', {}), 200);
    assert.equal(await post('/api/contact', {}), 200);
  }
});

test('admin reads never block', async () => {
  for (let i = 0; i < 200; i++) {
    const res = await fetch(base + '/api/admin/orders');
    assert.equal(res.status, 200);
  }
});
