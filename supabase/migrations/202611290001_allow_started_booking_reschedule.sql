begin;

-- Let admins reschedule a confirmed booking after play has begun. The new
-- selection must still be in the future and pass the existing availability,
-- court closure, and payment balance checks.
do $$
declare
  v_definition text;
  v_updated text;
begin
  v_definition := pg_get_functiondef('public.admin_adjust_booking_time(uuid,jsonb,date)'::regprocedure);
  v_updated := replace(
    v_definition,
    $old_guard$  if v_target_date=b.booking_date then
    select exists (
      select 1 from public.booking_hour_slots s
      where s.booking_id=b.id
        and (b.booking_date::timestamp + make_interval(hours=>s.hour)) at time zone 'Asia/Manila' <= now()
    ) into v_play_started;

    if v_play_started and not exists (
      select 1 from public.booking_hour_slots s
      where s.booking_id=b.id
        and (b.booking_date::timestamp + make_interval(hours=>s.hour)) at time zone 'Asia/Manila' <= now()
        and (b.booking_date::timestamp + make_interval(hours=>s.hour+1)) at time zone 'Asia/Manila' > now()
    ) then
      raise exception 'A booking can only be extended while play is in progress';
    end if;
  else
    v_play_started := false;
  end if;$old_guard$,
    ''
  );

  v_updated := replace(
    v_updated,
    'if v_target_date<>b.booking_date and exists (',
    'if exists ('
  );

  if v_updated = v_definition
     or position('if v_target_date=b.booking_date then' in v_updated) > 0
     or position('A booking can only be extended while play is in progress' in v_updated) > 0
     or position('Choose future booking hours' in v_updated) = 0 then
    raise exception 'Could not safely allow rescheduling after play starts';
  end if;

  execute v_updated;
end;
$$;

commit;
