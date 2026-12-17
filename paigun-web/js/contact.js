/* Driver contact: prefilled chat messages + deep links (LINE / WeChat / WhatsApp). */
(function (PG) {
  function mapLink(p) { return 'https://www.google.com/maps/search/?api=1&query=' + p.lat + ',' + p.lng; }

  // Message the customer sends to the driver. Kept in English so any driver can read it.
  function driverMessage(b) {
    return [
      'Hi! I booked on ' + PG.config.brand + '.',
      'Booking: ' + b.id,
      'Date: ' + b.date + ' ' + b.time,
      'From: ' + PG.stopText(b, 'from', 'en'),
      PG.isPin(b.from) ? 'Pickup pin: ' + mapLink(b.from) : null,
      'To: ' + PG.stopText(b, 'to', 'en'),
      PG.isPin(b.to) ? 'Drop-off pin: ' + mapLink(b.to) : null,
      'Vehicle: ' + (b.vehicle === 'van' ? 'Van' : 'Sedan') + ', ' + b.pax + ' pax',
      'Price: ' + PG.pricing.baht(b.price) + ' (pay on the day)',
      'Name: ' + b.name + ' / ' + b.phone,
      b.note ? 'Note: ' + b.note : null,
      'Please confirm. Thank you!'
    ].filter(Boolean).join('\n');
  }

  // Message the driver sends to the customer the day before the trip.
  function reconfirmMessage(b) {
    return [
      'Hi ' + b.name + ', this is your ' + PG.config.brand + ' driver.',
      'Reminder for tomorrow: ' + b.id,
      b.date + ' ' + b.time + ' · ' + PG.stopText(b, 'from', 'en') + ' → ' + PG.stopText(b, 'to', 'en'),
      'Price: ' + PG.pricing.baht(b.price) + ' (cash or PromptPay).',
      'Please reply "OK" to reconfirm. Thank you!'
    ].join('\n');
  }

  function links(b) {
    var d = PG.config.driver, msg = encodeURIComponent(driverMessage(b));
    return {
      line: 'https://line.me/R/oaMessage/' + encodeURIComponent(d.lineOaId) + '/?' + msg,
      whatsapp: 'https://wa.me/' + d.whatsapp + '?text=' + msg,
      wechatId: d.wechatId // WeChat has no public prefill link: copy message + show ID
    };
  }

  function reconfirmLink(b) {
    var phone = String(b.phone || '').replace(/\D/g, '');
    if (phone.charAt(0) === '0') phone = '66' + phone.slice(1); // Thai local number -> intl
    return 'https://wa.me/' + phone + '?text=' + encodeURIComponent(reconfirmMessage(b));
  }

  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).catch(fallback);
    return Promise.resolve(fallback());
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta);
      ta.select(); try { document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta);
    }
  }

  PG.contact = { driverMessage: driverMessage, reconfirmMessage: reconfirmMessage, links: links, reconfirmLink: reconfirmLink, copy: copy };
})(window.PG = window.PG || {});
