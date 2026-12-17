/*
 * Customer emails. Three templates: request (Pending), confirmed, cancelled.
 * - Supabase mode: the booking-api Edge Function sends real emails (Resend) on each status change.
 * - Local mode: no provider, so emails go to a local "outbox" and are shown as a preview in the UI.
 */
(function (PG) {
  var KEY = 'paigun.outbox.v1';

  function manageUrl(b) {
    var base = location.href.split('#')[0];
    return base + '#/booking/' + encodeURIComponent(b.id) + '?t=' + encodeURIComponent(b.token || '');
  }

  function findUrl() { return location.href.split('#')[0] + '#/find'; }

  function build(type, b) {
    var L = b.lang || 'en', t = function (k, v) { return PG.t(k, v, L); };
    var subjKey = { request: 'subjPending', confirmed: 'subjConfirmed', cancelled: 'subjCancelled' }[type];
    var bodyKey = { request: 'emailPending', confirmed: 'emailConfirmed', cancelled: 'emailCancelled' }[type];
    var lines = [
      t('emailHi', { name: b.name }),
      '',
      t(bodyKey),
      '',
      b.id,
      PG.stopText(b, 'from', L) + ' → ' + PG.stopText(b, 'to', L),
      b.date + ' · ' + b.time + ' · ' + t(b.vehicle) + ' · ' + b.pax + ' ' + t('pax'),
      PG.pricing.baht(b.price) + ' · ' + t('payDay'),
      '',
      t('priceNote')
    ];
    if (type === 'request') {
      var d = PG.config.driver;
      lines.push('', 'LINE: ' + d.lineOaId, 'WhatsApp: +' + d.whatsapp, 'WeChat ID: ' + d.wechatId);
    }
    if (type !== 'cancelled') lines.push('', t('emailCancelLink') + ': ' + manageUrl(b));
    lines.push('', t('emailFindHint', { id: b.id }) + ' ' + findUrl());
    return { type: type, to: b.email, subject: t(subjKey, { id: b.id }), text: lines.join('\n'), bookingId: b.id, at: new Date().toISOString() };
  }

  function outbox() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }

  function send(type, b) {
    if (PG.store.mode !== 'local') return Promise.resolve(null); // server sends
    var mail = build(type, b), box = outbox();
    box.push(mail); localStorage.setItem(KEY, JSON.stringify(box.slice(-50)));
    if (window.console) console.info('[email stub] →', mail.to, '|', mail.subject);
    return Promise.resolve(mail);
  }

  function latestFor(id) {
    var box = outbox().filter(function (m) { return m.bookingId === id; });
    return box[box.length - 1] || null;
  }

  PG.email = { build: build, send: send, latestFor: latestFor, manageUrl: manageUrl, findUrl: findUrl };
})(window.PG = window.PG || {});
