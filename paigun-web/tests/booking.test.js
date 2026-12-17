// Run: npm test
const test = require('node:test');
const assert = require('node:assert');
global.window = {};
['config', 'i18n', 'places', 'pricing', 'store', 'contact', 'email', 'booking'].forEach((f) => require('../js/' + f + '.js'));
const { validate, earliestDate, canCustomerCancel } = window.PG.booking;
const base = { from: 'bkk', to: 'suk', name: 'A', email: 'a@b.co', phone: '1' };
const now = new Date('2026-12-17T20:00:00Z'); // 03:00 on 18 Dec in Bangkok

test('earliest date is tomorrow in Bangkok time', () => assert.strictEqual(earliestDate(now), '2026-12-19'));
test('same-day booking is rejected', () => assert.strictEqual(validate({ ...base, date: '2026-12-18' }, now), 'errAdvance'));
test('past date is rejected', () => assert.strictEqual(validate({ ...base, date: '2026-12-01' }, now), 'errAdvance'));
test('1 day ahead is accepted', () => assert.strictEqual(validate({ ...base, date: '2026-12-19' }, now), null));
test('customer can cancel only while pending', () => {
  assert.ok(canCustomerCancel({ status: 'pending' }));
  assert.ok(!canCustomerCancel({ status: 'confirmed' }));
  assert.ok(!canCustomerCancel({ status: 'cancelled' }));
});
