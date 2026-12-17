-- Map pin picker (2026-12-17): a stop can be a preset place id or a pinned point on the map.
-- from_place / to_place keep the preset id, or the pinned address label when *_lat/*_lng are set.
alter table public.bookings
  add column if not exists from_lat    double precision check (from_lat between 5.6 and 20.5),
  add column if not exists from_lng    double precision check (from_lng between 97.3 and 105.7),
  add column if not exists to_lat      double precision check (to_lat between 5.6 and 20.5),
  add column if not exists to_lng      double precision check (to_lng between 97.3 and 105.7),
  add column if not exists from_point  text check (from_point ~ '^[a-z0-9]{1,12}$'),  -- e.g. 'l1g4' = BKK Level 1 Gate 4 (js/places.js)
  add column if not exists to_point    text check (to_point ~ '^[a-z0-9]{1,12}$'),
  add column if not exists from_detail text check (char_length(from_detail) <= 120),  -- customer note: lobby, tower, exit
  add column if not exists to_detail   text check (char_length(to_detail) <= 120);
