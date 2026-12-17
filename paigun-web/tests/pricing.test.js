// Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
global.window = {};
require('../js/config.js'); require('../js/places.js'); require('../js/pricing.js');
const { fare, estimateKm } = window.PG.pricing;

test('minimum fare 300 THB', () => { assert.strictEqual(fare(3, 'sedan'), 300); assert.strictEqual(fare(1, 'sedan'), 300); });
test('60 THB first 2 km + 13 THB/km', () => { assert.strictEqual(fare(30, 'sedan'), 420); }); // 60 + 13*28 = 424 -> 420
test('van x1.3', () => { assert.strictEqual(fare(30, 'van'), 550); }); // 424*1.3 = 551.2 -> 550
test('van minimum is 300 x 1.3', () => { assert.strictEqual(fare(5, 'van'), 390); });
test('BKK -> Pattaya estimate is in a sane range', () => {
  const km = estimateKm(window.PG.place('bkk'), window.PG.place('pattaya'));
  assert.ok(km > 90 && km < 160, 'km=' + km);
});
