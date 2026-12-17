// Run: npm test
const test = require('node:test');
const assert = require('node:assert');
const mem = {};
global.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };
global.window = {};
['config', 'i18n', 'places', 'pricing', 'store', 'contact', 'email', 'booking'].forEach((f) => require('../js/' + f + '.js'));
const PG = window.PG;

test('booking no. is normalised', () => {
  assert.strictEqual(PG.booking.normalizeId('pg-1234'), 'PG-1234');
  assert.strictEqual(PG.booking.normalizeId(' PG1234 '), 'PG-1234');
  assert.strictEqual(PG.booking.normalizeId('1234'), 'PG-1234');
  assert.strictEqual(PG.booking.normalizeId('PG-12'), null);
  assert.strictEqual(PG.booking.normalizeId('hello'), null);
});

test('lookup needs booking no. + matching email (case-insensitive)', async () => {
  await PG.store.create({ id: 'PG-4321', token: 'abc', email: 'Tourist@Mail.com', status: 'pending' });
  const b = await PG.booking.lookup('pg4321', ' tourist@mail.com ');
  assert.strictEqual(b.token, 'abc');
  await assert.rejects(PG.booking.lookup('PG-4321', 'other@mail.com'), /errFindNone/);
  await assert.rejects(PG.booking.lookup('PG-9999', 'tourist@mail.com'), /errFindNone/);
  await assert.rejects(PG.booking.lookup('xx', 'tourist@mail.com'), /errFindId/);
  await assert.rejects(PG.booking.lookup('PG-4321', 'nope'), /errEmail/);
});
