begin;

-- Allow admins to transfer confirmed bookings between courts and override
-- completed bookings, while keeping availability and payment checks intact.
do $$
declare
  v_definition text;
  v_updated text;
begin
  v_definition := pg_get_functiondef('public.admin_adjust_booking_time(uuid,jsonb,date)'::regprocedure);

  -- Use short, stable fragments so harmless pg_get_functiondef formatting
  -- differences do not prevent the migration from applying.
  v_updated := replace(
    v_definition,
    'if b.status <> ''confirmed'' then',
    'if b.status not in (''confirmed'',''completed'') then'
  );

  v_updated := replace(
    v_updated,
    'if v_target_date < (now() at time zone ''Asia/Manila'')::date then',
    'if v_target_date < (now() at time zone ''Asia/Manila'')::date and b.status <> ''completed'' and exists (select 1 from public.booking_hour_slots s where s.booking_id=b.id and (b.booking_date::timestamp+make_interval(hours=>s.hour+1)) at time zone ''Asia/Manila'' > now()) then'
  );

  -- Disable the old restriction that forced the edited court set to match
  -- the original set; the JSON validation still limits edits to courts 1 and 2.
  v_updated := replace(
    v_updated,
    'raise exception ''Adjust the existing court times without adding or removing a court'';',
    'null;'
  );

  -- Elapsed hours are editable when the booking has ended. During a live game,
  -- the existing elapsed-hour protection remains in effect.
  v_updated := replace(
    v_updated,
    'where (v_target_date::timestamp+make_interval(hours=>slots.hour)) at time zone ''Asia/Manila'' <= now()' || E'
        and not (',
    'where (v_target_date::timestamp+make_interval(hours=>slots.hour)) at time zone ''Asia/Manila'' <= now()' || E'
        and b.status <> ''completed''' || E'
        and exists (select 1 from public.booking_hour_slots active_slot where active_slot.booking_id=b.id and (b.booking_date::timestamp+make_interval(hours=>active_slot.hour+1)) at time zone ''Asia/Manila'' > now())' || E'
        and not ('
  );

  if v_updated = v_definition
     or position('if b.status <> ''confirmed'' then' in v_updated) > 0
     or position('Adjust the existing court times without adding or removing a court' in v_updated) > 0
     or position('if v_target_date < (now() at time zone ''Asia/Manila'')::date then' in v_updated) > 0
     or position('active_slot.hour+1' in v_updated) = 0
     or position('Choose future booking hours' in v_updated) = 0 then
    raise exception 'Could not safely enable admin court transfers and completed booking edits';
  end if;

  execute v_updated;
end;
$$;

commit;
