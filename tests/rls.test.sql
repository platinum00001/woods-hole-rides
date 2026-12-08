-- RLS test for woodshole_valet. Runs as anon, member A, member B and an admin, then ROLLS BACK everything
-- by raising at the end. Success = error text "RLS_OK ..." ; any failed check raises "RLS_FAIL ...".
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); adm uuid := gen_random_uuid(); bk uuid; n int; ok_count int := 0;
begin
  insert into auth.users (id, aud, role, email, instance_id) values
    (a,'authenticated','authenticated','rls-a@test.invalid','00000000-0000-0000-0000-000000000000'),
    (b,'authenticated','authenticated','rls-b@test.invalid','00000000-0000-0000-0000-000000000000'),
    (adm,'authenticated','authenticated','rls-admin@test.invalid','00000000-0000-0000-0000-000000000000');
  insert into woodshole_valet.admins(user_id) values (adm);

  -- member A creates a booking (status forced to requested, discount computed)
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated','email','rls-a@test.invalid')::text, true);
  set local role authenticated;
  insert into woodshole_valet.bookings (user_id, service_type, status, pickup_at, phone, pickup_location, vehicle_make, vehicle_model, return_at)
    values (a,'ferry_valet','completed', now() + interval '3 days','5085550000','Woods Hole Ferry Terminal','Ford','Focus', now() + interval '4 days') returning id into bk;
  select count(*) into n from woodshole_valet.bookings where id = bk and status = 'requested' and advance_discount and customer_email = 'rls-a@test.invalid';
  if n <> 1 then raise exception 'RLS_FAIL insert guard'; end if; ok_count := ok_count + 1;
  begin update woodshole_valet.bookings set status = 'completed' where id = bk; raise exception 'RLS_FAIL member set status';
  exception when insufficient_privilege then ok_count := ok_count + 1; end;
  update woodshole_valet.bookings set status = 'cancelled' where id = bk; ok_count := ok_count + 1;
  update woodshole_valet.bookings set status = 'requested' where id = bk and false; -- no-op

  -- member B cannot see / change A's booking, cannot insert for A
  perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text, true);
  select count(*) into n from woodshole_valet.bookings where id = bk; if n <> 0 then raise exception 'RLS_FAIL B sees A'; end if; ok_count := ok_count + 1;
  update woodshole_valet.bookings set phone = '0000000' where id = bk; get diagnostics n = row_count; if n <> 0 then raise exception 'RLS_FAIL B updates A'; end if; ok_count := ok_count + 1;
  -- B tries to insert a row owned by A: the guard trigger re-stamps it with B's own id
  insert into woodshole_valet.bookings (user_id, service_type, pickup_at, phone) values (a,'local', now() + interval '1 day','5085550000');
  select count(*) into n from woodshole_valet.bookings where user_id = a; if n <> 0 then raise exception 'RLS_FAIL B inserts for A'; end if;
  select count(*) into n from woodshole_valet.bookings where user_id = b; if n <> 1 then raise exception 'RLS_FAIL B own insert'; end if; ok_count := ok_count + 1;
  select count(*) into n from woodshole_valet.contact_messages; if n <> 0 then raise exception 'RLS_FAIL member reads messages'; end if; ok_count := ok_count + 1;

  -- anon: insert contact only, read nothing
  reset role; set local role anon;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  insert into woodshole_valet.contact_messages (name, email, message) values ('rls', 'x@test.invalid', 'hi'); ok_count := ok_count + 1;
  begin perform 1 from woodshole_valet.bookings limit 1; raise exception 'RLS_FAIL anon reads bookings';
  exception when insufficient_privilege then ok_count := ok_count + 1; end;
  begin perform 1 from woodshole_valet.contact_messages limit 1; raise exception 'RLS_FAIL anon reads messages';
  exception when insufficient_privilege then ok_count := ok_count + 1; end;

  -- admin sees all and can set any status
  reset role; set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub',adm,'role','authenticated')::text, true);
  select count(*) into n from woodshole_valet.bookings where id = bk; if n <> 1 then raise exception 'RLS_FAIL admin cannot see'; end if; ok_count := ok_count + 1;
  update woodshole_valet.bookings set status = 'parked' where id = bk; get diagnostics n = row_count; if n <> 1 then raise exception 'RLS_FAIL admin update'; end if; ok_count := ok_count + 1;
  select count(*) into n from woodshole_valet.contact_messages where name = 'rls'; if n <> 1 then raise exception 'RLS_FAIL admin read messages'; end if; ok_count := ok_count + 1;
  reset role;
  raise exception 'RLS_OK % checks passed (rolled back)', ok_count;
end $$;
