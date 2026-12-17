/* Pai-Gun runtime config. Browser-safe values only: never put secret keys here. */
(function (PG) {
  PG.config = {
    brand: 'Pai-Gun',
    currency: 'THB',
    // Per-km transfer rate (agreed 2026-12-17)
    pricing: {
      baseFare: 60,        // THB, covers the first baseKm
      baseKm: 2,
      perKm: 13,           // THB per km after baseKm
      minimumFare: 300,
      roundTo: 10,
      vehicles: {
        sedan: { multiplier: 1.0, maxPax: 3, maxBags: 2 },
        van:   { multiplier: 1.3, maxPax: 9, maxBags: 8 }
      },
      roadFactor: 1.35,     // straight-line km x factor = estimated road km
      minDistanceKm: 3
    },
    // Bookings must be made at least this many days ahead (Bangkok date). 1 = tomorrow at the earliest.
    minDaysAhead: 1,
    // Driver contact channels (placeholders: replace with real IDs before launch)
    driver: {
      lineOaId: '@paigun',          // LINE Official Account ID (with @)
      wechatId: 'paigun_driver',
      whatsapp: '66800000000'       // international format, digits only
    },
    // Demo-only admin PIN for the localStorage mode. Real admin uses Supabase Auth.
    adminPin: '1234',
    // Fill these to switch from localStorage to Supabase (see supabase/README.md)
    supabase: {
      url: '',
      anonKey: ''
    }
  };
})(window.PG = window.PG || {});
