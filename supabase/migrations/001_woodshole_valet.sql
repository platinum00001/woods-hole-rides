-- Woods Hole Valet & Transport Co. — own schema in the shared james-sites project.
-- Touches ONLY the woodshole_valet schema. No auth.users triggers, no other schemas.
create schema if not exists woodshole_valet;
revoke all on schema woodshole_valet from public;
grant usage on schema woodshole_valet to anon, authenticated, service_role;

create or replace function woodshole_valet.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

create table woodshole_valet.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  added_at timestamptz not null default now()
);

create or replace function woodshole_valet.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from woodshole_valet.admins a where a.user_id = auth.uid());
$$;
revoke all on function woodshole_valet.is_admin() from public;
grant execute on function woodshole_valet.is_admin() to anon, authenticated, service_role;

create table woodshole_valet.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  phone text check (char_length(phone) <= 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table woodshole_valet.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  service_type text not null check (service_type in ('ferry_valet','airport','bus','local')),
  status text not null default 'requested'
    check (status in ('requested','confirmed','parked','out_for_delivery','completed','cancelled')),
  pickup_location text check (char_length(pickup_location) <= 200),
  pickup_address text check (char_length(pickup_address) <= 300),
  pickup_at timestamptz not null,
  return_at timestamptz,
  return_location text check (char_length(return_location) <= 300),
  dropoff_address text check (char_length(dropoff_address) <= 300),
  outbound_sailing text check (char_length(outbound_sailing) <= 200),
  return_sailing text check (char_length(return_sailing) <= 200),
  vehicle_make text check (char_length(vehicle_make) <= 60),
  vehicle_model text check (char_length(vehicle_model) <= 60),
  vehicle_color text check (char_length(vehicle_color) <= 40),
  vehicle_plate text check (char_length(vehicle_plate) <= 20),
  keys_notes text check (char_length(keys_notes) <= 1000),
  passengers int check (passengers between 1 and 14),
  luggage int check (luggage between 0 and 20),
  accessibility_needs text check (char_length(accessibility_needs) <= 500),
  flight_number text check (char_length(flight_number) <= 20),
  special_instructions text check (char_length(special_instructions) <= 2000),
  phone text not null check (char_length(phone) between 7 and 40),
  advance_discount boolean not null default false,
  admin_notes text check (char_length(admin_notes) <= 2000),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint return_after_pickup check (return_at is null or return_at > pickup_at)
);
create index bookings_user_idx on woodshole_valet.bookings(user_id, pickup_at desc);
create index bookings_status_idx on woodshole_valet.bookings(status, pickup_at);

-- Guard: customers can edit their own details but not status (except cancel), owner, discount or admin notes.
create or replace function woodshole_valet.bookings_guard() returns trigger
language plpgsql set search_path = '' as $$
declare adm boolean := woodshole_valet.is_admin() or current_user in ('postgres','service_role');
begin
  if tg_op = 'INSERT' then
    if not adm then
      new.status := 'requested'; new.admin_notes := null; new.is_demo := false; new.user_id := auth.uid();
    end if;
    new.created_at := coalesce(new.created_at, now());
  else
    new.id := old.id; new.user_id := old.user_id; new.created_at := old.created_at;
    if not adm then
      new.admin_notes := old.admin_notes; new.is_demo := old.is_demo;
      if new.status is distinct from old.status then
        if new.status <> 'cancelled' or old.status not in ('requested','confirmed') then
          raise exception 'Only the team can change this status.' using errcode = '42501';
        end if;
      elsif old.status not in ('requested','confirmed') then
        raise exception 'This booking is already in progress; please contact us to change it.' using errcode = '42501';
      end if;
    end if;
  end if;
  -- advance discount: pickup at least 24 hours after the booking was made
  new.advance_discount := new.pickup_at >= new.created_at + interval '24 hours';
  return new;
end $$;
create trigger bookings_guard before insert or update on woodshole_valet.bookings
  for each row execute function woodshole_valet.bookings_guard();
create trigger bookings_touch before update on woodshole_valet.bookings
  for each row execute function woodshole_valet.touch_updated_at();
create trigger profiles_touch before update on woodshole_valet.profiles
  for each row execute function woodshole_valet.touch_updated_at();

create table woodshole_valet.contact_messages (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'contact' check (kind in ('contact','partner')),
  name text not null check (char_length(name) between 1 and 120),
  email text check (char_length(email) <= 200),
  phone text check (char_length(phone) <= 40),
  organization text check (char_length(organization) <= 160),
  org_type text check (org_type in ('business','nonprofit','agency','other')),
  topic text check (char_length(topic) <= 120),
  message text not null check (char_length(message) between 1 and 4000),
  handled boolean not null default false,
  created_at timestamptz not null default now(),
  constraint contact_has_reply check (email is not null or phone is not null)
);

alter table woodshole_valet.admins enable row level security;
alter table woodshole_valet.profiles enable row level security;
alter table woodshole_valet.bookings enable row level security;
alter table woodshole_valet.contact_messages enable row level security;

create policy admins_self_or_admin on woodshole_valet.admins for select to authenticated
  using (user_id = auth.uid() or woodshole_valet.is_admin());

create policy profiles_own on woodshole_valet.profiles for all to authenticated
  using (id = auth.uid() or woodshole_valet.is_admin()) with check (id = auth.uid());

create policy bookings_select on woodshole_valet.bookings for select to authenticated
  using (user_id = auth.uid() or woodshole_valet.is_admin());
create policy bookings_insert on woodshole_valet.bookings for insert to authenticated
  with check (user_id = auth.uid());
create policy bookings_update on woodshole_valet.bookings for update to authenticated
  using (user_id = auth.uid() or woodshole_valet.is_admin())
  with check (user_id = auth.uid() or woodshole_valet.is_admin());

create policy contact_insert_public on woodshole_valet.contact_messages for insert to anon, authenticated
  with check (handled = false);
create policy contact_admin_read on woodshole_valet.contact_messages for select to authenticated
  using (woodshole_valet.is_admin());
create policy contact_admin_update on woodshole_valet.contact_messages for update to authenticated
  using (woodshole_valet.is_admin()) with check (woodshole_valet.is_admin());

grant select on woodshole_valet.admins to authenticated;
grant select, insert, update on woodshole_valet.profiles to authenticated;
grant select, insert, update on woodshole_valet.bookings to authenticated;
grant insert on woodshole_valet.contact_messages to anon, authenticated;
grant select, update on woodshole_valet.contact_messages to authenticated;
grant all on all tables in schema woodshole_valet to service_role;
