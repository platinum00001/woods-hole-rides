-- Demo data for Woods Hole Valet & Transport Co. (is_demo = true so it is easy to find and remove).
-- Run as the postgres role (SQL editor / MCP). Requires the demo user to exist (see SETUP.md).
-- Remove later with:  delete from woodshole_valet.bookings where is_demo;
with demo as (select id, email from auth.users where email = 'whv-demo-7k3q@mailinator.com')
insert into woodshole_valet.profiles (id, full_name, phone)
select id, 'Demo Customer', '508-555-0100' from demo on conflict (id) do nothing;

with demo as (select id, email from auth.users where email = 'whv-demo-7k3q@mailinator.com')
insert into woodshole_valet.bookings
  (user_id, customer_email, is_demo, service_type, status, pickup_location, pickup_address, pickup_at, return_at, return_location, dropoff_address,
   outbound_sailing, return_sailing, vehicle_make, vehicle_model, vehicle_color, vehicle_plate, keys_notes,
   passengers, luggage, accessibility_needs, flight_number, special_instructions, phone)
select demo.id, demo.email, true, v.* from demo, (values
  ('ferry_valet','confirmed','Woods Hole Ferry Terminal',null, now() + interval '4 days', now() + interval '7 days','Ferry terminal curbside',null,
   '8:15 AM to Vineyard Haven','5:00 PM from Vineyard Haven (lands ~5:45)','Toyota','RAV4','Blue','DEMO-01','Keeping both keys; car has keyless start.',
   null::int,null::int,null,null,'Roof rack for bikes','508-555-0100'),
  ('airport','requested',null,'Demo address, Falmouth, MA', now() + interval '10 days', null, null,'Boston Logan International Airport (BOS)',
   null,null,null,null,null,null,null, 2, 3,'Folding wheelchair — needs trunk space','DEMO 101','Early flight, please be on time','508-555-0100'),
  ('local','requested',null,'Demo address, Woods Hole, MA', now() + interval '2 days', now() + interval '2 days 3 hours','Falmouth Hospital main entrance','Falmouth Hospital',
   null,null,null,null,null,null,null, 1, 0,'Uses a walker; needs a little extra time',null,null,'508-555-0100'),
  ('bus','completed',null,'Demo address, Falmouth, MA', now() - interval '3 days', null, null,'Falmouth bus station',
   null,null,null,null,null,null,null, 1, 1,null,null,null,'508-555-0100')
) as v(service_type,status,pickup_location,pickup_address,pickup_at,return_at,return_location,dropoff_address,outbound_sailing,return_sailing,
       vehicle_make,vehicle_model,vehicle_color,vehicle_plate,keys_notes,passengers,luggage,accessibility_needs,flight_number,special_instructions,phone)
where not exists (select 1 from woodshole_valet.bookings b where b.user_id = demo.id and b.is_demo);
