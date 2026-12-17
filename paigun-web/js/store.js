/*
 * Storage adapters. Same async API for both:
 *   list() get(id, token) lookup(id, email) create(booking) update(id, patch, token)
 * - LocalStore: localStorage (works offline / before Supabase is connected)
 * - SupabaseStore: calls the `booking-api` Edge Function (see supabase/)
 */
(function (PG) {
  var KEY = 'paigun.bookings.v1';

  var LocalStore = {
    mode: 'local',
    _read: function () {
      try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; }
    },
    _write: function (rows) { localStorage.setItem(KEY, JSON.stringify(rows)); },
    list: function () { return Promise.resolve(this._read().slice().reverse()); },
    get: function (id) {
      var rows = this._read();
      for (var i = 0; i < rows.length; i++) if (rows[i].id === id) return Promise.resolve(rows[i]);
      return Promise.resolve(null);
    },
    // "Find my booking": booking no. + email (case-insensitive). Only finds bookings made in this browser.
    lookup: function (id, email) {
      var e = String(email || '').trim().toLowerCase();
      var hit = this._read().filter(function (b) { return b.id === id && String(b.email).trim().toLowerCase() === e; })[0];
      return Promise.resolve(hit || null);
    },
    exists: function (id) { return this._read().some(function (b) { return b.id === id; }); },
    create: function (b) { var rows = this._read(); rows.push(b); this._write(rows); return Promise.resolve(b); },
    update: function (id, patch) {
      var rows = this._read(), out = null;
      rows = rows.map(function (b) { if (b.id !== id) return b; out = Object.assign({}, b, patch); return out; });
      this._write(rows);
      return Promise.resolve(out);
    }
  };

  function SupabaseStore(cfg) {
    this.mode = 'supabase';
    this.fnUrl = cfg.url.replace(/\/$/, '') + '/functions/v1/booking-api';
    this.authUrl = cfg.url.replace(/\/$/, '') + '/auth/v1/token?grant_type=password';
    this.anonKey = cfg.anonKey;
    this.session = null;
    try { this.session = JSON.parse(sessionStorage.getItem('paigun.admin.session')); } catch (e) {}
  }
  SupabaseStore.prototype._call = function (action, payload) {
    var token = (this.session && this.session.access_token) || this.anonKey;
    return fetch(this.fnUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: this.anonKey, Authorization: 'Bearer ' + token },
      body: JSON.stringify(Object.assign({ action: action }, payload))
    }).then(function (r) {
      return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || r.statusText); return j; });
    });
  };
  SupabaseStore.prototype.signIn = function (email, password) {
    var self = this;
    return fetch(this.authUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: this.anonKey },
      body: JSON.stringify({ email: email, password: password })
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.access_token) throw new Error(j.error_description || 'Login failed');
      self.session = j; sessionStorage.setItem('paigun.admin.session', JSON.stringify(j)); return j;
    });
  };
  SupabaseStore.prototype.signOut = function () { this.session = null; sessionStorage.removeItem('paigun.admin.session'); };
  SupabaseStore.prototype.list = function () { return this._call('admin_list', {}).then(function (j) { return j.bookings; }); };
  SupabaseStore.prototype.get = function (id, token) { return this._call('get', { id: id, token: token }).then(function (j) { return j.booking; }).catch(function () { return null; }); };
  SupabaseStore.prototype.lookup = function (id, email) { return this._call('lookup', { id: id, email: email }).then(function (j) { return j.booking; }).catch(function () { return null; }); };
  SupabaseStore.prototype.create = function (b) { return this._call('create', { booking: b }).then(function (j) { return j.booking; }); };
  SupabaseStore.prototype.update = function (id, patch, token) {
    return this._call('update', { id: id, token: token, patch: patch }).then(function (j) { return j.booking; });
  };

  var sb = PG.config.supabase; // may be filled by js/config.local.js
  PG.store = (sb && sb.url && sb.anonKey) ? new SupabaseStore(sb) : LocalStore;
})(window.PG = window.PG || {});
