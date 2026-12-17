/*
 * Booking lifecycle:
 *   create -> pending (customer must message driver within contactWindowHours)
 *   pending -> confirmed (admin, after chatting)          [email: confirmed]
 *   pending/confirmed -> cancelled (customer link / admin / auto) [email: cancelled]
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

  // Returns an i18n error key, or null if valid.
  function validate(d) {
    if (!d.from || !d.to) return 'errPick';
    if (d.from === d.to) return 'errSame';
    if (!d.name.trim() || !d.email.trim() || !d.phone.trim()) return 'errReq';
    if (!EMAIL_RE.test(d.email.trim())) return 'errEmail';
    return null;
  }

  function create(d) {
    var err = validate(d);
    if (err) return Promise.reject(new Error(err));
    var q = PG.pricing.quote(PG.place(d.from), PG.place(d.to), d.vehicle);
    var now = new Date();
    var b = {
      id: randomId(), token: randomToken(),
      from: d.from, to: d.to, km: q.km, vehicle: d.vehicle, price: q.price,
      date: d.date, time: d.time, pax: d.pax,
      name: d.name.trim(), email: d.email.trim(), phone: d.phone.trim(), note: (d.note || '').trim(),
      lang: PG.lang, status: 'pending', contacted: false, contactChannel: null,
      createdAt: now.toISOString(),
      contactDeadline: new Date(now.getTime() + PG.config.contactWindowHours * 3600e3).toISOString()
    };
    return PG.store.create(b).then(function (saved) { PG.email.send('request', saved); return saved; });
  }

  function transition(b, patch, emailType) {
    return PG.store.update(b.id, patch, b.token).then(function (u) {
      if (emailType && u) PG.email.send(emailType, u);
      return u;
    });
  }

  var api = {
    validate: validate,
    create: create,
    markContacted: function (b, channel) {
      if (b.contacted) return Promise.resolve(b);
      return transition(b, { contacted: true, contactChannel: channel || 'manual' });
    },
    confirm: function (b) { return transition(b, { status: 'confirmed', confirmedAt: new Date().toISOString() }, 'confirmed'); },
    cancel: function (b, by) { return transition(b, { status: 'cancelled', cancelledBy: by, cancelledAt: new Date().toISOString() }, 'cancelled'); },
    markReconfirmSent: function (b) { return transition(b, { reconfirmSentAt: new Date().toISOString() }); },

    isExpired: function (b, now) {
      return b.status === 'pending' && !b.contacted && new Date(b.contactDeadline) < (now || new Date());
    },
    // Trip is tomorrow (Bangkok date) and confirmed, reconfirm not yet sent.
    reconfirmDue: function (b, now) {
      if (b.status !== 'confirmed' || b.reconfirmSentAt) return false;
      var d = new Date((now || new Date()).getTime() + 7 * 3600e3 + 86400e3); // UTC+7, +1 day
      return b.date === d.toISOString().slice(0, 10);
    },
    // Local mode only. In Supabase mode a pg_cron job does this server-side.
    sweepExpired: function () {
      if (PG.store.mode !== 'local') return Promise.resolve([]);
      return PG.store.list().then(function (rows) {
        var due = rows.filter(function (b) { return api.isExpired(b); });
        return Promise.all(due.map(function (b) { return api.cancel(b, 'auto'); }));
      });
    }
  };
  PG.booking = api;
})(window.PG = window.PG || {});
