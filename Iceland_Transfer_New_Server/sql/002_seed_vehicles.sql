insert into public.vehicles
  (vehicle_type, display_name, max_passengers, max_large_suitcases, max_cabin_bags, image_path, is_active)
values
  ('standard', 'Private Standard', 2, 2, null, 'images/private-standard.jpg', true),
  ('comfort', 'Private Comfort', 4, 2, 2, 'images/private-comfort.jpg', true),
  ('suv', 'Private SUV', 4, 4, 2, 'images/private-sub.jpg', true),
  ('van', 'Private Van', 8, 8, 4, 'images/private-van.jpg', true)
on conflict (vehicle_type) do update set
  display_name = excluded.display_name,
  max_passengers = excluded.max_passengers,
  max_large_suitcases = excluded.max_large_suitcases,
  max_cabin_bags = excluded.max_cabin_bags,
  image_path = excluded.image_path,
  is_active = excluded.is_active;
