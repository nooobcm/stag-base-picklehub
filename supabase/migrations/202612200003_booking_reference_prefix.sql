-- Keep previously issued references intact for receipts and booking history.
alter table public.bookings alter column reference
  set default ('SBPH-' || upper(substr(gen_random_uuid()::text,1,8)));

create function public.enforce_booking_reference_format()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.reference is not distinct from old.reference then return new; end if;
  end if;
  if new.reference is null or new.reference !~ '^SBPH-[0-9A-F]{8}$' then
    raise exception 'Booking reference must use SBPH- followed by 8 uppercase hexadecimal characters';
  end if;
  return new;
end;
$$;

create trigger booking_reference_format
before insert or update of reference on public.bookings
for each row execute function public.enforce_booking_reference_format();
