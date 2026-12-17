/* UI: hash router + screens. Rendering is plain template strings; all user data goes through esc(). */
(function (PG) {
  var $view, draft, ui = { showEmail: false, copied: false, adminFilter: 'all', pin: null, results: [], searching: false };
  var picker = null, searchTimer = null, searchSeq = 0;
  var t = function (k, v) { return PG.t(k, v); };
  var baht = function (n) { return PG.pricing.baht(n); };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function tomorrow() { return PG.booking.earliestDate(); }
  function freshDraft() {
    return { from: null, to: null, fromPoint: '', toPoint: '', fromDetail: '', toDetail: '', km: null, kmSource: '', target: 'from', q: '', vehicle: 'sedan', date: tomorrow(), time: '09:00', pax: 2, name: '', email: '', phone: '', note: '', err: '' };
  }

  /* ---------- persistence of small UI bits ---------- */
  function myBookings() { try { return JSON.parse(localStorage.getItem('paigun.my')) || {}; } catch (e) { return {}; } }
  function rememberMine(b) { var m = myBookings(); m[b.id] = b.token; localStorage.setItem('paigun.my', JSON.stringify(m)); }
  function saveDraft() { sessionStorage.setItem('paigun.draft', JSON.stringify(draft)); }

  /* ---------- icons ---------- */
  var ICON = {
    globe: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    pin: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>',
    plane: '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 16l20-6-2-3-8 2-6-6-2 1 4 7-5 1-2-2-1 1z"/><path d="M3 21h18"/></svg>',
    beach: '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="17" cy="7" r="3"/><path d="M2 16c2 0 2-1.5 4-1.5S8 16 10 16s2-1.5 4-1.5S16 16 18 16s2-1.5 4-1.5"/><path d="M2 20c2 0 2-1.5 4-1.5S8 20 10 20s2-1.5 4-1.5S16 20 18 20s2-1.5 4-1.5"/></svg>',
    temple: '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 2v3M9 9l3-4 3 4M7 13l5-4 5 4M5 17l7-4 7 4M4 21h16M6 21v-4M18 21v-4M10 21v-3h4v3"/></svg>',
    city: '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 21h18M5 21V8l5-3v16M10 21V3l9 4v14M13 9h3M13 13h3M13 17h3M7 11h1M7 15h1"/></svg>',
    chat: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
    locate: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
    mail: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>'
  };

  /* ---------- router ---------- */
  function parseHash() {
    var h = location.hash.replace(/^#\/?/, '');
    var q = {}, parts = h.split('?');
    (parts[1] || '').split('&').forEach(function (kv) { if (kv) { var p = kv.split('='); q[p[0]] = decodeURIComponent(p[1] || ''); } });
    var seg = parts[0].split('/').map(decodeURIComponent);
    return { name: seg[0] || '', arg: seg[1], query: q };
  }
  function go(path) { if (location.hash === '#/' + path) render(); else location.hash = '#/' + path; }

  function render() {
    if (PG.mapui) PG.mapui.destroy();
    var r = parseHash();
    if (!PG.lang && r.name !== 'booking' && r.name !== 'admin' && r.name !== 'find') r.name = 'lang';
    if (!r.name) r.name = 'home';
    document.documentElement.lang = PG.lang || 'en';
    document.getElementById('langCode').textContent = (PG.lang || 'en').toUpperCase();
    document.body.dataset.screen = r.name;
    document.getElementById('modeBanner').textContent = t('localMode');
    var nav = document.getElementById('navFind'); if (nav) nav.textContent = t('myBooking');
    var fn = SCREENS[r.name] || SCREENS.home;
    var out = fn(r);
    if (out && typeof out.then === 'function') {
      $view.innerHTML = '<div class="pad muted">…</div>';
      out.then(function (html) { $view.innerHTML = html; afterRender(r); });
    } else { $view.innerHTML = out; afterRender(r); }
  }
  function afterRender(r) {
    window.scrollTo(0, 0); var h = $view.querySelector('h1,h2'); if (h) h.setAttribute('tabindex', '-1');
    picker = null;
    if (r && r.name === 'pick') mountPicker();
    else if (r && r.name === 'quote' && ui.route) PG.mapui.route(document.getElementById('routeMap'), draft.from, draft.to, ui.route.line);
    else PG.mapui.destroy();
  }

  /* ---------- screens ---------- */
  var SCREENS = {};

  SCREENS.lang = function () {
    return '<section class="lang-screen">' +
      '<div class="logo-big">P</div><h1>' + PG.config.brand + '</h1>' +
      '<p class="muted">Bangkok · Pattaya · Ayutthaya transfers</p>' +
      '<p class="label">Choose language · เลือกภาษา · 选择语言 · Elige idioma</p>' +
      PG.LANGS.map(function (l) {
        return '<button class="lang-btn" data-action="setLang" data-lang="' + l[0] + '"><span>' + l[1] + '</span><span class="code">' + l[0].toUpperCase() + '</span></button>';
      }).join('') + '</section>';
  };

  SCREENS.home = function () {
    var A = PG.place(draft.from), B = PG.place(draft.to);
    var popular = PG.popularTrips.map(function (r, i) {
      var a = PG.place(r[0]), b = PG.place(r[1]), km = PG.pricing.estimateKm(a, b), p = baht(PG.pricing.fare(km, 'sedan'));
      return '<button class="trip-card" data-action="popular" data-i="' + i + '">' +
        '<span class="trip-art" style="background:' + r[3] + '">' + ICON[r[2]] + '</span>' +
        '<span class="trip-body"><span class="small muted">' + t('approx') + ' ' + km + ' km</span>' +
        '<span class="trip-title">' + esc(PG.placeName(a, PG.lang)) + ' → ' + esc(PG.placeName(b, PG.lang)) + '</span>' +
        '<span class="trip-price">' + (PG.lang === 'zh' ? p + ' ' + t('fromPrice') : t('fromPrice') + ' ' + p) + '</span></span></button>';
    }).join('');
    return '<section class="pad stack-lg">' +
      '<div class="hero"><p class="hero-tag">' + t('tagline') + '</p><h1>' + t('hello') + '</h1>' +
        '<div class="route-box">' +
          '<button class="route-row" data-action="pick" data-target="from"><span class="dot"></span><span class="route-text"><span class="small muted">' + t('from') + '</span><span class="' + (A ? '' : 'muted') + '">' + esc(A ? PG.placeName(A, PG.lang) : t('fromPh')) + '</span></span></button>' +
          '<div class="route-sep"></div>' +
          '<button class="route-row" data-action="pick" data-target="to"><span class="dot dot-to"></span><span class="route-text"><span class="small muted">' + t('to') + '</span><span class="' + (B ? '' : 'muted') + '">' + esc(B ? PG.placeName(B, PG.lang) : t('toPh')) + '</span></span></button>' +
        '</div>' +
        (draft.err ? '<p class="hero-err" role="alert">' + t(draft.err) + '</p>' : '') +
        '<button class="btn btn-lime" data-action="seePrice">' + t('seePrice') + '</button></div>' +
      '<div><h2>' + t('popular') + '</h2><p class="small muted">' + t('popularSub') + '</p></div>' +
      '<div class="trip-grid">' + popular + '</div>' +
      '<div class="how"><h2 class="h3">' + t('how') + '</h2>' +
        [1, 2, 3].map(function (n) { return '<div class="how-row"><span class="num">' + n + '</span><span>' + t('step' + n) + '</span></div>'; }).join('') +
      '</div></section>';
  };

  function placeList() {
    var q = draft.q.toLowerCase();
    var presets = PG.places.filter(function (p) {
      var hay = [p.name.en, p.name.th, p.name.zh, p.name.es, p.area].join(' ').toLowerCase();
      return !q || hay.indexOf(q) >= 0;
    }).map(function (p) {
      return '<button class="place-row" data-action="choosePlace" data-id="' + p.id + '">' + ICON.pin +
        '<span class="route-text"><span class="strong">' + esc(PG.placeName(p, PG.lang)) + '</span><span class="small muted">' + esc(p.area) + '</span></span></button>';
    }).join('');
    var online = ui.results.map(function (r, i) {
      return '<button class="place-row" data-action="flyTo" data-i="' + i + '">' + ICON.pin +
        '<span class="route-text"><span class="strong">' + esc(r.name) + '</span><span class="small muted">' + esc(r.area) + '</span></span></button>';
    }).join('');
    var html = '';
    if (q.length >= 3) {
      html += '<p class="label list-head">' + t('searchResults') + '</p>' +
        (online || '<p class="small muted">' + (ui.searching ? t('searching') : t('noResults')) + '</p>');
    }
    if (presets) html += '<p class="label list-head">' + t('presetPlaces') + '</p>' + presets;
    return html;
  }
  function pinBar() {
    var p = ui.pin;
    var label = !p ? '' : (p.loading ? t('locating') : (p.label || (p.lat.toFixed(5) + ', ' + p.lng.toFixed(5))));
    return '<span class="route-text"><span class="small muted">' + t('pinned') + '</span><span class="strong pin-label">' + esc(label || t('mapHint')) + '</span></span>' +
      '<button class="btn btn-sm pin-use" data-action="usePin"' + (p && !p.loading ? '' : ' disabled') + '>' + t('useThisPin') + '</button>';
  }
  function refreshPick() {
    var list = document.getElementById('placeList'), bar = document.getElementById('pinBar');
    if (list) list.innerHTML = placeList();
    if (bar) bar.innerHTML = pinBar();
  }
  function mountPicker() {
    var el = document.getElementById('pickMap');
    if (!el || !PG.mapui.ready()) { if (el) el.outerHTML = '<p class="small muted">' + t('mapOff') + '</p>'; return; }
    var cur = PG.place(draft[draft.target]) || PG.place(draft[draft.target === 'from' ? 'to' : 'from']);
    ui.pin = cur && PG.isPin(draft[draft.target]) ? { lat: cur.lat, lng: cur.lng, label: PG.placeName(cur, PG.lang), area: cur.area } : null;
    picker = PG.mapui.picker(el, cur, onPinMove);
    refreshPick();
  }
  function onPinMove(c) {
    var p = ui.pin;
    // Moving less than ~25 m after choosing a search result keeps that result's name.
    if (p && p.fixed && Math.abs(p.lat - c.lat) < 0.00025 && Math.abs(p.lng - c.lng) < 0.00025) return;
    var seq = ++searchSeq;
    ui.pin = { lat: c.lat, lng: c.lng, label: '', area: '', loading: true };
    refreshPick();
    PG.geo.reverse(c.lat, c.lng).then(function (label) {
      if (seq !== searchSeq || !ui.pin) return;
      ui.pin.label = label; ui.pin.loading = false; refreshPick();
    });
  }
  function runSearch() {
    clearTimeout(searchTimer);
    var q = draft.q.trim();
    if (q.length < 3) { ui.results = []; ui.searching = false; return refreshPick(); }
    ui.searching = true; refreshPick();
    searchTimer = setTimeout(function () {
      var near = picker ? picker.center() : null, seq = ++searchSeq;
      PG.geo.search(q, near).then(function (rows) {
        if (seq !== searchSeq) return;
        ui.results = rows; ui.searching = false; refreshPick();
      });
    }, 350);
  }
  SCREENS.pick = function (r) {
    draft.target = r.arg === 'to' ? 'to' : 'from';
    return '<section class="pad stack">' + back('home') +
      '<h2>' + (draft.target === 'from' ? t('pickFrom') : t('pickTo')) + '</h2>' +
      '<label class="field"><span class="small muted">' + t('search') + '</span>' +
      '<input class="input" type="search" data-field="q" value="' + esc(draft.q) + '" placeholder="' + esc(t('searchPh')) + '" autocomplete="off"></label>' +
      '<div class="map-wrap"><div id="pickMap" class="map" role="application" aria-label="' + esc(t('mapHint')) + '"></div>' +
        '<span class="map-pin ' + (draft.target === 'to' ? 'map-pin-to' : '') + '" aria-hidden="true"></span>' +
        '<button class="map-locate" data-action="locate" aria-label="' + esc(t('myLocation')) + '" title="' + esc(t('myLocation')) + '">' + ICON.locate + '</button></div>' +
      '<div id="pinBar" class="pin-bar" aria-live="polite"></div>' +
      (ui.pinErr ? '<p class="err" role="alert">' + t(ui.pinErr) + '</p>' : '') +
      '<div id="placeList">' + placeList() + '</div></section>';
  };

  function pointChooser(which) {
    var pts = PG.pointsFor(draft[which], which), cur = draft[which + 'Point'];
    var html = '<div class="stack-xs">';
    if (pts.length) {
      html += '<span class="label">' + t(which === 'from' ? 'pickupPoint' : 'dropoffPoint') + '</span><div class="points">' +
        pts.map(function (p) {
          var on = p.id === cur;
          return '<button class="point' + (on ? ' on' : '') + '" data-action="pointPick" data-which="' + which + '" data-pid="' + p.id + '" aria-pressed="' + on + '">' + esc(p.label[PG.lang] || p.label.en) + '</button>';
        }).join('') + '</div>';
      var src = pts.filter(function (p) { return p.id === cur; })[0];
      src = src && PG.pointSources[src.src];
      if (src) html += '<span class="small muted">' + t('pointSrc') + ': <a href="' + esc(src.url) + '" target="_blank" rel="noopener">' + esc(src.name) + '</a></span>';
    }
    html += '<label class="field"><span class="small muted">' + t(which === 'from' ? 'pickupDetail' : 'dropoffDetail') + '</span>' +
      '<input class="input" data-field="' + which + 'Detail" maxlength="120" value="' + esc(draft[which + 'Detail']) + '" placeholder="' + esc(t('detailPh')) + '"></label></div>';
    return html;
  }

  SCREENS.quote = function () {
    var A = PG.place(draft.from), B = PG.place(draft.to);
    if (!A || !B || PG.samePlace(draft.from, draft.to)) { setTimeout(function () { go('home'); }); return ''; }
    return PG.geo.route(A, B).then(function (rt) {
      ui.route = rt;
      draft.km = rt.km; draft.kmSource = rt.source; saveDraft();
      return quoteHtml(A, B, rt);
    });
  };
  function quoteHtml(A, B, rt) {
    var km = rt.km, price = PG.pricing.fare(km, draft.vehicle);
    var veh = ['sedan', 'van'].map(function (v) {
      return '<button class="vehicle' + (draft.vehicle === v ? ' selected' : '') + '" data-action="vehicle" data-v="' + v + '" aria-pressed="' + (draft.vehicle === v) + '">' +
        '<span class="route-text"><span class="strong">' + t(v) + '</span><span class="small muted">' + t(v + 'Sub') + '</span></span>' +
        '<span class="strong">' + baht(PG.pricing.fare(km, v)) + '</span></button>';
    }).join('');
    var dist = rt.source === 'road'
      ? t('roadKm') + ': ' + km + ' km' + (rt.minutes ? ' · ' + t('mins', { n: rt.minutes }) : '')
      : t('estKm') + ': ' + t('approx') + ' ' + km + ' km';
    return '<section class="pad stack">' + back('home') + '<h2>' + t('tripDetails') + '</h2>' +
      '<div class="card stack-sm"><div class="row"><span class="dot"></span><span class="strong">' + esc(PG.placeName(A, PG.lang)) + '</span></div>' +
      '<div class="row"><span class="dot dot-to"></span><span class="strong">' + esc(PG.placeName(B, PG.lang)) + '</span></div>' +
      '<div id="routeMap" class="map map-sm" aria-hidden="true"></div>' +
      '<div class="small muted">' + dist + '</div></div>' +
      pointChooser('from') + pointChooser('to') +
      '<div class="stack-sm"><span class="label">' + t('vehicle') + '</span>' + veh + '</div>' +
      '<div class="grid2"><label class="field"><span class="label">' + t('date') + '</span><input class="input" type="date" data-field="date" min="' + PG.booking.earliestDate() + '" value="' + esc(draft.date) + '"><span class="small muted">' + t('dateHint') + '</span></label>' +
      '<label class="field"><span class="label">' + t('time') + '</span><input class="input" type="time" data-field="time" value="' + esc(draft.time) + '"></label></div>' +
      '<div class="row between"><span class="label">' + t('pax') + '</span><div class="row stepper">' +
        '<button class="round" data-action="pax" data-d="-1" aria-label="-1">−</button><span class="strong" aria-live="polite">' + draft.pax + '</span>' +
        '<button class="round" data-action="pax" data-d="1" aria-label="+1">+</button></div></div>' +
      '<div class="price-box"><div class="row between baseline"><span class="muted">' + t('estPrice') + '</span><span class="price">' + baht(price) + '</span></div>' +
        '<p class="small muted">' + t('rate') + '</p><p class="note-warn">' + t('priceNote') + '</p></div>' +
      (draft.err ? '<p class="err" role="alert">' + t(draft.err) + '</p>' : '') +
      '<button class="btn" data-action="toForm">' + t('next') + ' · ' + baht(price) + '</button></section>';
  }

  SCREENS.form = function () {
    var A = PG.place(draft.from), B = PG.place(draft.to);
    if (!A || !B) { setTimeout(function () { go('home'); }); return ''; }
    var price = PG.pricing.fare(draft.km || PG.pricing.estimateKm(A, B), draft.vehicle);
    function field(key, type, ac, ph) {
      return '<label class="field"><span class="label">' + t(key) + '</span><input class="input" type="' + type + '" data-field="' + key + '"' +
        (ac ? ' autocomplete="' + ac + '"' : '') + (ph ? ' placeholder="' + esc(t(ph)) + '"' : '') + ' value="' + esc(draft[key]) + '"></label>';
    }
    return '<section class="pad stack">' + back('quote') + '<h2>' + t('yourInfo') + '</h2><p class="small muted">' + t('emailHint') + '</p>' +
      '<form id="bookForm" class="stack" novalidate>' +
      field('name', 'text', 'name') + field('email', 'email', 'email') + field('phone', 'tel', 'tel') + field('note', 'text', '', 'notePh') +
      '<div class="card small stack-xs"><span class="strong">' + esc(PG.stopText(draft, 'from', PG.lang)) + ' → ' + esc(PG.stopText(draft, 'to', PG.lang)) + '</span>' +
      '<span class="muted">' + esc(draft.date) + ' · ' + esc(draft.time) + ' · ' + t(draft.vehicle) + ' · ' + draft.pax + ' ' + t('pax') + '</span>' +
      '<span class="strong green">' + baht(price) + ' · ' + t('payDay') + '</span></div>' +
      (draft.err ? '<p class="err" role="alert">' + t(draft.err) + '</p>' : '') +
      '<button class="btn" type="submit">' + t('confirmBook') + '</button></form></section>';
  };

  var ST = {
    pending:   { label: 'stPending',   title: 'pendingTitle',   sub: 'pendingSub',   cls: 'st-pending' },
    confirmed: { label: 'stConfirmed', title: 'confirmedTitle', sub: 'confirmedSub', cls: 'st-confirmed' },
    cancelled: { label: 'stCancelled', title: 'cancelledTitle', sub: 'cancelledSub', cls: 'st-cancelled' }
  };

  SCREENS.booking = function (r) {
    var id = r.arg, token = r.query.t || myBookings()[id];
    return PG.store.get(id, token).then(function (b) {
      if (!b || (PG.store.mode === 'local' && token && b.token !== token)) {
        return '<section class="pad stack"><p class="card">' + t('notFound') + '</p>' +
          '<button class="btn" data-action="go" data-to="find">' + t('findLink') + '</button>' +
          '<button class="btn btn-outline" data-action="newBooking">' + t('newBooking') + '</button></section>';
      }
      if (token) rememberMine(b);
      if (!PG.lang && b.lang) setLang(b.lang, true);
      ui.current = b;
      var s = ST[b.status] || ST.pending, L = PG.lang;
      var links = PG.contact.links(b), msg = PG.contact.driverMessage(b);
      var html = '<section class="pad stack-lg">' +
        '<div class="status ' + s.cls + '"><span class="pill">' + t(s.label) + '</span><h2>' + t(s.title) + '</h2><p>' + t(s.sub) + '</p>' +
        '<div><span class="small">' + t('bookingNo') + '</span><div class="booking-no">' + esc(b.id) + '</div></div></div>';

      if (b.status === 'pending') {
        html += '<div class="stack-sm"><h3>' + t('contactTitle') + '</h3><p class="small muted">' + t('contactSub') + '</p>' +
          '<a class="contact-btn" href="' + esc(links.line) + '" target="_blank" rel="noopener" data-action="contacted" data-ch="line"><span class="ic" style="background:#06c755">' + ICON.chat + '</span>LINE</a>' +
          '<button class="contact-btn" data-action="wechat"><span class="ic" style="background:#2a9d5c">' + ICON.chat + '</span>WeChat <span class="small muted">ID: ' + esc(links.wechatId) + '</span></button>' +
          (ui.copied ? '<p class="ok" role="status">' + esc(t('copied').replace('paigun_driver', links.wechatId)) + '</p>' : '') +
          '<a class="contact-btn" href="' + esc(links.whatsapp) + '" target="_blank" rel="noopener" data-action="contacted" data-ch="whatsapp"><span class="ic" style="background:#128c7e">' + ICON.chat + '</span>WhatsApp</a>' +
          '<div class="stack-xs"><span class="small strong muted">' + t('msgPreview') + '</span><pre class="msg">' + esc(msg) + '</pre></div></div>';
      }

      html += '<div class="card stack-sm"><h3>' + t('summary') + '</h3>' +
        [[t('from'), PG.stopText(b, 'from', L)], [t('to'), PG.stopText(b, 'to', L)], [t('date'), b.date + ' · ' + b.time],
         [t('vehicle'), t(b.vehicle) + ' · ' + b.pax + ' ' + t('pax')], [t('name2'), b.name], [t('total'), baht(b.price) + ' (' + t('payDay') + ')']]
          .map(function (row) { return '<div class="row between"><span class="muted">' + esc(row[0]) + '</span><span class="strong right">' + esc(row[1]) + '</span></div>'; }).join('') +
        '</div>';

      if (PG.store.mode !== 'local' && b.status === 'pending') html += '<p class="card small">' + ICON.mail + ' ' + esc(t('emailCheck', { email: b.email })) + '</p>';
      var mail = PG.email.latestFor(b.id);
      if (mail) {
        html += '<button class="btn btn-outline" data-action="toggleEmail">' + ICON.mail + ' ' + (ui.showEmail ? t('hideEmail') : t('viewEmail')) + '</button>';
        if (ui.showEmail) html += '<div class="email"><div class="email-head"><span class="small">' + t('emailOutbox') + '</span><span>To: ' + esc(mail.to) + '</span><span class="strong">' + esc(mail.subject) + '</span></div><pre class="email-body">' + linkify(esc(mail.text)) + '</pre></div>';
      }
      if (PG.booking.canCustomerCancel(b)) html += '<button class="btn btn-danger" data-action="cancelMine">' + t('cancelMine') + '</button>';
      else if (b.status === 'confirmed') html += '<p class="small muted">' + t('confirmedCancelHint') + '</p>';
      html += '<button class="btn" data-action="newBooking">' + t('newBooking') + '</button></section>';
      return html;
    });
  };

  SCREENS.find = function () {
    var f = ui.find || (ui.find = { id: '', email: draft.email || '', err: '' });
    return '<section class="pad stack">' + back('home') + '<h2>' + t('findTitle') + '</h2><p class="small muted">' + t('findSub') + '</p>' +
      '<form id="findForm" class="stack" novalidate>' +
        '<label class="field"><span class="label">' + t('bookingIdField') + '</span><input class="input" name="bookingId" autocomplete="off" autocapitalize="characters" placeholder="PG-1234" value="' + esc(f.id) + '"></label>' +
        '<label class="field"><span class="label">' + t('email') + '</span><input class="input" name="email" type="email" autocomplete="email" value="' + esc(f.email) + '"></label>' +
        (f.err ? '<p class="err" role="alert">' + t(f.err) + '</p>' : '') +
        '<button class="btn" type="submit">' + t('findBtn') + '</button>' +
      '</form>' +
      (PG.store.mode === 'local' ? '<p class="small muted">' + t('findLocalNote') + '</p>' : '') +
      '</section>';
  };

  SCREENS.admin = function () {
    var authed = PG.store.mode === 'local' ? sessionStorage.getItem('paigun.admin') === '1' : !!PG.store.session;
    if (!authed) {
      var sb = PG.store.mode !== 'local';
      return '<section class="pad stack admin-bg"><h2>' + t('adminTitle') + '</h2><form id="adminLogin" class="stack">' +
        (sb ? '<label class="field"><span class="label">Email</span><input class="input" type="email" name="email" autocomplete="username"></label>' +
              '<label class="field"><span class="label">Password</span><input class="input" type="password" name="password" autocomplete="current-password"></label>'
            : '<label class="field"><span class="label">' + t('adminPin') + '</span><input class="input" type="password" inputmode="numeric" name="pin" autocomplete="off"></label>') +
        (ui.loginErr ? '<p class="err" role="alert">' + esc(ui.loginErr) + '</p>' : '') +
        '<button class="btn" type="submit">' + t('login') + '</button></form></section>';
    }
    return PG.store.list().then(function (rows) {
      ui.adminRows = rows;
      var f = ui.adminFilter;
      var shown = rows.filter(function (b) { return f === 'all' || b.status === f; });
      var tabs = ['all', 'pending', 'confirmed', 'cancelled'].map(function (k) {
        var n = k === 'all' ? rows.length : rows.filter(function (b) { return b.status === k; }).length;
        return '<button class="chip' + (f === k ? ' on' : '') + '" data-action="adminFilter" data-f="' + k + '" aria-pressed="' + (f === k) + '">' + (k === 'all' ? t('filterAll') : t(ST[k].label)) + ' (' + n + ')</button>';
      }).join('');
      var cards = shown.map(function (b) {
        var s = ST[b.status] || ST.pending, due = PG.booking.reconfirmDue(b);
        return '<article class="admin-card">' +
          '<div class="row between"><span class="booking-id">' + esc(b.id) + '</span><span class="pill ' + s.cls + '">' + t(s.label) + '</span></div>' +
          '<span class="strong">' + esc(PG.stopText(b, 'from', PG.lang)) + ' → ' + esc(PG.stopText(b, 'to', PG.lang)) + '</span>' +
          (PG.isPin(b.from) || PG.isPin(b.to) ? '<span class="small">' + [['from', b.from], ['to', b.to]].filter(function (x) { return PG.isPin(x[1]); }).map(function (x) { return '<a href="https://www.google.com/maps/search/?api=1&query=' + x[1].lat + ',' + x[1].lng + '" target="_blank" rel="noopener">📍 ' + t(x[0]) + '</a>'; }).join(' · ') + '</span>' : '') +
          '<span class="muted">' + esc(b.date) + ' · ' + esc(b.time) + ' · ' + t(b.vehicle) + ' · ' + b.pax + ' pax · ' + baht(b.price) + ' · ' + b.km + ' km</span>' +
          '<span class="muted">' + esc(b.name) + ' · <a href="tel:' + esc(b.phone) + '">' + esc(b.phone) + '</a> · ' + esc(b.email) + ' · ' + esc((b.lang || '').toUpperCase()) + '</span>' +
          (b.note ? '<span class="muted">“' + esc(b.note) + '”</span>' : '') +
          (b.status === 'pending' ? '<span class="strong ' + (b.contacted ? 'green' : 'orange') + '">' + (b.contacted ? t('contacted') + (b.contactChannel ? ' (' + esc(b.contactChannel) + ')' : '') : t('notContacted')) + '</span>' : '') +
          (b.status === 'pending' ? '<div class="grid2"><button class="btn btn-sm" data-action="adminConfirm" data-id="' + esc(b.id) + '">' + t('confirm') + '</button><button class="btn btn-sm btn-danger" data-action="adminCancel" data-id="' + esc(b.id) + '">' + t('cancel') + '</button></div>' +
            (!b.contacted ? '<button class="btn btn-sm btn-ghost" data-action="adminContacted" data-id="' + esc(b.id) + '">' + t('markContacted') + '</button>' : '') : '') +
          (b.status === 'confirmed' ? '<a class="btn btn-sm ' + (due ? '' : 'btn-outline') + '" target="_blank" rel="noopener" href="' + esc(PG.contact.reconfirmLink(b)) + '" data-action="reconfirm" data-id="' + esc(b.id) + '">' + (due ? t('reconfirmDue') : t('reconfirm')) + (b.reconfirmSentAt ? ' ✓' : '') + '</a>' +
            '<button class="btn btn-sm btn-danger" data-action="adminCancel" data-id="' + esc(b.id) + '">' + t('cancel') + '</button>' : '') +
          '<a class="link" href="#/booking/' + encodeURIComponent(b.id) + '?t=' + encodeURIComponent(b.token || '') + '">' + t('viewCustomer') + '</a>' +
          '</article>';
      }).join('');
      return '<section class="pad stack admin-bg"><div class="row between"><h2>' + t('adminTitle') + '</h2><button class="btn-link" data-action="logout">' + t('logout') + '</button></div>' +
        '<p class="small muted">' + t('adminSub') + '</p><div class="chips">' + tabs + '</div>' +
        (shown.length ? cards : '<p class="card">' + t('noBookings') + '</p>') + '</section>';
    });
  };

  function back(to) { return '<button class="back" data-action="go" data-to="' + to + '">← ' + t('back') + '</button>'; }
  function linkify(s) { return s.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>'); }

  function setLang(l, silent) {
    PG.lang = l; localStorage.setItem('paigun.lang', l);
    if (!silent) go('home');
  }

  /* ---------- choosing stops ---------- */
  // Set pickup ('from') or drop-off ('to'): a preset id or a pin object. Resets the exact point to the first listed one.
  function setStop(which, place) {
    draft[which] = place;
    var pts = PG.pointsFor(place, which);
    draft[which + 'Point'] = pts.length ? pts[0].id : '';
    draft[which + 'Detail'] = '';
    draft.km = null; draft.err = ''; ui.route = null;
    saveDraft();
  }
  function afterChoose() {
    draft.q = ''; ui.results = []; ui.pin = null;
    if (draft.from && draft.to && !PG.samePlace(draft.from, draft.to)) return go('quote');
    if (draft.target === 'from' && !draft.to) return go('pick/to');
    go('home');
  }

  /* ---------- actions ---------- */
  var ACTIONS = {
    setLang: function (el) { setLang(el.dataset.lang); },
    go: function (el) { draft.err = ''; go(el.dataset.to); },
    pick: function (el) { draft.q = ''; draft.err = ''; go('pick/' + el.dataset.target); },
    choosePlace: function (el) { setStop(draft.target, el.dataset.id); afterChoose(); },
    flyTo: function (el) {
      var r = ui.results[+el.dataset.i]; if (!r) return;
      ui.pin = { lat: r.lat, lng: r.lng, label: r.name, area: r.area, fixed: true };
      if (picker) picker.flyTo(r.lat, r.lng); else refreshPick();
      refreshPick();
      var map = document.getElementById('pickMap'); if (map) map.scrollIntoView({ block: 'center', behavior: 'smooth' });
    },
    locate: function () { if (picker) picker.locate(function () { ui.pinErr = 'locErr'; render(); }); },
    usePin: function () {
      var p = ui.pin; if (!p || p.loading) return;
      if (!PG.geo.inService(p.lat, p.lng)) { ui.pinErr = 'outOfArea'; return render(); }
      ui.pinErr = '';
      setStop(draft.target, PG.makePin(p.lat, p.lng, p.label, p.area));
      afterChoose();
    },
    pointPick: function (el) { var k = el.dataset.which + 'Point'; draft[k] = draft[k] === el.dataset.pid ? '' : el.dataset.pid; saveDraft(); render(); },
    seePrice: function () {
      if (!draft.from || !draft.to) { draft.err = 'errPick'; return render(); }
      if (PG.samePlace(draft.from, draft.to)) { draft.err = 'errSame'; return render(); }
      draft.err = ''; go('quote');
    },
    popular: function (el) { var r = PG.popularTrips[+el.dataset.i]; setStop('from', r[0]); setStop('to', r[1]); draft.err = ''; saveDraft(); go('quote'); },
    vehicle: function (el) {
      draft.vehicle = el.dataset.v;
      var max = PG.config.pricing.vehicles[draft.vehicle].maxPax; if (draft.pax > max) draft.pax = max;
      saveDraft(); render();
    },
    pax: function (el) {
      var d = +el.dataset.d, max = PG.config.pricing.vehicles[draft.vehicle].maxPax;
      if (d < 0) draft.pax = Math.max(1, draft.pax - 1);
      else if (draft.pax < max) draft.pax++;
      else if (draft.vehicle === 'sedan') { draft.vehicle = 'van'; draft.pax++; } // auto-upgrade to van
      saveDraft(); render();
    },
    toForm: function () {
      if (PG.booking.validate(Object.assign({}, draft, { name: 'x', email: 'x@x.x', phone: 'x' })) === 'errAdvance') { draft.err = 'errAdvance'; return render(); }
      draft.err = ''; go('form');
    },
    contacted: function (el) { if (ui.current) PG.booking.markContacted(ui.current, el.dataset.ch).then(function (b) { ui.current = b; }); return true; },
    wechat: function () {
      var b = ui.current; if (!b) return;
      PG.contact.copy(PG.contact.driverMessage(b));
      ui.copied = true;
      PG.booking.markContacted(b, 'wechat').then(render);
    },
    toggleEmail: function () { ui.showEmail = !ui.showEmail; render(); },
    cancelMine: function () {
      var b = ui.current; if (!b || !PG.booking.canCustomerCancel(b) || !confirm(t('cancelAsk'))) return;
      PG.booking.cancel(b, 'customer').then(function () { ui.showEmail = true; render(); });
    },
    newBooking: function () { draft = Object.assign(freshDraft(), { name: draft.name, email: draft.email, phone: draft.phone }); saveDraft(); ui.showEmail = false; ui.copied = false; go('home'); },
    adminFilter: function (el) { ui.adminFilter = el.dataset.f; render(); },
    adminConfirm: function (el) { adminDo(el.dataset.id, function (b) { return PG.booking.confirm(b); }); },
    adminCancel: function (el) { adminDo(el.dataset.id, function (b) { return PG.booking.cancel(b, 'admin'); }); },
    adminContacted: function (el) { adminDo(el.dataset.id, function (b) { return PG.booking.markContacted(b, 'manual'); }); },
    reconfirm: function (el) { adminDo(el.dataset.id, function (b) { return PG.booking.markReconfirmSent(b); }); return true; },
    logout: function () { sessionStorage.removeItem('paigun.admin'); if (PG.store.signOut) PG.store.signOut(); render(); }
  };
  function adminDo(id, fn) {
    var b = (ui.adminRows || []).filter(function (x) { return x.id === id; })[0];
    if (b) fn(b).then(render).catch(function (e) { alert(e.message); });
  }

  /* ---------- events ---------- */
  function onClick(e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    var fn = ACTIONS[el.dataset.action];
    if (!fn) return;
    var allowDefault = fn(el, e) === true; // links that should still open (chat apps)
    if (!allowDefault) e.preventDefault();
  }
  function onInput(e) {
    var f = e.target.dataset.field;
    if (!f || draft[f] === e.target.value) return; // 'change' after 'input': nothing new
    draft[f] = e.target.value; saveDraft();
    if (f === 'q') runSearch();
  }
  function onSubmit(e) {
    e.preventDefault();
    if (e.target.id === 'bookForm') {
      var err = PG.booking.validate(draft);
      if (err) { draft.err = err; return render(); }
      var btn = e.target.querySelector('button[type=submit]'); btn.disabled = true;
      PG.booking.create(draft).then(function (b) {
        rememberMine(b);
        draft = Object.assign(freshDraft(), { name: draft.name, email: draft.email, phone: draft.phone });
        saveDraft(); ui.showEmail = false; ui.copied = false;
        go('booking/' + b.id);
      }).catch(function (er) { draft.err = er.message; btn.disabled = false; render(); });
    }
    if (e.target.id === 'findForm') {
      var ff = new FormData(e.target), fbtn = e.target.querySelector('button[type=submit]');
      ui.find = { id: String(ff.get('bookingId') || ''), email: String(ff.get('email') || ''), err: '' };
      fbtn.disabled = true;
      PG.booking.lookup(ui.find.id, ui.find.email).then(function (b) {
        rememberMine(b); ui.find = null; ui.showEmail = false;
        go('booking/' + encodeURIComponent(b.id) + '?t=' + encodeURIComponent(b.token || ''));
      }).catch(function (er) { ui.find.err = er.message; render(); });
    }
    if (e.target.id === 'adminLogin') {
      var fd = new FormData(e.target);
      if (PG.store.mode === 'local') {
        if (fd.get('pin') === PG.config.adminPin) { sessionStorage.setItem('paigun.admin', '1'); ui.loginErr = ''; }
        else ui.loginErr = t('wrongPin');
        render();
      } else {
        PG.store.signIn(fd.get('email'), fd.get('password')).then(function () { ui.loginErr = ''; render(); })
          .catch(function (er) { ui.loginErr = er.message; render(); });
      }
    }
  }

  /* ---------- boot ---------- */
  PG.start = function () {
    $view = document.getElementById('view');
    PG.lang = localStorage.getItem('paigun.lang');
    try { draft = Object.assign(freshDraft(), JSON.parse(sessionStorage.getItem('paigun.draft')) || {}); } catch (e) { draft = freshDraft(); }
    document.addEventListener('click', onClick);
    document.addEventListener('input', onInput);
    document.addEventListener('change', onInput);
    document.addEventListener('submit', onSubmit);
    window.addEventListener('hashchange', function () { ui.copied = false; ui.pinErr = ''; render(); });
    if (PG.store.mode === 'local') document.getElementById('modeBanner').hidden = false;
    if (draft.date < PG.booking.earliestDate()) draft.date = PG.booking.earliestDate(); // stale saved draft
    render();
  };
  PG._esc = esc;
})(window.PG = window.PG || {});
