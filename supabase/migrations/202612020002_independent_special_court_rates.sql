begin;

create table public.special_court_rates (
  id uuid primary key default gen_random_uuid(),
  court_id integer not null references public.courts(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  start_hour smallint not null,
  end_hour smallint not null,
  hourly_rate integer not null check (hourly_rate between 1 and 100000),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  date_span daterange generated always as (daterange(start_date, end_date + 1, '[)')) stored,
  time_span int4range generated always as (int4range(start_hour, end_hour, '[)')) stored,
  constraint special_court_rates_supported_court check (court_id in (1, 2)),
  constraint special_court_rates_date_check check (end_date >= start_date),
  constraint special_court_rates_time_check check (start_hour between 6 and 22 and end_hour between 7 and 23 and end_hour > start_hour),
  constraint special_court_rates_no_overlap exclude using gist (
    court_id with =,
    date_span with &&,
    time_span with &&
  ) where (enabled)
);

create index special_court_rates_active_lookup
  on public.special_court_rates (court_id, start_date, end_date)
  where enabled;

alter table public.special_court_rates enable row level security;

grant select on public.special_court_rates to anon, authenticated;
grant insert, update, delete on public.special_court_rates to authenticated;

create policy "Anyone can read enabled special court rates"
  on public.special_court_rates for select to anon, authenticated
  using (enabled or public.is_admin());
create policy "Admins can insert special court rates"
  on public.special_court_rates for insert to authenticated
  with check (public.is_admin());
create policy "Admins can update special court rates"
  on public.special_court_rates for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "Admins can delete special court rates"
  on public.special_court_rates for delete to authenticated
  using (public.is_admin());

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'special_court_rates'
  ) then
    alter publication supabase_realtime add table public.special_court_rates;
  end if;
end;
$$;

create or replace function public.get_court_hour_rate(
  p_court_id integer,
  p_booking_date date,
  p_hour integer
)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select r.hourly_rate
      from public.special_court_rates r
      where r.court_id = p_court_id
        and r.enabled
        and p_booking_date between r.start_date and r.end_date
        and p_hour >= r.start_hour
        and p_hour < r.end_hour
      limit 1
    ),
    (select c.hourly_rate from public.courts c where c.id = p_court_id and c.active)
  );
$$;

revoke all on function public.get_court_hour_rate(integer,date,integer) from public, anon, authenticated;

