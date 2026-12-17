/*
 * Leaflet map widgets (Leaflet is vendored in vendor/leaflet, no CDN needed).
 *  - picker: a fixed pin in the middle of the map; the customer drags the map under it (Grab-style),
 *            taps the map, or uses "my location".
 *  - route:  read-only mini map with pickup, drop-off and the road line.
 * Only one map lives at a time because the router re-renders the whole view.
 */
(function (PG) {
  var map = null;

  function destroy() { if (map) { map.remove(); map = null; } }
  function ready() { return !!window.L; }

  function base(el, opts) {
    destroy();
    var c = PG.config.maps;
    map = L.map(el, Object.assign({ zoomControl: true, attributionControl: true }, opts || {}));
    L.tileLayer(c.tileUrl, { maxZoom: 19, attribution: c.tileAttribution }).addTo(map);
    return map;
  }

  function dot(cls) {
    return L.divIcon({ className: 'pg-dot ' + cls, iconSize: [18, 18], iconAnchor: [9, 9] });
  }

  // onMove({lat,lng}) fires after every pan / zoom / tap (listener added after the first view is set).
  function picker(el, start, onMove) {
    if (!ready() || !el) return null;
    var c = PG.config.maps;
    var m = base(el);
    m.setView(start ? [start.lat, start.lng] : c.center, start ? 16 : c.zoom);
    m.on('moveend', function () {
      var p = m.getCenter();
      onMove({ lat: p.lat, lng: p.lng });
    });
    m.on('click', function (e) { m.panTo(e.latlng); });
    return {
      flyTo: function (lat, lng, zoom) { m.setView([lat, lng], zoom || 17); },
      center: function () { var p = m.getCenter(); return { lat: p.lat, lng: p.lng }; },
      locate: function (onError) {
        if (!navigator.geolocation) return onError && onError();
        navigator.geolocation.getCurrentPosition(function (pos) {
          m.setView([pos.coords.latitude, pos.coords.longitude], 17);
        }, function () { if (onError) onError(); }, { enableHighAccuracy: true, timeout: 8000 });
      }
    };
  }

  function route(el, a, b, line) {
    var A = PG.place(a), B = PG.place(b);
    if (!ready() || !el || !A || !B) return;
    var m = base(el, { zoomControl: false, dragging: true, scrollWheelZoom: false });
    var pts = [[A.lat, A.lng], [B.lat, B.lng]];
    if (line && line.length > 1) L.polyline(line, { className: 'pg-route', weight: 5, opacity: 0.85 }).addTo(m);
    else L.polyline(pts, { className: 'pg-route pg-route-guess', weight: 3, dashArray: '6 8' }).addTo(m);
    L.marker(pts[0], { icon: dot('pg-dot-from'), keyboard: false }).addTo(m);
    L.marker(pts[1], { icon: dot('pg-dot-to'), keyboard: false }).addTo(m);
    m.fitBounds(L.latLngBounds(line && line.length > 1 ? line : pts), { padding: [24, 24] });
  }

  PG.mapui = { picker: picker, route: route, destroy: destroy, ready: ready };
})(window.PG = window.PG || {});
