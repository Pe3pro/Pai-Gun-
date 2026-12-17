-- Pai-Gun bookings (per-km transfer flow, agreed 2026-12-17)
-- Pending -> Confirmed (admin) | Cancelled (customer link while pending / admin). No auto-cancel.
create extension if not exists pgcrypto;

create or replace function public.is_owner() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'owner';
$$;

create table if not exists public.bookings (
  id               text primary key check (id ~ '^PG-[0-9]{4,6}$'),
  token            text not null default encode(gen_random_bytes(12), 'hex'), -- customer manage/cancel link
  from_place       text not null,
  to_place         text not null,
  km               integer not null check (km > 0),
  vehicle          text not null check (vehicle in ('sedan','van')),
  price_thb        integer not null check (price_thb >= 0),
  travel_date      date not null, -- at least 1 day ahead (Bangkok date), enforced in booking-api
  pickup_time      time not null,
  pax              smallint not null check (pax between 1 and 9),
  customer_name    text not null,
  customer_email   text not null,
  customer_phone   text not null,
  note             text,
  lang             text not null default 'en' check (lang in ('en','th','zh','es')),
  status           text not null default 'pending' check (status in ('pending','confirmed','cancelled')),
  contacted        boolean not null default false,
  contact_channel  text,
  confirmed_at     timestamptz,
  cancelled_at     timestamptz,
  cancelled_by     text check (cancelled_by in ('customer','admin')),
  reconfirm_sent_at timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists bookings_status_idx on public.bookings (status);
create index if not exists bookings_date_idx on public.bookings (travel_date);

create table if not exists public.email_log (
  id          bigint generated always as identity primary key,
  booking_id  text references public.bookings(id) on delete cascade,
  type        text not null check (type in ('request','confirmed','cancelled')),
  to_email    text not null,
  status      text not null default 'queued' check (status in ('queued','sent','failed','skipped')),
  provider_id text,
  error       text,
  created_at  timestamptz not null default now()
);

-- RLS: no anonymous access at all. Guests go through the booking-api Edge Function (service role).
alter table public.bookings  enable row level security;
alter table public.email_log enable row level security;
create policy "owner all bookings"  on public.bookings  for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "owner reads email log" on public.email_log for select to authenticated using (public.is_owner());

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists bookings_touch on public.bookings;
create trigger bookings_touch before update on public.bookings for each row execute function public.touch_updated_at();
