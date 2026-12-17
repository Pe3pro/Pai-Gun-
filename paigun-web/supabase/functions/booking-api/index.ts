// Supabase Edge Function: booking-api
// Public actions: create, get (id + token), lookup (id + email -> token), update (contacted | customer cancel)
// Owner actions (JWT app_metadata.role = 'owner'): admin_list, update (confirm/cancel/contacted/reconfirm)
// Emails via Resend when RESEND_API_KEY is set, otherwise logged as 'skipped'.
import { createClient } from "npm:@supabase/supabase-js@2";

// Page that serves the app. Email links are SITE_URL + "#/booking/..." so it may end in "/" or ".html".
const RAW_SITE_URL = Deno.env.get("SITE_URL") ?? "http://localhost:5500/";
const SITE_URL = /(\/|\.html)$/.test(RAW_SITE_URL) ? RAW_SITE_URL : RAW_SITE_URL + "/";
const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("SITE_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

// ---- pricing (must match js/pricing.js) ----
const PLACES: Record<string, [number, number]> = {
  bkk: [13.690, 100.750], dmk: [13.913, 100.607], suk: [13.737, 100.560], siam: [13.746, 100.534],
  silom: [13.729, 100.534], ksr: [13.759, 100.497], palace: [13.750, 100.491], icon: [13.727, 100.510],
  jj: [13.800, 100.553], pattaya: [12.927, 100.877], ayut: [14.355, 100.568],
};
const PLACE_NAMES: Record<string, string> = {
  bkk: "Suvarnabhumi Airport (BKK)", dmk: "Don Mueang Airport (DMK)", suk: "Sukhumvit – Asok", siam: "Siam Paragon",
  silom: "Silom", ksr: "Khao San Road", palace: "Grand Palace", icon: "ICONSIAM", jj: "Chatuchak Weekend Market",
  pattaya: "Pattaya (city hotels)", ayut: "Ayutthaya Historical Park",
};
const placeName = (id: string) => PLACE_NAMES[id] ?? id;
function km(a: string, b: string) {
  const [la1, lo1] = PLACES[a], [la2, lo2] = PLACES[b], r = Math.PI / 180;
  const h = Math.sin((la2 - la1) * r / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin((lo2 - lo1) * r / 2) ** 2;
  return Math.max(3, Math.round(2 * 6371 * Math.asin(Math.sqrt(h)) * 1.35));
}
function fare(k: number, vehicle: string) {
  let p = k <= 2 ? 60 : 60 + 13 * (k - 2);
  p = Math.max(300, p) * (vehicle === "van" ? 1.3 : 1);
  return Math.round(p / 10) * 10;
}

// Bookings must be made at least this many days ahead (Bangkok date, UTC+7)
const MIN_DAYS_AHEAD = 1;
const bkkDate = (days: number) => new Date(Date.now() + 7 * 3600e3 + days * 86400e3).toISOString().slice(0, 10);

// DB row <-> client shape
const toClient = (r: any) => r && ({
  id: r.id, token: r.token, from: r.from_place, to: r.to_place, km: r.km, vehicle: r.vehicle, price: r.price_thb,
  date: r.travel_date, time: String(r.pickup_time).slice(0, 5), pax: r.pax, name: r.customer_name, email: r.customer_email,
  phone: r.customer_phone, note: r.note, lang: r.lang, status: r.status, contacted: r.contacted, contactChannel: r.contact_channel,
confirmedAt: r.confirmed_at, cancelledAt: r.cancelled_at, cancelledBy: r.cancelled_by,
  reconfirmSentAt: r.reconfirm_sent_at, createdAt: r.created_at,
});

// ---- email ----
const SUBJECT: Record<string, Record<string, string>> = {
  request:   { en: "Booking request received – {id}", th: "ได้รับคำขอจองแล้ว – {id}", zh: "已收到预订申请 – {id}", es: "Solicitud de reserva recibida – {id}" },
  confirmed: { en: "Booking confirmed – {id}", th: "ยืนยันการจองแล้ว – {id}", zh: "预订已确认 – {id}", es: "Reserva confirmada – {id}" },
  cancelled: { en: "Booking cancelled – {id}", th: "การจองถูกยกเลิก – {id}", zh: "预订已取消 – {id}", es: "Reserva cancelada – {id}" },
};
const BODY: Record<string, Record<string, string>> = {
  request:   { en: "We have received your booking request. Please message the driver to confirm your trip.", th: "เราได้รับคำขอจองของคุณแล้ว กรุณาทักคนขับเพื่อยืนยันทริป", zh: "我们已收到您的预订申请。请联系司机确认行程。", es: "Hemos recibido tu solicitud. Escribe al conductor para confirmar el viaje." },
  confirmed: { en: "Great news! Your driver has confirmed your trip.", th: "คนขับยืนยันทริปของคุณเรียบร้อยแล้ว", zh: "好消息！司机已确认您的行程。", es: "¡Buenas noticias! El conductor ha confirmado tu viaje." },
  cancelled: { en: "This booking has been cancelled.", th: "การจองนี้ถูกยกเลิกแล้ว", zh: "此预订已取消。", es: "Esta reserva se ha cancelado." },
};
const MANAGE: Record<string, string> = { en: "View or cancel my booking", th: "ดูหรือยกเลิกการจองของฉัน", zh: "查看或取消我的预订", es: "Ver o cancelar mi reserva" };
const FIND_HINT: Record<string, string> = {
  en: "Lost this link? Find your booking with booking no. {id} and this email address:",
  th: "หาลิงก์ไม่เจอ? ค้นหาการจองด้วยเลข {id} และอีเมลนี้ได้ที่",
  zh: "找不到链接？可用预订编号 {id} 和本邮箱查询：",
  es: "¿Perdiste el enlace? Busca tu reserva con el n.º {id} y este correo en",
};
const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

async function sendEmail(type: "request" | "confirmed" | "cancelled", r: any) {
  const L = r.lang in SUBJECT[type] ? r.lang : "en";
  const subject = SUBJECT[type][L].replace("{id}", r.id);
  const manage = `${SITE_URL}#/booking/${r.id}?t=${r.token}`;
  const find = `${SITE_URL}#/find`;
  const driver = { line: Deno.env.get("DRIVER_LINE_OA") ?? "@paigun", wa: Deno.env.get("DRIVER_WHATSAPP") ?? "66800000000", wechat: Deno.env.get("DRIVER_WECHAT") ?? "paigun_driver" };
  const html = `<div style="font-family:sans-serif;max-width:520px">
    <h2 style="color:#1e5b4b">Pai-Gun</h2><p>Hi ${esc(r.customer_name)},</p><p>${BODY[type][L]}</p>
    <div style="background:#f8f7f1;border-radius:10px;padding:12px"><b>${r.id}</b><br>${esc(placeName(r.from_place))} → ${esc(placeName(r.to_place))}<br>
    ${r.travel_date} · ${String(r.pickup_time).slice(0, 5)} · ${r.vehicle} · ${r.pax} pax<br><b>฿${r.price_thb.toLocaleString("en-US")}</b> (pay the driver on the day)</div>
    ${type === "request" ? `<p><a href="https://line.me/R/ti/p/${encodeURIComponent(driver.line)}">LINE</a> · <a href="https://wa.me/${driver.wa}">WhatsApp</a> · WeChat ID: ${driver.wechat}</p>` : ""}
    ${type !== "cancelled" ? `<p><a href="${manage}" style="display:inline-block;background:#1e5b4b;color:#fff;padding:10px 16px;border-radius:10px;text-decoration:none">${MANAGE[L]}</a></p>` : ""}
    <p style="color:#666;font-size:13px">${FIND_HINT[L].replace("{id}", r.id)} <a href="${find}">${find}</a></p></div>`;

  const key = Deno.env.get("RESEND_API_KEY");
  const log = { booking_id: r.id, type, to_email: r.customer_email } as any;
  if (!key) { await db.from("email_log").insert({ ...log, status: "skipped", error: "RESEND_API_KEY not set" }); return; }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: Deno.env.get("EMAIL_FROM") ?? "Pai-Gun <onboarding@resend.dev>", to: r.customer_email, subject, html }),
    });
    const j = await res.json();
    await db.from("email_log").insert({ ...log, status: res.ok ? "sent" : "failed", provider_id: j.id ?? null, error: res.ok ? null : JSON.stringify(j) });
  } catch (e) {
    await db.from("email_log").insert({ ...log, status: "failed", error: String(e) });
  }
}

