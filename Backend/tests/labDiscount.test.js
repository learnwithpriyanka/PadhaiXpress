const { test } = require('node:test');
const assert = require('node:assert');
const { calculateItemBasePrice, priceOrder, DEFAULT_LAB_SETTINGS } = require('../utils/pricing');

const settings = { ...DEFAULT_LAB_SETTINGS, discount_percent: 10 };
const book = { per_page_price: 1, pages: 150 }; // double-side original 182.50

test('global discount applies when book has no override', () => {
  assert.strictEqual(calculateItemBasePrice(book, 'double', settings), 164.25);
  assert.strictEqual(calculateItemBasePrice({ ...book, discount_percent: null }, 'double', settings), 164.25);
});

test('per-book override wins, including 0 = no discount', () => {
  assert.strictEqual(calculateItemBasePrice({ ...book, discount_percent: 5 }, 'double', settings), 173.38);
  assert.strictEqual(calculateItemBasePrice({ ...book, discount_percent: 0 }, 'double', settings), 182.5);
});

test('no discount before migration 010 (code default 0)', () => {
  assert.strictEqual(calculateItemBasePrice(book, 'double', DEFAULT_LAB_SETTINGS), 182.5);
});

test('coupon applies on top of discounted subtotal', () => {
  const p = priceOrder([{ unitPrice: 164.25, quantity: 2 }], { discount_type: 'percent', discount_value: 10 }, settings);
  assert.strictEqual(p.subtotal, 328.5);
  assert.strictEqual(p.discount, 33);
});

test('master switch OFF = no discount anywhere, even per-book override', () => {
  const off = { ...settings, discount_enabled: false };
  assert.strictEqual(calculateItemBasePrice(book, 'double', off), 182.5);
  assert.strictEqual(calculateItemBasePrice({ ...book, discount_percent: 15 }, 'double', off), 182.5);
  assert.strictEqual(calculateItemBasePrice({ ...book, discount_percent: 15 }, 'double', settings), 155.13);
});

const { maxDiscountPercent } = require('../utils/pricing');

test('banner max discount: highest per-book override wins over global', () => {
  const books = [{ discount_percent: null }, { discount_percent: 25 }, { discount_percent: 5 }];
  assert.strictEqual(maxDiscountPercent({ ...settings, discount_percent: 20 }, books), 25);
});

test('banner max discount: global shows when it is the highest effective', () => {
  const books = [{ discount_percent: null }, { discount_percent: 5 }];
  assert.strictEqual(maxDiscountPercent({ ...settings, discount_percent: 20 }, books), 20);
});

test('banner max discount: never higher than a real book (all overridden lower)', () => {
  const books = [{ discount_percent: 5 }, { discount_percent: 0 }];
  assert.strictEqual(maxDiscountPercent({ ...settings, discount_percent: 20 }, books), 5);
});

test('banner max discount: OFF switch = 0, no books = global', () => {
  assert.strictEqual(maxDiscountPercent({ ...settings, discount_enabled: false }, [{ discount_percent: 50 }]), 0);
  assert.strictEqual(maxDiscountPercent({ ...settings, discount_percent: 20 }, []), 20);
});
