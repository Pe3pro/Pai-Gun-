# Supabase setup (Pai-Gun bookings)

1. สร้าง Supabase project → รัน migration `migrations/202612170001_paigun_bookings.sql` (`supabase db push`)
2. สร้าง owner account ใน Auth แล้วตั้ง `app_metadata.role = "owner"` (SQL editor):
   `update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"owner"}' where email = '<owner email>';`
3. Deploy function: `supabase functions deploy booking-api --no-verify-jwt`
4. ตั้ง secrets (server-side เท่านั้น):
   ```
   supabase secrets set SITE_URL=https://<your-domain> SITE_ORIGIN=https://<your-domain> \
     RESEND_API_KEY=... EMAIL_FROM="Pai-Gun <booking@your-domain>" CRON_SECRET=<random> \
     DRIVER_LINE_OA=@yourid DRIVER_WHATSAPP=66xxxxxxxxx DRIVER_WECHAT=yourid
   ```
   ไม่มี `RESEND_API_KEY` → อีเมลจะถูก log เป็น `skipped` ใน `email_log` (ระบบยังทำงานได้)
5. Auto-cancel ทุก 5 นาที (pg_cron + pg_net เรียก function action `sweep` ซึ่งจะส่ง email ยกเลิกด้วย):
   ```sql
   create extension if not exists pg_net;
   select cron.schedule('paigun-sweep', '*/5 * * * *', $$
     select net.http_post(
       url := 'https://<project-ref>.supabase.co/functions/v1/booking-api',
       headers := '{"Content-Type":"application/json","x-cron-secret":"<CRON_SECRET>"}'::jsonb,
       body := '{"action":"sweep"}'::jsonb);
   $$);
   ```
6. ใส่ `url` และ `anonKey` ใน `js/config.js` → แอปจะสลับเป็น Supabase mode เอง (Admin ใช้ email/password แทน PIN)

หมายเหตุ: ราคาถูกคำนวณใหม่ฝั่ง server เสมอ (ไม่เชื่อราคาจาก client) และ guest อ่าน/แก้ booking ได้เฉพาะเมื่อมี `token` จากลิงก์ใน email
