begin;

-- Keep existing hours on the booking's current date when rescheduling or
-- extending a booking after play has started. Newly added hours must still be
-- in the future, so an 11 PM–midnight extension is accepted only before 11 PM.
do $$
declare
  v_definition text;
  v_updated text;
begin
  v_definition := pg_get_functiondef(
    'public.admin_adjust_booking_time(uuid,jsonb,date)'::regprocedure
  );

  v_updated := replace(
    v_definition,
    $old_guard$    if exists (
      select 1 from unnest(v_selection.hours) as slots(hour)
      where (v_target_date::timestamp+make_interval(hours=>slots.hour)) at time zone 'Asia/Manila' <= now()
    ) then
      raise exception 'Choose future booking hours';
    end if;$old_guard$,
    $new_guard$    if exists (
      select 1 from unnest(v_selection.hours) as slots(hour)
      where (v_target_date::timestamp+make_interval(hours=>slots.hour)) at time zone 'Asia/Manila' <= now()
        and not (
          v_target_date=b.booking_date
          and exists (
            select 1 from public.booking_hour_slots original_slot
            where original_slot.booking_id=b.id
              and original_slot.court_id=v_selection.court_id
              and original_slot.booking_date=b.booking_date
              and original_slot.hour=slots.hour
          )
        )
    ) then
      raise exception 'Choose future booking hours';
    end if;$new_guard$
  );

  if v_updated = v_definition
     or position('original_slot.hour=slots.hour' in v_updated) = 0 then
    raise exception 'Could not safely update the admin booking time future-hour guard';
  end if;

  execute v_updated;
end;
$$;

commit;
