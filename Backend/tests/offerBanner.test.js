const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULT_LAB_SETTINGS, sanitizeOfferText } = require('../utils/pricing');

test('offer banner defaults: ON, New Year title, no coupon', () => {
  assert.equal(DEFAULT_LAB_SETTINGS.offer_banner_enabled, true);
  assert.equal(DEFAULT_LAB_SETTINGS.offer_title, 'New Year Special Offer');
  assert.equal(DEFAULT_LAB_SETTINGS.offer_coupon_code, '');
});

test('sanitizeOfferText strips tags, collapses spaces, caps length', () => {
  assert.equal(sanitizeOfferText('  <b>Diwali</b>   Offer ', 80), 'Diwali Offer');
  assert.equal(sanitizeOfferText('x'.repeat(100), 30).length, 30);
  assert.equal(sanitizeOfferText(null, 80), '');
  assert.equal(sanitizeOfferText(undefined, 80), '');
});
