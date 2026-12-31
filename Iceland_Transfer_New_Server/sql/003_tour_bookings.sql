create table if not exists public.tour_bookings (
 id uuid primary key default gen_random_uuid(),
 booking_reference text unique not null,
 booking_type text not null check (booking_type in ('day','multi','transfer','custom')),
 tour_id text not null,
 tour_name text not null,
 start_date date not null,
 start_time text,
 passengers integer not null check (passengers between 1 and 50),
 vehicle_type text not null,
 pickup_address text not null,
 transfer_direction text,
 trip_type text,
 flight_number text,
 luggage integer,
 customer jsonb not null,
 notes text,
 total_price_eur numeric(10,2) not null default 0,
 status text not null default 'request_received',
 created_at timestamptz not null default now()
);
create index if not exists tour_bookings_start_date_idx on public.tour_bookings(start_date);
create index if not exists tour_bookings_status_idx on public.tour_bookings(status);
alter table public.tour_bookings enable row level security;
