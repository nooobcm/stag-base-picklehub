begin;

-- Replace the date-aware editor with a complete definition. A booking can
-- contain hours on either court, including the same hour on both courts.
create or replace function public.admin_adjust_booking_time(
  p_booking_id uuid,
  p_court_selections jsonb,
  p_booking_date date
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings;
  v_selection record;
  v_target_date date;
  v_finished boolean;
  v_primary_court integer;
  v_primary_hours smallint[];
  v_selections jsonb := '[]'::jsonb;
  v_price jsonb;
  v_total integer;
  v_discount integer;
  v_rental_hours integer;
  v_paddle_fee integer;
  v_received numeric(12,2);
begin
  if not public.is_admin() then
    raise exception 'Administrator access required';
  end if;
  if p_court_selections is null or jsonb_typeof(p_court_selections) <> 'array'
     or jsonb_array_length(p_court_selections) not between 1 and 2 then
    raise exception 'Select hours for at least one court';
  end if;
  if (select count(distinct (item->>'court_id')::integer)
      from jsonb_array_elements(p_court_selections) as payload(item))
      <> jsonb_array_length(p_court_selections) then
    raise exception 'Each court can only be listed once';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_court_selections) as payload(item)
    where jsonb_typeof(item->'hours') is distinct from 'array'
  ) then
    raise exception 'Choose valid hours for every court';
  end if;

  perform public.expire_booking_holds();
  perform pg_advisory_xact_lock(6001, 1);
  perform pg_advisory_xact_lock(6001, 2);
  select * into b from public.bookings where id=p_booking_id for update;
  if b.id is null then raise exception 'Booking not found'; end if;
  if b.status not in ('confirmed','completed') then
    raise exception 'Only confirmed or completed bookings can be edited';
  end if;

  v_target_date := coalesce(p_booking_date,b.booking_date);
  select coalesce(max((b.booking_date::timestamp + make_interval(hours=>s.hour+1))
    at time zone 'Asia/Manila') <= now(), false)
    into v_finished from public.booking_hour_slots s where s.booking_id=b.id;
  v_finished := v_finished or b.status='completed';
  if not v_finished and v_target_date < (now() at time zone 'Asia/Manila')::date then
    raise exception 'Choose today or a future booking date';
  end if;

  for v_selection in
    select (item->>'court_id')::integer as court_id,
      array(select distinct value::smallint
        from jsonb_array_elements_text(item->'hours') as h(value) order by 1) as hours
    from jsonb_array_elements(p_court_selections) as payload(item)
    order by (item->>'court_id')::integer
  loop
    if v_selection.court_id not in (1,2)
       or coalesce(cardinality(v_selection.hours),0) not between 1 and 18
       or array_position(v_selection.hours,null) is not null
       or v_selection.hours[1] < 6
       or v_selection.hours[cardinality(v_selection.hours)] > 23 then
      raise exception 'Choose valid court hours between 6 AM and midnight';
    end if;
    if not v_finished and exists (
      select 1 from unnest(v_selection.hours) as h(hour)
      where (v_target_date::timestamp + make_interval(hours=>h.hour))
        at time zone 'Asia/Manila' <= now()
        and not exists (
          select 1 from public.booking_hour_slots s
          where s.booking_id=b.id and s.booking_date=v_target_date
            and s.court_id=v_selection.court_id and s.hour=h.hour
        )
    ) then
      raise exception 'New booking hours must be in the future';
    end if;
    if exists (
      select 1 from unnest(v_selection.hours) as h(hour)
      join public.booking_hour_slots s on s.court_id=v_selection.court_id
        and s.booking_date=v_target_date and s.hour=h.hour and s.booking_id<>b.id
    ) then
      raise exception 'One or more requested hours are already booked';
    end if;
    if exists (
      select 1 from unnest(v_selection.hours) as h(hour)
      join public.court_closures c on c.court_id=v_selection.court_id
      where tstzrange(c.starts_at,c.ends_at,'[)') && tstzrange(
        (v_target_date::timestamp + make_interval(hours=>h.hour)) at time zone 'Asia/Manila',
        (v_target_date::timestamp + make_interval(hours=>h.hour+1)) at time zone 'Asia/Manila','[)')
    ) then
      raise exception 'The requested time overlaps a court closure';
    end if;
    v_selections := v_selections || jsonb_build_array(jsonb_build_object(
      'court_id',v_selection.court_id,'hours',to_jsonb(v_selection.hours)));
    if v_primary_court is null then
      v_primary_court := v_selection.court_id;
      v_primary_hours := v_selection.hours;
    end if;
  end loop;

  v_price := public.price_court_selections(v_target_date,v_selections);
  v_selections := v_price->'selections';
  select count(distinct h.value::smallint)::integer into v_rental_hours
  from jsonb_array_elements(v_selections) as p(item)
  cross join lateral jsonb_array_elements_text(item->'hours') as h(value);
  v_paddle_fee := coalesce(b.paddle_count,0) * (50 + greatest(v_rental_hours-1,0)*25);
  v_discount := public.booking_voucher_discount((v_price->>'total')::integer,b.voucher_type,b.voucher_value);
  v_total := (v_price->>'total')::integer + v_paddle_fee - v_discount;
  select coalesce(sum(amount),0) into v_received
  from public.booking_payment_transactions where booking_id=b.id;
  if v_total < v_received then
    raise exception 'The new booking total cannot be less than payments already received';
  end if;

  delete from public.booking_hour_slots where booking_id=b.id;
  insert into public.booking_hour_slots(booking_id,court_id,booking_date,hour)
  select b.id,(item->>'court_id')::integer,v_target_date,h.value::smallint
  from jsonb_array_elements(v_selections) as p(item)
  cross join lateral jsonb_array_elements_text(item->'hours') as h(value);
  update public.bookings
  set booking_date=v_target_date,court_id=v_primary_court,start_hour=v_primary_hours[1],
      duration_hours=cardinality(v_primary_hours),selected_hours=v_primary_hours,
      court_selections=v_selections,paddle_fee=v_paddle_fee,voucher_discount=v_discount,total_price=v_total,
      payment_status=case when v_received=0 then 'unpaid'
        when v_received>=v_total then 'fully_paid' else 'partially_paid' end,
      updated_at=now()
  where id=b.id;
  insert into public.audit_logs(actor_id,action,entity_type,entity_id,details)
  values(auth.uid(),'booking_time_adjusted','booking',b.id,jsonb_build_object(
    'old_booking_date',b.booking_date,'new_booking_date',v_target_date,
    'old_court_selections',b.court_selections,'new_court_selections',v_selections,
    'old_total',b.total_price,'new_total',v_total));
  return jsonb_build_object('total_price',v_total,'court_selections',v_selections);
end;
$$;

revoke all on function public.admin_adjust_booking_time(uuid,jsonb,date) from public,anon;
grant execute on function public.admin_adjust_booking_time(uuid,jsonb,date) to authenticated;

commit;
