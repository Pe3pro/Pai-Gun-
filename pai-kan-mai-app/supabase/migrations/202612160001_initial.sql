-- Pai Kan Mai initial schema. Apply through Supabase migrations after creating a project.
create extension if not exists pgcrypto;

create or replace function public.is_owner()
returns boolean
language sql stable
set search_path = ''
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'owner';
$$;

grant execute on function public.is_owner() to authenticated;

create table if not exists public.destinations (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name_i18n jsonb not null default '{}'::jsonb,
  province_i18n jsonb not null default '{}'::jsonb,
  description_i18n jsonb not null default '{}'::jsonb,
  category text not null,
  distance_km numeric,
  suggested_hours numeric,
  starting_price_thb integer,
  cover_image text,
  youtube_url text,
  is_published boolean not null default false,
  content_checked_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.booking_requests (
  id uuid primary key default gen_random_uuid(),
  public_reference text unique not null,
  customer_name text not null,
  contact_channel text not null,
  contact_value text not null,
  locale text not null default 'th',
  destination_id uuid references public.destinations(id) on delete set null,
  custom_trip text,
  travel_date date not null,
  pickup_time time not null,
  pickup_location text not null,
  stops text,
  passenger_count smallint not null check (passenger_count between 1 and 4),
  bag_count smallint not null check (bag_count between 0 and 3),
  customer_notes text,
  status text not null default 'new' check (status in ('new','reviewing','quoted','awaiting_customer','awaiting_deposit','accepted','confirmed','in_progress','completed','declined','cancelled_customer','cancelled_driver','reschedule_requested')),
  base_quote_thb integer,
  toll_estimate_thb integer,
  deposit_due_thb integer,
  deposit_status text not null default 'unpaid' check (deposit_status in ('unpaid','pending_verification','paid','refunded','forfeited')),
  payment_method text,
  quote_expires_at timestamptz,
  accepted_at timestamptz,
  deposit_paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.booking_expenses (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.booking_requests(id) on delete cascade,
  label text not null,
  amount_thb integer not null check (amount_thb >= 0),
  is_toll boolean not null default false,
  customer_approved_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.cost_logs (
  id uuid primary key default gen_random_uuid(),
  trip_date date not null,
  route text not null,
  round_trip_km numeric,
  service_hours numeric,
  fuel_thb numeric not null default 0,
  electricity_thb numeric not null default 0,
  maintenance_reserve_thb numeric not null default 0,
  other_driver_cost_thb numeric not null default 0,
  toll_thb numeric not null default 0,
  base_fare_thb numeric not null default 0,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.trip_packages (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title_i18n jsonb not null default '{}'::jsonb,
  description_i18n jsonb not null default '{}'::jsonb,
  destination_ids uuid[] not null default '{}',
  suggested_hours numeric,
  starting_price_thb integer,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.service_settings (
  setting_key text primary key,
  public_value jsonb not null default '{}'::jsonb,
  is_public boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.notification_events (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references public.booking_requests(id) on delete set null,
  recipient_type text not null check (recipient_type in ('owner','customer')),
  channel text not null,
  event_type text not null,
  status text not null default 'queued' check (status in ('queued','sent','failed')),
  provider_reference text,
  error_message text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

alter table public.destinations enable row level security;
alter table public.booking_requests enable row level security;
alter table public.booking_expenses enable row level security;
alter table public.cost_logs enable row level security;
alter table public.trip_packages enable row level security;
alter table public.service_settings enable row level security;
alter table public.notification_events enable row level security;

create policy "Published destinations are public" on public.destinations
  for select to anon, authenticated using (is_published = true);
create policy "Owner manages destinations" on public.destinations
  for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "Owner manages booking requests" on public.booking_requests
  for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "Owner manages booking expenses" on public.booking_expenses
  for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "Owner manages cost logs" on public.cost_logs
  for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "Published trips are public" on public.trip_packages
  for select to anon, authenticated using (is_published = true);
create policy "Owner manages trips" on public.trip_packages
  for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "Public settings readable when public" on public.service_settings
  for select to anon, authenticated using (is_public = true);
create policy "Owner manages service settings" on public.service_settings
  for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "Owner reads notification events" on public.notification_events
  for select to authenticated using (public.is_owner());
create policy "Owner updates notification events" on public.notification_events
  for update to authenticated using (public.is_owner()) with check (public.is_owner());

-- Do not allow anonymous direct reads or writes of bookings, payments or cost records.
-- Public booking requests must go through the create-booking-request Edge Function.
-- Public destination media. Read is public; writes remain owner-only.
insert into storage.buckets (id, name, public)
values ('place-media', 'place-media', true)
on conflict (id) do nothing;

create policy "Public can view published place media" on storage.objects
  for select to anon, authenticated using (bucket_id = 'place-media');
create policy "Owner uploads place media" on storage.objects
  for insert to authenticated with check (bucket_id = 'place-media' and public.is_owner());
create policy "Owner updates place media" on storage.objects
  for update to authenticated using (bucket_id = 'place-media' and public.is_owner())
  with check (bucket_id = 'place-media' and public.is_owner());
create policy "Owner deletes place media" on storage.objects
  for delete to authenticated using (bucket_id = 'place-media' and public.is_owner());

grant select on public.destinations, public.trip_packages, public.service_settings to anon, authenticated;
grant insert, update, delete on public.destinations, public.trip_packages, public.service_settings to authenticated;
grant select, insert, update, delete on public.booking_requests, public.booking_expenses, public.cost_logs, public.notification_events to authenticated;