async function isOwner(req: Request) {
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
  if (!jwt) return false;
  const { data } = await db.auth.getUser(jwt);
  return data.user?.app_metadata?.role === "owner";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  let body: any; try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }

  switch (body.action) {
    case "create": {
      const b = body.booking ?? {};
      const req_ = ["from", "to", "vehicle", "date", "time", "name", "email", "phone"];
      if (req_.some((k) => typeof b[k] !== "string" || !b[k].trim())) return json({ error: "errReq" }, 400);
      if (!(b.from in PLACES) || !(b.to in PLACES) || b.from === b.to) return json({ error: "errPick" }, 400);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email)) return json({ error: "errEmail" }, 400);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date) || b.date < bkkDate(MIN_DAYS_AHEAD)) return json({ error: "errAdvance" }, 400);
      const vehicle = b.vehicle === "van" ? "van" : "sedan";
      const pax = Math.min(vehicle === "van" ? 9 : 3, Math.max(1, Number(b.pax) || 1));
      const k = km(b.from, b.to); // price is recomputed server-side, never trusted from the client
      for (let i = 0; i < 5; i++) {
        const id = `PG-${1000 + Math.floor(Math.random() * 9000)}`;
        const { data, error } = await db.from("bookings").insert({
          id, from_place: b.from, to_place: b.to, km: k, vehicle, price_thb: fare(k, vehicle), travel_date: b.date, pickup_time: b.time, pax,
          customer_name: b.name.trim().slice(0, 120), customer_email: b.email.trim().slice(0, 200), customer_phone: b.phone.trim().slice(0, 40),
          note: (b.note ?? "").slice(0, 1000), lang: ["en", "th", "zh", "es"].includes(b.lang) ? b.lang : "en",
        }).select().single();
        if (!error) { await sendEmail("request", data); return json({ booking: toClient(data) }); }
        if (error.code !== "23505") return json({ error: "Unable to save booking" }, 500); // retry only on id clash
      }
      return json({ error: "Unable to allocate booking id" }, 500);
    }
    case "get": {
      const { data } = await db.from("bookings").select().eq("id", body.id).eq("token", body.token ?? "").maybeSingle();
      return data ? json({ booking: toClient(data) }) : json({ error: "Not found" }, 404);
    }
    case "lookup": {
      // Guest "Find my booking": booking no. + the email used to book. Returns the token so the page can open it.
      const id = String(body.id ?? "").trim().toUpperCase();
      const email = String(body.email ?? "").trim().toLowerCase();
      if (!/^PG-[0-9]{4,6}$/.test(id) || !email) return json({ error: "Not found" }, 404);
      const { data } = await db.from("bookings").select().eq("id", id).maybeSingle();
      if (!data || String(data.customer_email).trim().toLowerCase() !== email) return json({ error: "Not found" }, 404);
      return json({ booking: toClient(data) });
    }
    case "update": {
      const owner = await isOwner(req);
      const { data: row } = await db.from("bookings").select().eq("id", body.id).maybeSingle();
      if (!row || (!owner && row.token !== body.token)) return json({ error: "Not found" }, 404);
      const p = body.patch ?? {}, upd: any = {};
      let email: "confirmed" | "cancelled" | null = null;
      if (p.contacted === true) { upd.contacted = true; upd.contact_channel = String(p.contactChannel ?? "manual").slice(0, 20); }
      // Customers may cancel only while pending; once confirmed it is a deal with the driver (admin cancels).
      if (p.status === "cancelled" && (row.status === "pending" || (owner && row.status === "confirmed"))) {
        upd.status = "cancelled"; upd.cancelled_at = new Date().toISOString(); upd.cancelled_by = owner ? "admin" : "customer"; email = "cancelled";
      }
      if (owner && p.status === "confirmed" && row.status === "pending") { upd.status = "confirmed"; upd.confirmed_at = new Date().toISOString(); email = "confirmed"; }
      if (owner && p.reconfirmSentAt) upd.reconfirm_sent_at = new Date().toISOString();
      if (!Object.keys(upd).length) return json({ booking: toClient(row) });
      const { data } = await db.from("bookings").update(upd).eq("id", row.id).select().single();
      if (email) await sendEmail(email, data);
      return json({ booking: toClient(data) });
    }
    case "admin_list": {
      if (!(await isOwner(req))) return json({ error: "Forbidden" }, 403);
      const { data } = await db.from("bookings").select().order("created_at", { ascending: false }).limit(500);
      return json({ bookings: (data ?? []).map(toClient) });
    }
    default:
      return json({ error: "Unknown action" }, 400);
  }
});
