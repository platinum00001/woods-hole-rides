alter table woodshole_valet.bookings add column if not exists customer_email text check (char_length(customer_email) <= 200);
create or replace function woodshole_valet.bookings_guard() returns trigger
language plpgsql set search_path = '' as $$
declare adm boolean := woodshole_valet.is_admin() or current_user in ('postgres','service_role');
begin
  if tg_op = 'INSERT' then
    if not adm then
      new.status := 'requested'; new.admin_notes := null; new.is_demo := false; new.user_id := auth.uid();
      new.customer_email := auth.jwt() ->> 'email';
    end if;
    new.created_at := coalesce(new.created_at, now());
  else
    new.id := old.id; new.user_id := old.user_id; new.created_at := old.created_at; new.customer_email := old.customer_email;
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
  new.advance_discount := new.pickup_at >= new.created_at + interval '24 hours';
  return new;
end $$;
