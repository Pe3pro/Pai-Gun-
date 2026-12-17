# Map pin picker (จุดรับ-ส่งบนแผนที่)

## ลูกค้าใช้งานยังไง
1. หน้า "เลือกจุดรับ / จุดส่ง" มีแผนที่ + หมุดกลางจอ (แบบ Grab): ลากแผนที่ให้หมุดตรงจุด, แตะแผนที่, หรือกดปุ่ม "ตำแหน่งของฉัน"
2. ช่องค้นหา (พิมพ์ 3 ตัวอักษรขึ้นไป) หาโรงแรม ห้าง คอนโด ที่อยู่ในไทย กดผลลัพธ์แล้วแผนที่จะไปที่นั่น → กด **ใช้ตำแหน่งหมุดนี้**
3. สถานที่ยอดนิยม (สนามบิน ฯลฯ) ยังเลือกจากรายการได้เหมือนเดิม
4. หน้าราคา: แสดงเส้นทางบนแผนที่ + **ระยะทางตามถนนจริง** (ใช้คิดราคา per-km) + เวลาโดยประมาณ
5. ถ้าเป็นสนามบิน จะมีปุ่มเลือก **จุดรับ/ส่งที่แน่นอน** (ชั้น / ประตู) และทุกจุดมีช่อง "รายละเอียด" ให้พิมพ์เอง เช่น ล็อบบี้, ตึก B
6. ข้อความถึงคนขับ / email / หน้า Admin แสดงจุดแน่นอน + ลิงก์ Google Maps ของหมุด เพื่อให้คนขับกดนำทางได้เลย

## Provider ที่ใช้ตอนนี้ (ฟรี ไม่ต้องมี API key)
| งาน | Service | หมายเหตุ |
|---|---|---|
| แผนที่ | [Leaflet](https://leafletjs.com) 1.9.4 (vendored ใน `vendor/leaflet`) + tile ของ [OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/) | tile ของ OSM ใช้ได้กับ traffic น้อย ต้องมี attribution |
| ค้นหา / reverse geocode | [Photon](https://photon.komoot.io) (ข้อมูล OSM) | ออกแบบมาให้ค้นหาขณะพิมพ์ได้ (Nominatim ห้ามใช้แบบนี้) |
| ระยะทางตามถนน | [OSRM](https://project-osrm.org) demo server | เป็น demo server ไม่มี SLA |

ทุก service มี timeout + fallback: ค้นหาไม่ได้ก็เลือกจากรายการ/ปักหมุดได้, route ไม่ได้ก็ใช้ระยะเส้นตรง x 1.35 เหมือนเดิม
ตั้งค่า URL ทั้งหมดใน `js/config.js` → `maps` และ Edge Function ใช้ env `ROUTE_URL`

**ก่อน launch จริง** ควรเปลี่ยน tile/search/route ไปใช้ service ที่มี SLA (เช่น Google Maps Platform, MapTiler, หรือ host OSRM/Photon เอง) เพราะ server สาธารณะของ OSM/OSRM ไม่รองรับ traffic เชิงพาณิชย์จำนวนมาก

## Option: Google Maps Platform
ข้อมูลสถานที่ในไทย (โรงแรม/คอนโด) ของ Google ครบกว่า OSM มาก ราคา ณ ธ.ค. 2026 ([pricing](https://developers.google.com/maps/billing-and-pricing/pricing)):
| SKU | ฟรี/เดือน | เกินแล้ว (ต่อ 1,000) |
|---|---|---|
| Dynamic Maps | 10,000 | $7.00 |
| Autocomplete Requests | 10,000 (session usage ฟรีไม่จำกัด) | $2.83 |
| Place Details Essentials | 10,000 | $5.00 |
| Geocoding | 10,000 | $5.00 |
| Routes: Compute Routes Essentials | 10,000 | $5.00 |

ต้องมี Google Cloud project + billing account (บัตร) + API key ที่จำกัด HTTP referrer เป็น domain ของเรา

## แหล่งข้อมูลจุดรับในสนามบิน (`js/places.js` → `POINTS`)
| จุด | แหล่ง |
|---|---|
| BKK ชั้น 1 ประตู 4 (outer curb) จุดรับรถเรียกผ่านแอป, ชั้น 1 ประตู 8 รถบัส/รถตู้เช่าเหมา, ชั้น 2 โถงขาเข้า (limousine counters) | [AOT Suvarnabhumi – Transportation](https://suvarnabhumi.airportthai.co.th/service/airport-guide/detail/Transportation_BKK) |
| DMK อาคาร 1 ชั้น 1 ประตู 8, อาคาร 2 ชั้น 1 ข้างประตู 15 | [AOT Don Mueang – Taxi service points](https://donmueang.airportthai.co.th/service/transportation/detail/211) |
| DMK อาคาร 1 ชั้น 1 ประตู 6 จุดรับรถเรียกผ่านแอป | [AirAsia – DMK transport guide](https://www.airasia.com/blog/thailand/bangkok/don-mueang-airport-dmk-transport-guide/) (Grab ระบุ "International Arrival Exit 2 / Exit 5" ซึ่งเรียกต่างกัน: ควรให้คนขับยืนยันหน้างาน) |

ประตูสนามบินเปลี่ยนได้: **เช็คกับคนขับ/AOT อีกครั้งก่อน launch** และพิกัดของจุดย่อยใช้พิกัดอาคาร (จุดย่อยเป็นข้อความบอกคนขับ ไม่กระทบราคา)
