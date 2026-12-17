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

  /*
   * Exact pickup / drop-off points inside a big place (airport doors, terminals).
   * Only points published by a reliable source are listed; each one names its source (PG.pointSources).
   * Gates change: check the sources again before launch. Coordinates stay on the terminal,
   * the point is a text instruction for the driver (it does not change the price).
   *   use: 'pickup' | 'dropoff' | 'both'
   */
  PG.pointSources = {
    aotBkk: { name: 'AOT Suvarnabhumi – Transportation', url: 'https://suvarnabhumi.airportthai.co.th/service/airport-guide/detail/Transportation_BKK' },
    aotDmk: { name: 'AOT Don Mueang – Taxi service points', url: 'https://donmueang.airportthai.co.th/service/transportation/detail/211' },
    aaDmk:  { name: 'AirAsia – Don Mueang transport guide', url: 'https://www.airasia.com/blog/thailand/bangkok/don-mueang-airport-dmk-transport-guide/' }
  };
  var POINTS = {
    bkk: [
      { id: 'meet', use: 'pickup', src: 'aotBkk', label: { en: 'Arrival hall, Level 2 – driver meets you with a name sign', th: 'โถงผู้โดยสารขาเข้า ชั้น 2 – คนขับถือป้ายชื่อรอ', zh: '2楼到达大厅 – 司机举牌接机', es: 'Llegadas, Nivel 2 – el conductor te espera con un cartel' } },
      { id: 'l1g4', use: 'pickup', src: 'aotBkk', label: { en: 'Level 1, Gate 4 (outer curb) – app car pickup zone', th: 'ชั้น 1 ประตู 4 (ช่องทางด้านนอก) – จุดรับรถเรียกผ่านแอป', zh: '1楼 4号门（外侧车道）– 网约车上车点', es: 'Nivel 1, Puerta 4 (carril exterior) – zona de recogida de apps' } },
      { id: 'l1g8', use: 'pickup', src: 'aotBkk', label: { en: 'Level 1, Gate 8 – coach / van pickup', th: 'ชั้น 1 ประตู 8 – จุดรับรถตู้ / รถบัส', zh: '1楼 8号门 – 大巴/面包车上车点', es: 'Nivel 1, Puerta 8 – recogida de furgonetas / buses' } },
      { id: 'dep', use: 'dropoff', src: 'aotBkk', label: { en: 'Departures curb (tell the driver your airline)', th: 'จุดส่งผู้โดยสารขาออก (แจ้งสายการบินกับคนขับ)', zh: '出发层下车（请告知司机航空公司）', es: 'Salidas (indica tu aerolínea al conductor)' } }
    ],
    dmk: [
      { id: 't1meet', use: 'pickup', src: 'aotDmk', label: { en: 'Terminal 1 (International), arrival hall – name sign', th: 'อาคาร 1 (ระหว่างประเทศ) โถงขาเข้า – คนขับถือป้ายชื่อรอ', zh: '1号航站楼（国际）到达大厅 – 举牌接机', es: 'Terminal 1 (Internacional), llegadas – cartel con tu nombre' } },
      { id: 't1g6', use: 'pickup', src: 'aaDmk', label: { en: 'Terminal 1, Floor 1, Gate 6 – app car pickup zone', th: 'อาคาร 1 ชั้น 1 ประตู 6 – จุดรับรถเรียกผ่านแอป', zh: '1号航站楼 1楼 6号门 – 网约车上车点', es: 'Terminal 1, Planta 1, Puerta 6 – zona de recogida de apps' } },
      { id: 't1g8', use: 'pickup', src: 'aotDmk', label: { en: 'Terminal 1, Floor 1, Gate 8', th: 'อาคาร 1 ชั้น 1 ประตู 8', zh: '1号航站楼 1楼 8号门', es: 'Terminal 1, Planta 1, Puerta 8' } },
      { id: 't2g15', use: 'pickup', src: 'aotDmk', label: { en: 'Terminal 2 (Domestic), Floor 1, next to Gate 15', th: 'อาคาร 2 (ในประเทศ) ชั้น 1 ข้างประตู 15', zh: '2号航站楼（国内）1楼 15号门旁', es: 'Terminal 2 (Nacional), Planta 1, junto a la Puerta 15' } },
      { id: 't1dep', use: 'dropoff', src: 'aotDmk', label: { en: 'Terminal 1 (International) departures', th: 'อาคาร 1 (ระหว่างประเทศ) ขาออก', zh: '1号航站楼（国际）出发', es: 'Terminal 1 (Internacional) salidas' } },
      { id: 't2dep', use: 'dropoff', src: 'aotDmk', label: { en: 'Terminal 2 (Domestic) departures', th: 'อาคาร 2 (ในประเทศ) ขาออก', zh: '2号航站楼（国内）出发', es: 'Terminal 2 (Nacional) salidas' } }
    ]
  };
  PG.places.forEach(function (p) { if (POINTS[p.id]) p.points = POINTS[p.id]; });

  // Points of a place usable as pickup ('from') or drop-off ('to').
  PG.pointsFor = function (p, which) {
    p = PG.place(p);
    var want = which === 'to' ? 'dropoff' : 'pickup';
    return ((p && p.points) || []).filter(function (x) { return x.use === want || x.use === 'both'; });
  };
  PG.pointLabel = function (p, pointId, lang) {
    p = PG.place(p);
    var pt = ((p && p.points) || []).filter(function (x) { return x.id === pointId; })[0];
    return pt ? (pt.label[lang] || pt.label.en) : '';
  };

  // A place is either a preset id ('bkk') or a map pin object: { id: 'pin', lat, lng, name: { en }, area }.
  PG.makePin = function (lat, lng, label, area) {
    return { id: 'pin', lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6, name: { en: String(label || '').slice(0, 200) || (lat.toFixed(5) + ', ' + lng.toFixed(5)) }, area: area || '' };
  };
  PG.isPin = function (x) { return !!x && typeof x === 'object' && isFinite(x.lat) && isFinite(x.lng); };

  PG.place = function (id) {
    if (PG.isPin(id)) return id.name ? id : PG.makePin(id.lat, id.lng, id.label, id.area);
    for (var i = 0; i < PG.places.length; i++) if (PG.places[i].id === id) return PG.places[i];
    return null;
  };
  // Same spot: same preset id, or two points less than 100 m apart.
  PG.samePlace = function (a, b) {
    var A = PG.place(a), B = PG.place(b);
    if (!A || !B) return false;
    if (!PG.isPin(a) && !PG.isPin(b)) return A.id === B.id;
    return Math.abs(A.lat - B.lat) < 0.0009 && Math.abs(A.lng - B.lng) < 0.0009;
  };
  // Full text for a booking side: place + exact point + customer's own note (gate, lobby, building).
  PG.stopText = function (b, which, lang) {
    var place = b[which], parts = [PG.placeName(place, lang)];
    var pt = b[which + 'Point'] && PG.pointLabel(place, b[which + 'Point'], lang);
    if (pt) parts.push(pt);
    if (b[which + 'Detail']) parts.push(b[which + 'Detail']);
    return parts.join(' · ');
  };
  PG.placeName = function (p, lang) {
    p = PG.place(p);
    return p ? (p.name[lang] || p.name.en) : '';
  };
})(window.PG = window.PG || {});
