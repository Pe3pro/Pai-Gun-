# Pai-Gun (ไปกันไหม)

Web application for reserving trips in Bangkok for foreign tourists.

> **Status: Prototype / model concept.** The code here is an early proof of concept, not production-ready. The demo stores data in browser `localStorage`; Supabase is scaffolded but not connected (`supabase-config.js` is intentionally empty).

## Repository layout

| Path | Description |
|------|-------------|
| `pai-kan-mai-app/` | Static HTML/CSS/JS demo app + Supabase scaffold (migrations, Edge Function `create-booking-request`) |
| `pai-kan-mai-prototype.html` | Single-file clickable prototype |
| `pai-kan-mai-requirements.md` | Requirements |
| `pai-kan-mai-webapp-spec.md` / `.docx` | Web app specification |
| `research/` | Research notes (e.g. BKK per-km fare rates) |

See `pai-kan-mai-app/README.md` and `pai-kan-mai-app/supabase/SETUP.md` for setup.

## Secrets

Never commit service-role keys, Resend/LINE tokens, or payment details. Only the Supabase project URL and publishable key belong in `supabase-config.js`; everything else goes into Supabase Function Secrets.


## paigun-web (booking app)
แอปจองรถตามเดโม่ล่าสุด อยู่ใน [`paigun-web/`](paigun-web/README.md) (โฟลเดอร์ `pai-kan-mai-app/` คือ prototype เดิม เก็บไว้อ้างอิง)
