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
1. ลูกค้าเลือกจุดรับ-ส่ง (หรือกดการ์ดทริปยอดนิยม) → เห็นราคา + หมายเหตุ "ราคาอาจปรับตามหน้างาน"
2. กรอกชื่อ / email / เบอร์ → กดจอง → สถานะ **Pending** พร้อมเลข `PG-xxxx`
3. ปุ่ม "ยืนยันกับคนขับ": LINE / WeChat (copy ข้อความ + ID) / WhatsApp ทุกปุ่มมีข้อความสำเร็จรูป (เลขจอง วัน/เวลา จุดรับ-ส่ง ราคา)
4. Email "คำขอจองได้รับแล้ว" + ลิงก์ดู/ยกเลิกการจอง
5. คนขับคุยแล้วกด **Confirm** ในหน้า Admin → email "Booking Confirmed"
6. ไม่ทักภายใน `contactWindowHours` (2 ชม.) → **auto-cancel** · ก่อนวันเดินทาง 1 วัน Admin เห็นปุ่ม reconfirm (เปิด WhatsApp พร้อมข้อความ)
7. ลูกค้ายกเลิกเองได้ผ่านลิงก์ใน email

## โครงสร้างโค้ด
| ไฟล์ | หน้าที่ |
|---|---|
| `js/config.js` | เรทราคา, contact ของคนขับ, ช่วงเวลา auto-cancel, Supabase keys |
| `js/i18n.js` | ข้อความ 4 ภาษา + `PG.t()` |
| `js/places.js` | สถานที่ (lat/lng) + การ์ดทริปยอดนิยม |
| `js/pricing.js` | คำนวณระยะทาง + ค่าโดยสาร 60 บาท 2 กม.แรก + 13 บาท/กม. ขั้นต่ำ 300, รถตู้ x1.3 |
| `js/store.js` | Storage adapter: `LocalStore` (localStorage) / `SupabaseStore` (Edge Function) |
| `js/booking.js` | Lifecycle: create → pending → confirmed / cancelled, auto-cancel, reconfirm |
| `js/contact.js` | ข้อความสำเร็จรูป + deep link LINE / WhatsApp / WeChat |
| `js/email.js` | Template email 3 แบบ (request / confirmed / cancelled) + outbox สำหรับ Local mode |
| `js/app.js` | UI + hash router (`#/lang`, `#/home`, `#/pick/from`, `#/quote`, `#/form`, `#/booking/PG-1234?t=…`, `#/admin`) |
| `supabase/` | Migration + Edge Function `booking-api` |

## ก่อนใช้งานจริง (TODO)
- ใส่ LINE OA ID / WeChat ID / WhatsApp จริงใน `js/config.js` (ตอนนี้เป็น placeholder)
- ต่อ Supabase: ดู `supabase/README.md`
- ตั้ง email sender (Resend) + domain
- ตัดสินใจเรื่อง driver คนเดียว vs หลายคน (ตอนนี้ออกแบบเป็นคนขับคนเดียว)
