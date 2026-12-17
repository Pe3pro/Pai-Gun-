# Supabase setup (Pai-Gun bookings)

1. สร้าง Supabase project → รัน migration `migrations/202612170001_paigun_bookings.sql` (`supabase db push`)
2. สร้าง owner account ใน Auth แล้วตั้ง `app_metadata.role = "owner"` (SQL editor):
   `update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"owner"}' where email = '<owner email>';`
3. Deploy function: `supabase functions deploy booking-api --no-verify-jwt`
4. ตั้ง secrets (server-side เท่านั้น):
   ```
   supabase secrets set SITE_URL=https://<your-domain> SITE_ORIGIN=https://<your-domain> \
     RESEND_API_KEY=... EMAIL_FROM="Pai-Gun <booking@your-domain>" \
     DRIVER_LINE_OA=@yourid DRIVER_WHATSAPP=66xxxxxxxxx DRIVER_WECHAT=yourid
   ```
   ไม่มี `RESEND_API_KEY` → อีเมลจะถูก log เป็น `skipped` ใน `email_log` (ระบบยังทำงานได้)
5. ใส่ `url` และ `anonKey` ใน `js/config.js` → แอปจะสลับเป็น Supabase mode เอง (Admin ใช้ email/password แทน PIN)

หมายเหตุ: ไม่มี auto-cancel (ยกเลิกด้วยการกดปุ่มเท่านั้น) · server บังคับจองล่วงหน้าอย่างน้อย 1 วัน · ราคาถูกคำนวณใหม่ฝั่ง server เสมอ (ไม่เชื่อราคาจาก client) และ guest อ่าน/แก้ booking ได้เฉพาะเมื่อมี `token` จากลิงก์ใน email
