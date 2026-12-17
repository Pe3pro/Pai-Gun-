// Supabase Edge Function: create booking request without exposing booking rows to guests.
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("SITE_ORIGIN") ?? "*", // Set exact production origin before launch.
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ error: "Invalid JSON" }, 400); }

  const required = ["customer_name", "contact_channel", "contact_value", "travel_date", "pickup_time", "pickup_location"];
  if (required.some((key) => typeof body[key] !== "string" || !(body[key] as string).trim())) {
    return reply({ error: "Missing required booking fields" }, 400);
  }
  const passengers = Number(body.passenger_count);
  const bags = Number(body.bag_count);
  if (!Number.isInteger(passengers) || passengers < 1 || passengers > 4 || !Number.isInteger(bags) || bags < 0 || bags > 3) {
    return reply({ error: "Passenger or baggage limits exceeded" }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return reply({ error: "Booking service is not configured" }, 503);
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const publicReference = `PKM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

  const record = {
    public_reference: publicReference,
    customer_name: String(body.customer_name).trim().slice(0, 120),
    contact_channel: String(body.contact_channel).trim().slice(0, 32),
    contact_value: String(body.contact_value).trim().slice(0, 240),
    locale: String(body.locale ?? "th").slice(0, 8),
    destination_id: null,
    custom_trip: typeof body.custom_trip === "string" ? body.custom_trip.slice(0, 2000) : null,
    travel_date: String(body.travel_date),
    pickup_time: String(body.pickup_time),
    pickup_location: String(body.pickup_location).trim().slice(0, 500),
    stops: typeof body.stops === "string" ? body.stops.slice(0, 2000) : null,
    passenger_count: passengers,
    bag_count: bags,
    customer_notes: typeof body.customer_notes === "string" ? body.customer_notes.slice(0, 2000) : null,
  };

  if (typeof body.destination_slug === "string" && body.destination_slug) {
    const { data: destination } = await admin.from("destinations").select("id").eq("slug", body.destination_slug).maybeSingle();
    record.destination_id = destination?.id ?? null;
  }
  const { data, error } = await admin.from("booking_requests").insert(record).select("id, public_reference").single();
  if (error) return reply({ error: "Unable to save booking request" }, 500);

  const ownerEmail = Deno.env.get("OWNER_NOTIFICATION_EMAIL");
  const emailKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("RESEND_FROM_EMAIL");
  const email = record.contact_channel.toLowerCase() === "อีเมล" || record.contact_channel.toLowerCase() === "email"
    ? record.contact_value
    : null;
  const summary = `Booking ${publicReference}\nDate: ${record.travel_date} ${record.pickup_time}\nPickup: ${record.pickup_location}\nGuests: ${passengers}; bags: ${bags}\nContact: ${record.contact_channel} ${record.contact_value}`;

  async function send(to: string, subject: string, text: string, recipientType: "owner" | "customer") {
    let ok = false;
    let providerReference: string | null = null;
    let errorMessage: string | null = null;
    try {
      const result = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${emailKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [to], subject, text }),
      });
      const response = await result.json().catch(() => ({}));
      ok = result.ok;
      providerReference = response.id ?? null;
      if (!ok) errorMessage = String(response.message ?? "Email provider error").slice(0, 500);
    } catch (error) {
      errorMessage = String(error).slice(0, 500);
    }
    await admin.from("notification_events").insert({
      booking_id: data.id, recipient_type: recipientType, channel: "email",
      event_type: recipientType === "owner" ? "new_booking" : "request_received",
      status: ok ? "sent" : "failed", provider_reference: providerReference,
      error_message: errorMessage, sent_at: ok ? new Date().toISOString() : null,
    });
    return ok;
  }

  const notifications: Record<string, boolean> = {};
  if (emailKey && from && ownerEmail) notifications.owner_email = await send(ownerEmail, `New booking request ${publicReference}`, summary, "owner");
  if (email && emailKey && from) notifications.customer_email = await send(email, `We received your trip request ${publicReference}`, `We received your request. The driver will check availability and confirm the final price.\n\nReference: ${publicReference}`, "customer");

  const lineToken = Deno.env.get("LINE_CHANNEL_ACCESS_TOKEN");
  const lineOwnerId = Deno.env.get("LINE_OWNER_USER_ID");
  if (lineToken && lineOwnerId) {
    let lineOk = false;
    let lineReference: string | null = null;
    let lineError: string | null = null;
    try {
      const lineResponse = await fetch("https://api.line.me/v2/bot/message/push", {
        method: "POST",
        headers: { Authorization: `Bearer ${lineToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ to: lineOwnerId, messages: [{ type: "text", text: `New request ${publicReference}\n${record.travel_date} ${record.pickup_time}\n${record.pickup_location}\n${passengers} passengers, ${bags} bags\nContact: ${record.contact_channel} ${record.contact_value}` }] }),
      });
      const lineBody = await lineResponse.json().catch(() => ({}));
      lineOk = lineResponse.ok;
      lineReference = lineBody.sentMessages?.[0]?.id ?? null;
      if (!lineOk) lineError = JSON.stringify(lineBody).slice(0, 500);
    } catch (error) {
      lineError = String(error).slice(0, 500);
    }
    notifications.owner_line = lineOk;
    await admin.from("notification_events").insert({
      booking_id: data.id, recipient_type: "owner", channel: "line", event_type: "new_booking",
      status: lineOk ? "sent" : "failed", provider_reference: lineReference,
      error_message: lineError, sent_at: lineOk ? new Date().toISOString() : null,
    });
  }

  return reply({ public_reference: publicReference, notifications });
});



