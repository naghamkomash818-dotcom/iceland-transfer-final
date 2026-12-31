create extension if not exists pgcrypto;

create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  vehicle_type text unique not null,
  display_name text not null,
  max_passengers integer,
  max_large_suitcases integer,
  max_cabin_bags integer,
  image_path text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.route_prices (
  id bigint generated always as identity primary key,
  origin_name text not null,
  destination_name text not null,
  distance_km numeric(9,2),
  duration_minutes integer,
  vehicle_type text not null check (vehicle_type in ('standard','comfort','suv','van')),
  price_eur numeric(10,2),
  is_available boolean not null default true,
  source_sheet text not null,
  updated_at timestamptz not null default now(),
  unique (origin_name, destination_name, vehicle_type)
);

create index if not exists route_prices_lookup_idx
  on public.route_prices (lower(origin_name), lower(destination_name));

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_reference text unique not null,
  status text not null default 'received',
  pickup_date date not null,
  pickup_time time not null,
  pickup_place_id text not null,
  pickup_address text not null,
  dropoff_place_id text not null,
  dropoff_address text not null,
  transfer_type text not null check (transfer_type in ('one_way','return')),
  return_date date,
  return_time time,
  passengers integer not null check (passengers between 1 and 8),
  vehicle_type text not null check (vehicle_type in ('standard','comfort','suv','van')),
  child_seats jsonb not null default '[]'::jsonb,
  large_suitcases integer not null default 0 check (large_suitcases >= 0),
  cabin_bags integer not null default 0 check (cabin_bags >= 0),
  flight_number text,
  customer jsonb not null,
  notes text,
  route_distance_meters integer,
  route_duration_seconds integer,
  total_price_eur numeric(10,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (transfer_type = 'one_way' and return_date is null and return_time is null)
    or
    (transfer_type = 'return' and return_date is not null and return_time is not null)
  )
);

create index if not exists bookings_pickup_datetime_idx
  on public.bookings (pickup_date, pickup_time);

create index if not exists bookings_status_idx
  on public.bookings (status);

-- No public table access. The backend uses the Supabase service-role key.
alter table public.vehicles enable row level security;
alter table public.route_prices enable row level security;
alter table public.bookings enable row level security;
