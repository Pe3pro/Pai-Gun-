# Pai-Gun web app

Mobile-first booking web app สำหรับรถรับส่ง กรุงเทพฯ · พัทยา · อยุธยา ทำตาม demo ที่ approve แล้ว
ไม่ต้อง login · เลือกภาษา TH / EN / ZH / ES · ราคาแบบ per-km · ไม่มีมัดจำ จ่ายคนขับวันเดินทาง (เงินสด / PromptPay)

## เปิดใน VS Code
1. เปิดโฟลเดอร์ repo ใน VS Code
2. ติดตั้ง extension **Live Server** (VS Code จะแนะนำให้เอง) แล้วคลิกขวา `paigun-web/index.html` → *Open with Live Server*
   หรือรัน `npm start` ในโฟลเดอร์ `paigun-web` แล้วเปิด http://localhost:5500
   (ดับเบิลคลิก `index.html` ก็ใช้ได้ เพราะไม่ได้ใช้ ES modules)
3. รัน unit test ราคา: `npm test`

ยังไม่ได้ต่อ Supabase แอปจะรันใน **Local mode** ข้อมูลการจองเก็บใน `localStorage` ของเบราว์เซอร์ และอีเมลจะแสดงเป็น preview ในหน้าจอ
หน้า Admin: `#/admin` รหัส demo คือ `1234` (แก้ใน `js/config.js`)

## Booking flow
1. ลูกค้าเลือกจุดรับ-ส่ง: ค้นหา / ปักหมุดบนแผนที่ / เลือกสถานที่ยอดนิยม (หรือกดการ์ดทริปยอดนิยม) ราคาคิดจากระยะทางตามถนนจริง → เลือกวัน (**ต้องจองล่วงหน้าอย่างน้อย 1 วัน**) → เห็นราคา + หมายเหตุ "ราคาอาจปรับตามหน้างาน"
2. กรอกชื่อ / email / เบอร์ → กดจอง → สถานะ **Pending** พร้อมเลข `PG-xxxx`
3. ปุ่ม "ยืนยันกับคนขับ": LINE / WeChat (copy ข้อความ + ID) / WhatsApp ทุกปุ่มมีข้อความสำเร็จรูป (เลขจอง วัน/เวลา จุดรับ-ส่ง ราคา)
4. Email "คำขอจองได้รับแล้ว" + ลิงก์ดู/ยกเลิกการจอง (ลิงก์มี token ต่อการจอง)
   ถ้าหาอีเมลไม่เจอ: เมนู **การจองของฉัน** (`#/find`) กรอกเลข `PG-xxxx` + อีเมลที่ใช้จอง
5. คนขับคุยแล้วกด **Confirm** ในหน้า Admin → email "Booking Confirmed"
6. ก่อนวันเดินทาง 1 วัน Admin เห็นปุ่ม reconfirm (เปิด WhatsApp พร้อมข้อความ)
7. **ไม่มี auto-cancel** ยกเลิกด้วยการกดปุ่มเท่านั้น: ลูกค้ายกเลิกเองได้ผ่านลิงก์ใน email ระหว่างที่ยัง Pending เมื่อ Confirmed แล้วถือว่าตกลงกับคนขับแล้ว (เปลี่ยน/ยกเลิกต้องคุยกับคนขับ แล้ว Admin เป็นคนกดยกเลิก)

## โครงสร้างโค้ด
| ไฟล์ | หน้าที่ |
|---|---|
| `js/config.local.js` | (git-ignored, ไม่บังคับ) Supabase url + anon key สำหรับเทส copy จาก `config.local.example.js` |
| `js/config.js` | เรทราคา, contact ของคนขับ, จำนวนวันที่ต้องจองล่วงหน้า (`minDaysAhead`), Supabase keys |
| `js/i18n.js` | ข้อความ 4 ภาษา + `PG.t()` |
| `js/places.js` | สถานที่ (lat/lng) + การ์ดทริปยอดนิยม + จุดรับ/ส่งในสนามบิน (ประตู/ชั้น พร้อมแหล่งอ้างอิง) |
| `js/geo.js` | ค้นหาสถานที่ / reverse geocode (Photon) + ระยะทางตามถนน (OSRM) พร้อม fallback |
| `js/mapui.js` | แผนที่ Leaflet: หมุดเลือกจุด + แผนที่เส้นทางหน้าราคา (ดู `MAPS.md`) |
| `js/i18n-map.js` | ข้อความ 4 ภาษาของส่วนแผนที่ |
| `js/pricing.js` | คำนวณระยะทาง + ค่าโดยสาร 60 บาท 2 กม.แรก + 13 บาท/กม. ขั้นต่ำ 300, รถตู้ x1.3 |
| `js/store.js` | Storage adapter: `LocalStore` (localStorage) / `SupabaseStore` (Edge Function) |
| `js/booking.js` | Lifecycle: create → pending → confirmed / cancelled, กฎจองล่วงหน้า, reconfirm |
| `js/contact.js` | ข้อความสำเร็จรูป + deep link LINE / WhatsApp / WeChat |
| `js/email.js` | Template email 3 แบบ (request / confirmed / cancelled) + outbox สำหรับ Local mode |
| `js/app.js` | UI + hash router (`#/lang`, `#/home`, `#/pick/from`, `#/quote`, `#/form`, `#/booking/PG-1234?t=…`, `#/find`, `#/admin`) |
| `supabase/` | Migration + Edge Function `booking-api` |
| `vendor/leaflet/` | Leaflet 1.9.4 (BSD-2) ไม่ต้องพึ่ง CDN |

## ก่อนใช้งานจริง (TODO)
- ใส่ LINE OA ID / WeChat ID / WhatsApp จริงใน `js/config.js` ตอนเตรียม release (ตอนนี้เป็น placeholder)
- ต่อ Supabase + ส่งอีเมลจริง (Resend): ดูขั้นตอนใน `supabase/README.md` (deploy ผ่าน GitHub Actions)
- verify domain ใน Resend ก่อนส่งหาลูกค้าจริง (ช่วงเทสส่งได้เฉพาะอีเมลเจ้าของบัญชี Resend)
- ตัดสินใจเรื่อง driver คนเดียว vs หลายคน (ตอนนี้ออกแบบเป็นคนขับคนเดียว)
