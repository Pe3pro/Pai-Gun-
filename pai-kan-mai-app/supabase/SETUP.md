# เตรียมระบบล็อกอิน ฐานข้อมูล และการแจ้งเตือน

โค้ดหลังบ้านเตรียมไว้แล้ว แต่ยังไม่เชื่อมกับบัญชีออนไลน์จริง เพราะต้องใช้โปรเจกต์และข้อมูลรับรองของเจ้าของเว็บ

## แนวทางระบบที่เลือกสำหรับรุ่นแรก

- **Supabase Auth:** ล็อกอินเจ้าของเว็บคนเดียว ลูกค้าส่งคำขอจองได้โดยไม่สมัครบัญชี
- **Supabase Postgres:** เก็บสถานที่ แพ็กเกจ คำขอจอง ค่าใช้จ่าย และการตั้งค่าบริการ
- **Supabase Storage:** เก็บรูปสถานที่
- **Supabase Edge Function:** รับคำขอจองจากหน้าเว็บและส่งการแจ้งเตือน โดยไม่เปิดข้อมูลการจองแก่ผู้ใช้ทั่วไป
- **อีเมลและ LINE Official Account:** แจ้งเจ้าของเมื่อมีคำขอใหม่; ลูกค้ารับอีเมลตอบรับเมื่อเลือกอีเมลเป็นช่องทางติดต่อ

## สิ่งที่ต้องเตรียม

1. สร้าง Supabase project และบัญชีเจ้าของเว็บ
2. ตั้งค่า role ของบัญชีเจ้าของเป็น owner ผ่านทางหลังบ้านที่เชื่อถือได้ และปิดการสมัครสมาชิกสาธารณะ
3. รันไฟล์ migration ในโฟลเดอร์ migrations เพื่อสร้างตารางและสิทธิ์
4. Deploy Edge Function create-booking-request
5. เพิ่ม secrets ใน Supabase Function Secrets: project URL, service role secret, URL เว็บจริง, อีเมลผู้ดูแล, Resend API key, sender email, LINE channel access token และ LINE owner user ID
6. เปิด Messaging API ให้ LINE Official Account และเพิ่มบัญชีเจ้าของเป็นเพื่อนกับ OA เพื่อรับ push message
7. ใส่ Supabase project URL กับ publishable key ใน supabase-config.js เท่านั้น
8. เผยแพร่เว็บบน HTTPS domain และตั้งค่า allowed origins/site URL ให้ตรงกับ domain จริง

ห้ามใส่ service role key, Resend API key, LINE channel token, รหัสผ่าน หรือเลขบัญชีธนาคารในไฟล์หน้าเว็บหรือส่งผ่านแชต คีย์ลับต้องตั้งใน Function Secrets เท่านั้น

## ไฟล์ที่เกี่ยวข้อง

- migrations/202612160001_initial.sql: schema และ row-level security
- functions/create-booking-request/index.ts: ตรวจข้อมูล บันทึกคำขอ และส่งอีเมล/LINE OA
- functions/.env.example: รายชื่อ secrets ที่ต้องตั้ง
- ../supabase-config.js: ค่าฝั่ง browser ที่เปิดเผยได้ โดยตอนนี้เว้นว่างไว้

## รายการที่ยังไม่พร้อมเปิดใช้

ยังไม่มี Supabase project URL/key, owner account/role, Resend sender/API key, LINE Messaging API token/owner user ID หรือ hosting domain จึงยังยืนยันตัวตน เก็บข้อมูลออนไลน์ และส่งข้อความจริงไม่ได้ โหมดตัวอย่างยังเก็บข้อมูลไว้ใน browser จนกว่าจะเชื่อมและ deploy ระบบครบ
