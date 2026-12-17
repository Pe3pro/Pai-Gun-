# Supabase + อีเมลจริง (Pai-Gun bookings)

เมื่อต่อ Supabase แล้ว ข้อมูลการจองจะอยู่บน server (ล้างเบราว์เซอร์ก็ไม่หาย) และ Edge Function `booking-api` จะส่งอีเมลจริงผ่าน **Resend**
ลูกค้ากลับมาที่หน้าการจองได้ 2 ทาง: ปุ่ม **"View or cancel my booking"** ในอีเมล (ลิงก์มี token ของแต่ละการจอง) หรือหน้า **"การจองของฉัน"** (`#/find`) กรอกเลข `PG-xxxx` + อีเมลที่ใช้จอง

## ตั้งค่าเพื่อเทสส่งอีเมล (ประมาณ 15 นาที, ใช้ free tier ทั้งหมด)

### 1. Resend (ส่งอีเมล)
1. สมัคร https://resend.com ด้วยอีเมลที่จะใช้รับอีเมลทดสอบ
2. ไปที่ **API Keys → Create API Key** (permission: Sending access) แล้ว copy key (`re_...`)
3. ยังไม่ต้องผูก domain: ช่วงเทสจะส่งจาก `onboarding@resend.dev` ได้ **เฉพาะไปที่อีเมลที่ใช้สมัคร Resend** เท่านั้น
   (ส่งหาลูกค้าจริงต้อง verify domain ใน Resend แล้วตั้ง `EMAIL_FROM` เป็น `Pai-Gun <booking@your-domain>`)

### 2. Supabase (database + Edge Function)
1. สมัคร https://supabase.com → **New project** (Region: Southeast Asia (Singapore)) ตั้ง **Database password** แล้วจดไว้
2. จด **Project ref** = `xxxx` ใน `https://xxxx.supabase.co` (Project Settings → General)
3. สร้าง **Access token** ที่ https://supabase.com/dashboard/account/tokens

### 3. ใส่ค่าใน GitHub (ไม่ commit secret ลง repo)
GitHub repo → **Settings → Environments → development**
- **Environment secrets:** `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `RESEND_API_KEY`
- **Environment variables:** `SUPABASE_PROJECT_REF`, `SITE_URL`
  - `SITE_URL` = หน้าเว็บที่เปิดแอป ใช้สร้างลิงก์ในอีเมล เช่น Live Server: `http://127.0.0.1:5500/paigun-web/index.html` หรือ `npm start`: `http://localhost:5500/`
  - (ไม่บังคับ) `EMAIL_FROM`, `DRIVER_LINE_OA`, `DRIVER_WHATSAPP`, `DRIVER_WECHAT`

### 4. Deploy
GitHub → **Actions → Deploy Supabase (development) → Run workflow** (branch `develop`)
workflow จะรัน migration, ตั้ง function secrets และ deploy `booking-api` ให้เอง (รันอัตโนมัติทุกครั้งที่ `paigun-web/supabase/**` บน `develop` เปลี่ยน)

### 5. ชี้แอปไปที่ Supabase
1. copy `js/config.local.example.js` เป็น `js/config.local.js` (ไฟล์นี้ git-ignored)
2. ใส่ **Project URL** และ **anon public key** (Project Settings → API)
3. เปิดแอป แถบ "โหมด Local" จะหายไป → จองโดยใช้อีเมลที่สมัคร Resend → อีเมลควรเข้าภายในไม่กี่วินาที

### ตรวจปัญหา
- Supabase Dashboard → Table editor → `email_log`: `sent` = ส่งแล้ว, `skipped` = ยังไม่ได้ตั้ง `RESEND_API_KEY`, `failed` = ดู column `error` (เช่น 403 = ส่งไปอีเมลอื่นที่ไม่ใช่อีเมลเจ้าของบัญชี Resend ขณะยังไม่ verify domain)
- Edge Functions → `booking-api` → Logs

## Admin (Supabase mode)
สร้าง user ใน Authentication แล้วตั้ง role owner (SQL editor):
`update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"owner"}' where email = '<owner email>';`
จากนั้นเข้า `#/admin` ด้วย email/password (แทน PIN)

## Deploy เองด้วย CLI (ทางเลือก)
```
cd paigun-web
supabase link --project-ref <ref>
supabase db push
supabase secrets set RESEND_API_KEY=... SITE_URL=... EMAIL_FROM="Pai-Gun <onboarding@resend.dev>"
supabase functions deploy booking-api --no-verify-jwt
```

หมายเหตุ: ไม่มี auto-cancel · server บังคับจองล่วงหน้าอย่างน้อย 1 วัน · ราคาคำนวณใหม่ฝั่ง server เสมอ · guest อ่าน/แก้ booking ได้เฉพาะเมื่อมี `token` (จากลิงก์ในอีเมล หรือจาก lookup ที่ต้องตรงทั้งเลขจอง + อีเมล)
