/* Pricing: distance estimate + per-km fare. Pure functions, no DOM. */
(function (PG) {
  function cfg() { return PG.config.pricing; }

  // Great-circle distance (km) x road factor, rounded, with a floor.
  function estimateKm(a, b) {
    if (!a || !b) return 0;
    var R = 6371, r = Math.PI / 180;
    var dLa = (b.lat - a.lat) * r, dLo = (b.lng - a.lng) * r;
    var h = Math.sin(dLa / 2) * Math.sin(dLa / 2) +
            Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
    var straight = 2 * R * Math.asin(Math.sqrt(h));
    return Math.max(cfg().minDistanceKm, Math.round(straight * cfg().roadFactor));
  }

  // 60 THB for first 2 km + 13 THB/km after, min 300, x vehicle multiplier, rounded to 10.
  function fare(km, vehicle) {
    var c = cfg();
    var v = c.vehicles[vehicle] || c.vehicles.sedan;
    var p = km <= c.baseKm ? c.baseFare : c.baseFare + c.perKm * (km - c.baseKm);
    p = Math.max(c.minimumFare, p) * v.multiplier;
    return Math.round(p / c.roundTo) * c.roundTo;
  }

  function quote(fromPlace, toPlace, vehicle) {
    var km = estimateKm(fromPlace, toPlace);
    return { km: km, vehicle: vehicle, price: fare(km, vehicle) };
  }

  function baht(n) { return '฿' + Number(n || 0).toLocaleString('en-US'); }

  PG.pricing = { estimateKm: estimateKm, fare: fare, quote: quote, baht: baht };
})(window.PG = window.PG || {});