create or replace function public.price_court_selections(
  p_booking_date date,
  p_court_selections jsonb
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_item jsonb;
  v_court_id integer;
  v_hours integer[];
  v_hour integer;
  v_rate integer;
  v_base_rate integer;
  v_subtotal integer;
  v_total integer := 0;
  v_rates jsonb;
  v_priced jsonb := '[]'::jsonb;
begin
  for v_item in select value from jsonb_array_elements(coalesce(p_court_selections, '[]'::jsonb))
  loop
    v_court_id := (v_item->>'court_id')::integer;
    select array_agg(distinct value::integer order by value::integer)
      into v_hours
    from jsonb_array_elements_text(v_item->'hours');

    if v_court_id not in (1, 2) or coalesce(cardinality(v_hours), 0) = 0 then
      raise exception 'Choose valid booking hours for each court';
    end if;

    v_rates := '[]'::jsonb;
    v_subtotal := 0;
    foreach v_hour in array v_hours
    loop
      v_rate := public.get_court_hour_rate(v_court_id, p_booking_date, v_hour);
      if v_rate is null then raise exception 'This court is unavailable'; end if;
      v_subtotal := v_subtotal + v_rate;
      v_rates := v_rates || jsonb_build_array(jsonb_build_object('hour', v_hour, 'rate', v_rate));
    end loop;

    select c.hourly_rate into v_base_rate from public.courts c where c.id = v_court_id;
    v_total := v_total + v_subtotal;
    v_priced := v_priced || jsonb_build_array(
      v_item || jsonb_build_object(
        'hourly_rate', v_base_rate,
        'hourly_rates', v_rates,
        'subtotal', v_subtotal
      )
    );
  end loop;

  return jsonb_build_object('total', v_total, 'selections', v_priced);
end;
$$;

revoke all on function public.price_court_selections(date,jsonb) from public, anon, authenticated;

create or replace function public.set_booking_court_price()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hourly_rate integer;
  v_price jsonb;
begin
  select c.hourly_rate into v_hourly_rate
  from public.courts c
  where c.id = new.court_id and c.active;

  if v_hourly_rate is null then raise exception 'This court is unavailable'; end if;

  if jsonb_typeof(new.court_selections) = 'array'
     and jsonb_array_length(new.court_selections) > 0 then
    v_price := public.price_court_selections(new.booking_date, new.court_selections);
    new.court_selections := v_price->'selections';
    new.total_price := (v_price->>'total')::integer + coalesce(new.paddle_fee, 0);
  else
    new.total_price := v_hourly_rate * new.duration_hours + coalesce(new.paddle_fee, 0);
  end if;

  return new;
end;
$$;

-- New reservations and admin time/date edits snapshot each hour's effective
-- price. Other booking updates leave that historical snapshot untouched.
drop trigger if exists set_booking_court_price on public.bookings;
create trigger set_booking_court_price
before insert or update of court_id, duration_hours
on public.bookings
for each row execute function public.set_booking_court_price();

-- Reprice admin edits with the same trusted rate resolver before the existing
-- payment and paddle checks calculate the final booking total.
do $$
declare
  v_signature regprocedure;
  v_definition text;
  v_updated text;
  v_booking_date_expr text;
begin
  foreach v_signature in array array[
    'public.admin_adjust_booking_time(uuid,jsonb)'::regprocedure,
    'public.admin_adjust_booking_time(uuid,jsonb,date)'::regprocedure
  ] loop
    v_definition := pg_get_functiondef(v_signature);
    v_updated := replace(
      v_definition,
      '  v_new_paddle_fee integer := 0;',
      E'  v_new_paddle_fee integer := 0;\n  v_price_result jsonb;'
    );
    v_booking_date_expr := case
      when v_signature = 'public.admin_adjust_booking_time(uuid,jsonb,date)'::regprocedure then 'v_target_date'
      else 'b.booking_date'
    end;
    v_updated := replace(
      v_updated,
      '  select count(distinct hour_text.value::smallint)::integer into v_rental_hours',
      '  v_price_result := public.price_court_selections(' || v_booking_date_expr || ',v_new_selections);' || E'\n' ||
      '  v_total := (v_price_result->>''total'')::integer;' || E'\n' ||
      '  v_new_selections := v_price_result->''selections'';' || E'\n' ||
      '  select count(distinct hour_text.value::smallint)::integer into v_rental_hours'
    );
    v_updated := replace(
      v_updated,
      'when v_received>=v_total then ''fully_paid''',
      'when v_received>=v_total+v_new_paddle_fee then ''fully_paid'''
    );

    if v_updated = v_definition
       or position('v_price_result := public.price_court_selections(' in v_updated) = 0 then
      raise exception 'Could not safely apply scheduled rates to %', v_signature;
    end if;
    execute v_updated;
  end loop;
end;
$$;

-- Guest booking pages must show the immutable price snapshot, not rebuild it
-- from today's normal court rate.
do $$
declare
  v_definition text;
  v_updated text;
begin
  v_definition := pg_get_functiondef('public.get_guest_booking(uuid,text)'::regprocedure);
  v_updated := replace(
    v_definition,
    $old_snapshot$  select coalesce(jsonb_agg(selection order by (selection->>'court_id')::integer),v_booking.court_selections)
  into v_selections
  from (
    select jsonb_build_object(
      'court_id',s.court_id,'hours',to_jsonb(array_agg(s.hour order by s.hour)),
      'hourly_rate',c.hourly_rate,'subtotal',count(*)*c.hourly_rate
    ) as selection
    from public.booking_hour_slots s join public.courts c on c.id=s.court_id
    where s.booking_id=p_booking_id group by s.court_id,c.hourly_rate
  ) court_selection;$old_snapshot$,
    '  v_selections := v_booking.court_selections;'
  );
  if v_updated = v_definition or position('v_selections := v_booking.court_selections;' in v_updated) = 0 then
    raise exception 'Could not safely preserve guest booking price snapshots';
  end if;
  execute v_updated;
end;
$$;

commit;
