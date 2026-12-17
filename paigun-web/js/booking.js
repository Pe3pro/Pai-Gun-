/*
 * Booking lifecycle (no auto-cancel: every cancel is a manual button press):
 *   create -> pending (customer messages the driver to confirm)   [email: request]
 *   pending -> confirmed (admin, after chatting = deal with driver) [email: confirmed]
 *   pending -> cancelled (customer link or admin)                  [email: cancelled]
 *   confirmed -> cancelled (admin only; customer arranges it with the driver)
 * Bookings must be made at least config.minDaysAhead days ahead (Bangkok date).
 */
(function (PG) {
  var EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

  function randomId() {
    var id, tries = 0;
    do { id = 'PG-' + (1000 + Math.floor(Math.random() * 9000)); tries++; }
    while (PG.store.exists && PG.store.exists(id) && tries < 50);
    return id;
  }
  function randomToken() {
    var a = new Uint8Array(12); (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
  }

  // Bangkok (UTC+7) calendar date, YYYY-MM-DD, offset by `days`.
  function bkkDate(days, now) {
    return new Date((now || new Date()).getTime() + 7 * 3600e3 + (days || 0) * 86400e3).toISOString().slice(0, 10);
  }
  function earliestDate(now) { return bkkDate(PG.config.minDaysAhead, now); }

  // Returns an i18n error key, or null if valid.
  function validate(d, now) {
    if (!d.from || !d.to) return 'errPick';
    if (PG.samePlace(d.from, d.to)) return 'errSame';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date || '') || d.date < earliestDate(now)) return 'errAdvance';
    if (!d.name.trim() || !d.email.trim() || !d.phone.trim()) return 'errReq';
    if (!EMAIL_RE.test(d.email.trim())) return 'errEmail';
    return null;
  }

  function create(d) {
    var err = validate(d);
    if (err) return Promise.reject(new Error(err));
    // Road km from the map route when we have it, else the straight-line estimate. (Supabase recomputes server-side.)
    var km = d.km > 0 ? Math.round(d.km) : PG.pricing.estimateKm(PG.place(d.from), PG.place(d.to));
    var q = { km: km, price: PG.pricing.fare(km, d.vehicle) };
    var now = new Date();
    var b = {
      id: randomId(), token: randomToken(),
      from: d.from, to: d.to, km: q.km,
      fromPoint: d.fromPoint || '', toPoint: d.toPoint || '',
      fromDetail: (d.fromDetail || '').trim().slice(0, 120), toDetail: (d.toDetail || '').trim().slice(0, 120), vehicle: d.vehicle, price: q.price,
      date: d.date, time: d.time, pax: d.pax,
      name: d.name.trim(), email: d.email.trim(), phone: d.phone.trim(), note: (d.note || '').trim(),
      lang: PG.lang, status: 'pending', contacted: false, contactChannel: null,
      createdAt: now.toISOString()
    };
    return PG.store.create(b).then(function (saved) { PG.email.send('request', saved); return saved; });
  }

  function transition(b, patch, emailType) {
    return PG.store.update(b.id, patch, b.token).then(function (u) {
      if (emailType && u) PG.email.send(emailType, u);
      return u;
    });
  }

  // Accepts "PG-1234", "pg1234" or "1234".
  function normalizeId(s) {
    var m = String(s || '').trim().toUpperCase().match(/^(?:PG)?\s*-?\s*(\d{4,6})$/);
    return m ? 'PG-' + m[1] : null;
  }
  function lookup(idInput, email) {
    var id = normalizeId(idInput);
    if (!id) return Promise.reject(new Error('errFindId'));
    if (!EMAIL_RE.test(String(email || '').trim())) return Promise.reject(new Error('errEmail'));
    return PG.store.lookup(id, String(email).trim()).then(function (b) {
      if (!b) throw new Error('errFindNone');
      return b;
    });
  }

  var api = {
    validate: validate,
    normalizeId: normalizeId,
    lookup: lookup,
    earliestDate: earliestDate,
    create: create,
    markContacted: function (b, channel) {
      if (b.contacted) return Promise.resolve(b);
      return transition(b, { contacted: true, contactChannel: channel || 'manual' });
    },
    confirm: function (b) { return transition(b, { status: 'confirmed', confirmedAt: new Date().toISOString() }, 'confirmed'); },
    canCustomerCancel: function (b) { return b.status === 'pending'; },
    cancel: function (b, by) { return transition(b, { status: 'cancelled', cancelledBy: by, cancelledAt: new Date().toISOString() }, 'cancelled'); },
    markReconfirmSent: function (b) { return transition(b, { reconfirmSentAt: new Date().toISOString() }); },

    // Trip is tomorrow (Bangkok date) and confirmed, reconfirm not yet sent.
    reconfirmDue: function (b, now) {
      if (b.status !== 'confirmed' || b.reconfirmSentAt) return false;
      return b.date === bkkDate(1, now);
    }
  };
  PG.booking = api;
})(window.PG = window.PG || {});
