const { test } = require('node:test');
const assert = require('node:assert');
const { sanitizeAnnouncementItems, DEFAULT_ANNOUNCEMENT_ITEMS } = require('../utils/announcement');

test('defaults are truthful site items, all enabled', () => {
  assert.ok(DEFAULT_ANNOUNCEMENT_ITEMS.length >= 5);
  assert.ok(DEFAULT_ANNOUNCEMENT_ITEMS.every((i) => i.enabled && i.text));
  assert.ok(!DEFAULT_ANNOUNCEMENT_ITEMS.some((i) => /2\/PAGE|RECYCLE/i.test(i.text)));
});
test('sanitize strips HTML, trims, drops empty', () => {
  const r = sanitizeAnnouncementItems(['  <b>OFFER</b>  50% OFF ', '', '   ', { text: 'X', enabled: false }]);
  assert.deepEqual(r.items, [
    { text: 'OFFER 50% OFF', enabled: true },
    { text: 'X', enabled: false },
  ]);
});
test('sanitize caps text length and rejects too many / non-array', () => {
  assert.equal(sanitizeAnnouncementItems(['a'.repeat(200)]).items[0].text.length, 80);
  assert.ok(sanitizeAnnouncementItems(Array(21).fill('x')).error);
  assert.ok(sanitizeAnnouncementItems('nope').error);
});
