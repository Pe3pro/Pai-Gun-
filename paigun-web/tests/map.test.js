// Run: npm test
const test = require('node:test');
const assert = require('node:assert');
global.window = {};
['config', 'i18n', 'i18n-map', 'places', 'pricing', 'geo', 'store', 'contact', 'email', 'booking'].forEach((f) => require('../js/' + f + '.js'));
const PG = window.PG;
const pin = PG.makePin(13.7437, 100.5446, 'Centara Grand at CentralWorld');

test('pins and presets resolve and compare', () => {
  assert.strictEqual(PG.placeName(pin, 'th'), 'Centara Grand at CentralWorld');
  assert.ok(PG.samePlace(pin, PG.makePin(13.7438, 100.5447, 'x')));   // ~15 m apart
  assert.ok(!PG.samePlace(pin, 'siam'));                               // ~1 km apart
  assert.ok(PG.samePlace('bkk', 'bkk'));
});
test('airport exact points: pickup vs drop-off', () => {
  assert.deepStrictEqual(PG.pointsFor('bkk', 'from').map((p) => p.id), ['meet', 'l1g4', 'l1g8']);
  assert.deepStrictEqual(PG.pointsFor('dmk', 'to').map((p) => p.id), ['t1dep', 't2dep']);
  assert.strictEqual(PG.pointsFor(pin, 'from').length, 0);
  PG.places.forEach((p) => (p.points || []).forEach((pt) => assert.ok(PG.pointSources[pt.src], p.id + '/' + pt.id + ' has a source')));
});
test('stop text joins place, point and note', () => {
  const b = { from: 'bkk', fromPoint: 'l1g4', to: pin, toDetail: 'Tower B' };
  assert.strictEqual(PG.stopText(b, 'from', 'en'), 'Suvarnabhumi Airport (BKK) · Level 1, Gate 4 (outer curb) – app car pickup zone');
  assert.strictEqual(PG.stopText(b, 'to', 'en'), 'Centara Grand at CentralWorld · Tower B');
});
test('validate: same pin twice is rejected', () => {
  const now = new Date('2026-12-17T08:00:00Z');
  const base = { name: 'A', email: 'a@b.co', phone: '1', date: '2026-12-20' };
  assert.strictEqual(PG.booking.validate({ ...base, from: pin, to: PG.makePin(13.74371, 100.54461, 'y') }, now), 'errSame');
  assert.strictEqual(PG.booking.validate({ ...base, from: 'bkk', to: pin }, now), null);
});
test('route: road km from OSRM, estimate when it fails', async () => {
  global.fetch = async () => ({ ok: true, json: async () => ({ routes: [{ distance: 31420, duration: 2460, geometry: { coordinates: [[100.75, 13.69], [100.54, 13.74]] } }] }) });
  const r = await PG.geo.route('bkk', pin);
  assert.deepStrictEqual([r.km, r.minutes, r.source, r.line[0]], [31, 41, 'road', [13.69, 100.75]]);
  global.fetch = async () => { throw new Error('offline'); };
  const e = await PG.geo.route('dmk', pin);
  assert.strictEqual(e.source, 'estimate');
  assert.strictEqual(e.km, PG.pricing.estimateKm(PG.place('dmk'), pin));
});
test('search needs 3+ chars and survives a dead service', async () => {
  global.fetch = async () => { throw new Error('offline'); };
  assert.deepStrictEqual(await PG.geo.search('ce'), []);
  assert.deepStrictEqual(await PG.geo.search('centara'), []);
});
