const { test } = require('node:test');
const assert = require('node:assert');
const { normalizePrintItems, pricePrintOrder, DEFAULT_PRINT_SETTINGS } = require('../utils/printPricing');
const book = (o={}) => ({ fileName:'a.pdf', storagePath:'u/d/a.pdf', pages:100, copies:1, bindingType:'spiral', colourMode:'bw', sideType:'single', ...o });
test('bw single spiral: 100*1 + 40 = 140 subtotal', () => {
  const r = pricePrintOrder([book()], DEFAULT_PRINT_SETTINGS);
  assert.equal(r.subtotal, 140); assert.equal(r.deliveryCharge, 40);
  assert.equal(r.total, Math.round((140+8+40+(148*0.04))*100)/100);
});
test('colour double copies + book binding', () => {
  const r = pricePrintOrder([book({pages:50,copies:2,colourMode:'colour',sideType:'double',bindingType:'book'})], DEFAULT_PRINT_SETTINGS);
  assert.equal(r.items[0].printingCharge, 400); assert.equal(r.items[0].bindingCharge, 120);
  assert.equal(r.deliveryCharge, 0); // above free threshold
});
test('multiple books sum', () => {
  const r = pricePrintOrder([book(), book({pages:10,bindingType:'tape',sideType:'double'})], DEFAULT_PRINT_SETTINGS);
  assert.equal(r.subtotal, 140 + 8 + 30);
});
test('admin settings override defaults', () => {
  const r = pricePrintOrder([book()], { ...DEFAULT_PRINT_SETTINGS, bw_single_rate: 2 });
  assert.equal(r.items[0].printingCharge, 200);
});
test('validation rejects bad input', () => {
  assert.ok(normalizePrintItems([]).error);
  assert.ok(normalizePrintItems([book({pages:0})]).error);
  assert.ok(normalizePrintItems([book({bindingType:'gold'})]).error);
  assert.ok(normalizePrintItems([book({storagePath:''})]).error);
  assert.equal(normalizePrintItems([book()]).value.length, 1);
});

const { computePrinterPayout } = require('../utils/printPricing');
test('printer payout: bw single spiral 100p = 100*0.7 + 28 = 98, below customer 140', () => {
  const r = computePrinterPayout([book()], DEFAULT_PRINT_SETTINGS);
  assert.equal(r.total, 98); assert.equal(r.perItem[0], 98);
  assert.ok(r.total < pricePrintOrder([book()], DEFAULT_PRINT_SETTINGS).subtotal);
});
test('printer payout: colour double copies + book, multiple books, missing settings fallback', () => {
  const items = [book({pages:50,copies:2,colourMode:'colour',sideType:'double',bindingType:'book'}), book({pages:10,bindingType:'none',sideType:'double'})];
  const r = computePrinterPayout(items, null); // defaults fallback, no crash
  assert.equal(r.perItem[0], 50*2*2.8 + 42*2);
  assert.equal(r.perItem[1], 10*0.5);
  assert.equal(r.total, Math.round((r.perItem[0]+r.perItem[1])*100)/100);
  assert.deepEqual(computePrinterPayout(null, null), { total: 0, perItem: [] });
});
