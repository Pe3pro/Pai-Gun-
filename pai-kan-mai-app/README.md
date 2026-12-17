# ไปกันไหม — Web App MVP

## เปิดต้นแบบ
เปิด `index.html` ด้วยเบราว์เซอร์สมัยใหม่ ระบบจะทำงานในโหมดตัวอย่างและเก็บข้อมูลไว้ในเบราว์เซอร์เครื่องนั้น

## ฟังก์ชันรุ่นทดลอง
- ค้นหา/กรองสถานที่และทริป; เลือกภาษาไทย อังกฤษ จีน ญี่ปุ่น เกาหลี
- ส่งคำขอจองและจัดการสถานะ/ราคาในหน้าเจ้าของเว็บ
- เพิ่ม แก้ ลบสถานที่ อัปโหลดรูป และเพิ่มลิงก์ YouTube
- บันทึกต้นทุนต่อทริป ปรับเป้ารายได้ และส่งออก CSV
- แก้ไขช่องทางติดต่อและเวลาให้บริการ

โหมดตัวอย่างยังไม่ใช่ระบบรับจองจริง: ยังไม่มีการล็อกอินที่บังคับใช้ ฐานข้อมูลออนไลน์ การแจ้งเตือน การชำระเงินจริง หรือการซิงก์อุปกรณ์ ราคาเป็นตัวอย่างเท่านั้น ข้อมูลสถานที่ใหม่ยังใช้คำอธิบายภาษาไทยในทุกภาษา
## Online login, database, and notifications

The next backend layer is prepared under the Supabase folder. It uses owner-only login with guest booking requests, hosted Postgres protected by row-level security, public destination media storage, and a server function that stores booking requests without exposing other customers' records. Owner alerts can be sent by email and LINE Official Account after the project and provider credentials are configured.

External configuration still required: Supabase project URL and publishable key, owner account with owner role, Resend sender/API key, LINE OA Messaging API channel access token and owner LINE user ID, and the deployed website domain. Follow `supabase/SETUP.md`. Secrets are server-side only. Do not share a service-role key or payment account details in chat or place them in browser files.
