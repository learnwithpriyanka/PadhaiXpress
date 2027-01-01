// Rate-limiter regression tests (2027-01-02 rate_limit:429 on a
// paid order). Mounts the exact production limiters the way
// server.js does and proves:
//  - payment verify is exempt from the general write bucket
//    (300/15min/IP): 310 confirmations from one IP all pass;
//  - verify is keyed per payment_id with a generous ceiling:
//    70 confirmations of the SAME payment pass (old cap was
//    60/IP total, which polling + Confirm taps exhausted);
//  - create-order stays strict (10/15min/IP, 11th is 429).
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const express = require('express');
const {
  apiLimiter,
  paymentLimiter,
  paymentVerifyLimiter,
  paymentVerifyKey,
  isPaymentVerifyPath,
} = require('../utils/rateLimiters');

let server;
let base;

before(async () => {
  const app = express();
  app.set('trust proxy', 1); // same as server.js (Hostinger proxy)
  app.use(express.json());
  app.use('/api/', apiLimiter);
  app.use('/api/payment/create-order', paymentLimiter);
  app.use('/api/payment/verify', paymentVerifyLimiter);
  app.use('/api/print/orders/:id/verify', paymentVerifyLimiter);
  app.post('/api/payment/verify', (req, res) => res.json({ verified: true }));
  app.post('/api/print/orders/:id/verify', (req, res) => res.json({ verified: true }));
  app.post('/api/payment/create-order', (req, res) => res.json({ ok: true }));
  app.post('/api/other-write', (req, res) => res.json({ ok: true }));
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

async function post(path, body) {
  const res = await fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  return res.status;
}

test('verify path detection covers lab + print confirmations only', () => {
  assert.equal(isPaymentVerifyPath('/api/payment/verify'), true);
  assert.equal(isPaymentVerifyPath('/api/print/orders/abc-123/verify'), true);
  assert.equal(isPaymentVerifyPath('/api/payment/create-order'), false);
  assert.equal(isPaymentVerifyPath('/api/payment/verify/extra'), false);
  assert.equal(isPaymentVerifyPath('/api/auth/orders/1/cancel'), false);
});

test('verify key is per payment_id, IP fallback otherwise', () => {
  assert.equal(
    paymentVerifyKey({ body: { razorpay_payment_id: 'pay_UJABCYRyTGwdEF' }, ip: '1.2.3.4' }),
    'verify:pay_UJABCYRyTGwdEF'
  );
  assert.match(paymentVerifyKey({ body: {}, ip: '1.2.3.4' }), /^verify-ip:/);
  assert.match(
    paymentVerifyKey({ body: { razorpay_payment_id: 'not-a-payment' }, ip: '1.2.3.4' }),
    /^verify-ip:/
  );
});

test('310 verify confirmations from one IP never 429 (exempt from write bucket)', async () => {
  for (let i = 0; i < 310; i++) {
    const status = await post('/api/payment/verify', {
      razorpay_payment_id: `pay_TEST${String(i).padStart(6, '0')}`,
    });
    assert.equal(status, 200, `verify #${i + 1} should pass`);
  }
});

test('70 confirmations of the same payment pass (old 60/IP cap is gone)', async () => {
  for (let i = 0; i < 70; i++) {
    const status = await post('/api/payment/verify', {
      razorpay_payment_id: 'pay_UJABCYRyTGwdEF',
    });
    assert.equal(status, 200, `confirm #${i + 1} should pass`);
  }
});

test('print verify is exempt too', async () => {
  for (let i = 0; i < 65; i++) {
    const status = await post('/api/print/orders/order-1/verify', {
      razorpay_payment_id: 'pay_PRINTTEST123',
    });
    assert.equal(status, 200, `print confirm #${i + 1} should pass`);
  }
});

test('create-order stays strict: 11th attempt in window is 429', async () => {
  let last;
  for (let i = 0; i < 11; i++) last = await post('/api/payment/create-order', {});
  assert.equal(last, 429);
});
