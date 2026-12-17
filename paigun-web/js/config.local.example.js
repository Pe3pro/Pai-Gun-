/*
 * Copy this file to js/config.local.js (git-ignored) and fill in your Supabase project values.
 * Supabase Dashboard → Project Settings → API: "Project URL" and the "anon public" key.
 * The anon key is designed to be public (RLS blocks direct table access), but keep it out of git while testing.
 * When this file is present with both values, the app switches from Local mode to Supabase mode:
 * bookings are saved on the server and real emails are sent by the booking-api Edge Function.
 */
window.PG.config.supabase = {
  url: 'https://YOUR-PROJECT-REF.supabase.co',
  anonKey: 'YOUR-ANON-PUBLIC-KEY'
};
