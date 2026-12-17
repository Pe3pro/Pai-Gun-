/* Pickup / drop-off places and popular trip cards. Move to the DB later (table: places). */
(function (PG) {
  PG.places = [
    { id: 'bkk',     lat: 13.690, lng: 100.750, area: 'Samut Prakan', name: { en: 'Suvarnabhumi Airport (BKK)', th: 'สนามบินสุวรรณภูมิ (BKK)', zh: '素万那普机场 (BKK)', es: 'Aeropuerto Suvarnabhumi (BKK)' } },
    { id: 'dmk',     lat: 13.913, lng: 100.607, area: 'Bangkok',      name: { en: 'Don Mueang Airport (DMK)', th: 'สนามบินดอนเมือง (DMK)', zh: '廊曼机场 (DMK)', es: 'Aeropuerto Don Mueang (DMK)' } },
    { id: 'suk',     lat: 13.737, lng: 100.560, area: 'Bangkok',      name: { en: 'Sukhumvit – Asok', th: 'สุขุมวิท – อโศก', zh: '素坤逸 – 阿索克' } },
    { id: 'siam',    lat: 13.746, lng: 100.534, area: 'Bangkok',      name: { en: 'Siam Paragon', th: 'สยามพารากอน', zh: '暹罗百丽宫' } },
    { id: 'silom',   lat: 13.729, lng: 100.534, area: 'Bangkok',      name: { en: 'Silom', th: 'สีลม', zh: '是隆' } },
    { id: 'ksr',     lat: 13.759, lng: 100.497, area: 'Bangkok',      name: { en: 'Khao San Road', th: 'ถนนข้าวสาร', zh: '考山路', es: 'Calle Khao San' } },
    { id: 'palace',  lat: 13.750, lng: 100.491, area: 'Bangkok',      name: { en: 'Grand Palace', th: 'พระบรมมหาราชวัง', zh: '大皇宫', es: 'Gran Palacio' } },
    { id: 'icon',    lat: 13.727, lng: 100.510, area: 'Bangkok',      name: { en: 'ICONSIAM', th: 'ไอคอนสยาม', zh: '暹罗天地' } },
    { id: 'jj',      lat: 13.800, lng: 100.553, area: 'Bangkok',      name: { en: 'Chatuchak Weekend Market', th: 'ตลาดนัดจตุจักร', zh: '乍都乍周末市场', es: 'Mercado de Chatuchak' } },
    { id: 'pattaya', lat: 12.927, lng: 100.877, area: 'Chonburi',     name: { en: 'Pattaya (city hotels)', th: 'พัทยา (โรงแรมในเมือง)', zh: '芭提雅（市区酒店）', es: 'Pattaya (hoteles del centro)' } },
    { id: 'ayut',    lat: 14.355, lng: 100.568, area: 'Ayutthaya',    name: { en: 'Ayutthaya Historical Park', th: 'อุทยานประวัติศาสตร์อยุธยา', zh: '大城历史公园', es: 'Parque Histórico de Ayutthaya' } }
  ];

  // [from, to, icon, tint]
  PG.popularTrips = [
    ['bkk', 'suk', 'plane', '#e3eef0'],
    ['suk', 'bkk', 'plane', '#e3eef0'],
    ['dmk', 'ksr', 'plane', '#e3eef0'],
    ['siam', 'pattaya', 'beach', '#f6e3cf'],
    ['siam', 'ayut', 'temple', '#efe6c9'],
    ['icon', 'jj', 'city', '#e5ecd8']
  ];

  PG.place = function (id) {
    for (var i = 0; i < PG.places.length; i++) if (PG.places[i].id === id) return PG.places[i];
    return null;
  };
  PG.placeName = function (p, lang) {
    if (typeof p === 'string') p = PG.place(p);
    return p ? (p.name[lang] || p.name.en) : '';
  };
})(window.PG = window.PG || {});
