/*
 * Geo services: place search, reverse geocode and road distance.
 * Default provider is free and needs no key (config.maps):
 *   - Search / reverse: Photon (OpenStreetMap data, built for search-as-you-type)
 *   - Road distance:    OSRM (OpenStreetMap routing)
 * Every call has a timeout and a fallback, so booking never breaks when a service is down:
 * search falls back to the preset list, distance falls back to straight line x road factor.
 */
(function (PG) {
  function cfg() { return PG.config.maps; }
  var routeCache = {};

  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error('timeout')); }, ms);
      promise.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
    });
  }
  function getJson(url) {
    return withTimeout(fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }), cfg().timeoutMs);
  }

  // Short readable label from a Photon GeoJSON feature.
  function featureLabel(p) {
    var street = [p.housenumber, p.street].filter(Boolean).join(' ');
    var main = p.name || street || p.district || p.city || '';
    var area = [p.name ? street : '', p.district, p.city || p.county, p.state].filter(function (x, i, a) { return x && x !== main && a.indexOf(x) === i; });
    return { name: main, area: area.slice(0, 2).join(', ') };
  }
  function toResult(f) {
    var c = f.geometry.coordinates, l = featureLabel(f.properties || {});
    return { lat: c[1], lng: c[0], name: l.name, area: l.area };
  }

  // Search places (hotels, malls, condos, streets) in Thailand, biased to the current map centre.
  function search(q, near) {
    q = String(q || '').trim();
    if (q.length < 3) return Promise.resolve([]);
    var c = cfg(), lang = { en: 'en', de: 'de', fr: 'fr' }[PG.lang] || 'default';
    var url = c.searchUrl + '?q=' + encodeURIComponent(q) + '&limit=8&lang=' + lang + '&bbox=' + c.bbox.join(',') +
      (near ? '&lat=' + near.lat + '&lon=' + near.lng : '');
    return getJson(url).then(function (j) {
      return (j.features || []).map(toResult).filter(function (r) { return r.name; });
    }).catch(function () { return []; });
  }

  // Address/name for a pinned point. Resolves to '' when the service is unavailable.
  function reverse(lat, lng) {
    var url = cfg().reverseUrl + '?lat=' + lat + '&lon=' + lng + '&limit=1';
    return getJson(url).then(function (j) {
      var f = (j.features || [])[0];
      if (!f) return '';
      var l = featureLabel(f.properties || {});
      return [l.name, l.area].filter(Boolean).join(', ');
    }).catch(function () { return ''; });
  }

  // Road distance between two places. Always resolves:
  //   { km, minutes|null, line: [[lat,lng],...]|null, source: 'road'|'estimate' }
  function route(a, b) {
    var A = PG.place(a), B = PG.place(b);
    if (!A || !B) return Promise.resolve(null);
    var key = [A.lat, A.lng, B.lat, B.lng].join(',');
    if (routeCache[key]) return Promise.resolve(routeCache[key]);
    var estimate = { km: PG.pricing.estimateKm(A, B), minutes: null, line: null, source: 'estimate' };
    var url = cfg().routeUrl + '/' + A.lng + ',' + A.lat + ';' + B.lng + ',' + B.lat + '?overview=simplified&geometries=geojson';
    return getJson(url).then(function (j) {
      var r = j.routes && j.routes[0];
      if (!r || !(r.distance > 0)) return estimate;
      var out = {
        km: Math.max(PG.config.pricing.minDistanceKm, Math.round(r.distance / 1000)),
        minutes: Math.round(r.duration / 60),
        line: (r.geometry && r.geometry.coordinates || []).map(function (c) { return [c[1], c[0]]; }),
        source: 'road'
      };
      routeCache[key] = out;
      return out;
    }).catch(function () { return estimate; });
  }

  function inService(lat, lng) {
    var b = cfg().bbox; // [minLng, minLat, maxLng, maxLat]
    return lng >= b[0] && lat >= b[1] && lng <= b[2] && lat <= b[3];
  }

  PG.geo = { search: search, reverse: reverse, route: route, inService: inService, _cache: routeCache };
})(window.PG = window.PG || {});
