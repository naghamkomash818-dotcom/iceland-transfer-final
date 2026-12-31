alter table public.tour_bookings
  add column if not exists children_count integer not null default 0 check (children_count between 0 and 8),
  add column if not exists child_ages integer[] not null default '{}',
  add column if not exists country_of_residence text;

create or replace function public.create_tour_booking_limited(booking_data jsonb, max_per_day integer default 5)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  booking_date date;
  existing_count integer;
  inserted public.tour_bookings;
begin
  booking_date := (booking_data->>'start_date')::date;
  perform pg_advisory_xact_lock(hashtext('tour-bookings-' || booking_date::text));
  select count(*) into existing_count
  from public.tour_bookings
  where start_date = booking_date;
  if existing_count >= max_per_day then
    return jsonb_build_object('error', 'daily_limit');
  end if;
  insert into public.tour_bookings
  select (jsonb_populate_record(null::public.tour_bookings, booking_data)).*
  returning * into inserted;
  return to_jsonb(inserted);
end;
$$;

revoke all on function public.create_tour_booking_limited(jsonb, integer) from public, anon, authenticated;
grant execute on function public.create_tour_booking_limited(jsonb, integer) to service_role;
