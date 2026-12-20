begin;

create table public.booking_vouchers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9_-]{4,40}$'),
  discount_type text not null check (discount_type in ('fixed','percentage')),
  discount_value integer not null check (discount_value > 0 and
    (discount_type <> 'percentage' or discount_value <= 100)),
  expires_on date,
  usage_limit integer check (usage_limit in (1,3,5,10)),
  redemption_count integer not null default 0 check (redemption_count >= 0),
  enabled boolean not null default true,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.bookings
  add column voucher_id uuid references public.booking_vouchers(id),
  add column voucher_code text,
  add column voucher_type text,
  add column voucher_value integer,
  add column voucher_discount integer not null default 0 check (voucher_discount >= 0);
alter table public.bookings drop constraint if exists bookings_total_price_check;
alter table public.bookings add constraint bookings_total_price_check check (total_price >= 0);

create table public.booking_voucher_reservations (
  booking_id uuid primary key references public.bookings(id) on delete cascade,
  voucher_id uuid not null references public.booking_vouchers(id),
  state text not null check (state in ('reserved','redeemed','released')),
  reserved_at timestamptz not null default now(),
  redeemed_at timestamptz
);
create index booking_voucher_reservations_voucher_idx
  on public.booking_voucher_reservations(voucher_id,state);
alter table public.booking_vouchers enable row level security;
alter table public.booking_voucher_reservations enable row level security;
revoke all on public.booking_vouchers, public.booking_voucher_reservations from public,anon,authenticated;

-- Existing booking prices use whole pesos. Apply the same rounding on every
-- booking and retain the voucher terms captured when it was applied.
create function public.booking_voucher_discount(p_court_fee integer,p_type text,p_value integer)
returns integer language sql immutable set search_path = '' as $$
  select greatest(0,least(coalesce(p_court_fee,0),case
    when p_type='fixed' then coalesce(p_value,0)
    when p_type='percentage' then round(coalesce(p_court_fee,0)*coalesce(p_value,0)/100.0)::integer
    else 0 end));
$$;

create function public.admin_list_booking_vouchers()
returns setof public.booking_vouchers language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  return query select * from public.booking_vouchers where deleted_at is null order by created_at desc;
end;
$$;

create function public.admin_save_booking_voucher(
  p_id uuid,p_code text,p_type text,p_value integer,p_expires_on date,p_limit integer,p_enabled boolean
)
returns void language plpgsql security definer set search_path = '' as $$
declare v_code text := upper(trim(p_code)); v_reserved integer; v_existing public.booking_vouchers;
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  if v_code is null or v_code !~ '^[A-Z0-9_-]{4,40}$'
     or p_type not in ('fixed','percentage') or p_value is null or p_value < 1
     or (p_type='percentage' and p_value>100)
     or (p_limit is not null and p_limit not in (1,3,5,10)) or p_enabled is null then
    raise exception 'Enter a valid code, discount and usage limit';
  end if;
  if p_id is null then
    insert into public.booking_vouchers(code,discount_type,discount_value,expires_on,usage_limit,enabled)
    values(v_code,p_type,p_value,p_expires_on,p_limit,p_enabled);
  else
    select * into v_existing from public.booking_vouchers where id=p_id and deleted_at is null for update;
    if v_existing.id is null then raise exception 'Voucher not found'; end if;
    select count(*) into v_reserved from public.booking_voucher_reservations r
    join public.bookings b on b.id=r.booking_id
    where r.voucher_id=p_id and r.state='reserved'
      and (b.status='pending' or (b.status='held' and b.hold_expires_at>now()));
    if p_limit is not null and p_limit < v_existing.redemption_count+v_reserved then
      raise exception 'Usage limit is below the number of redeemed and reserved uses';
    end if;
    update public.booking_vouchers set code=v_code,discount_type=p_type,discount_value=p_value,
      expires_on=p_expires_on,usage_limit=p_limit,enabled=p_enabled,updated_at=now() where id=p_id;
  end if;
end;
$$;

create function public.admin_delete_booking_voucher(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  update public.booking_vouchers set enabled=false,deleted_at=now(),updated_at=now()
  where id=p_id and deleted_at is null;
  if not found then raise exception 'Voucher not found'; end if;
end;
$$;

-- Apply or remove a voucher on the customer's live draft. The voucher row
-- serializes reservations and confirmations for its usage limit.
create function public.apply_guest_booking_voucher(p_booking_id uuid,p_token text,p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  b public.bookings;
  v public.booking_vouchers;
  v_reserved integer;
  v_court_fee integer;
  v_discount integer := 0;
begin
  if not public.guest_token_matches(p_booking_id,p_token) then raise exception 'Booking draft is invalid'; end if;
  select * into b from public.bookings where id=p_booking_id for update;
  if b.id is null or b.status<>'held' or not b.is_draft_hold or b.hold_expires_at<=now() then
    raise exception 'This booking draft expired. Select the times again.';
  end if;
  v_court_fee := b.total_price-coalesce(b.paddle_fee,0)+b.voucher_discount;
  if nullif(trim(p_code),'') is not null then
    select * into v from public.booking_vouchers where code=upper(trim(p_code)) and deleted_at is null for update;
    if v.id is null or not v.enabled or (v.expires_on is not null and
      v.expires_on < (now() at time zone 'Asia/Manila')::date) then
      raise exception 'Voucher is invalid, disabled or expired';
    end if;
    select count(*) into v_reserved from public.booking_voucher_reservations r
    join public.bookings other on other.id=r.booking_id
    where r.voucher_id=v.id and r.state='reserved' and r.booking_id<>b.id
      and (other.status='pending' or (other.status='held' and other.hold_expires_at>now()));
    if v.usage_limit is not null and v.redemption_count+v_reserved>=v.usage_limit then
      raise exception 'This voucher has reached its usage limit';
    end if;
    v_discount := public.booking_voucher_discount(v_court_fee,v.discount_type,v.discount_value);
    insert into public.booking_voucher_reservations(booking_id,voucher_id,state)
    values(b.id,v.id,'reserved')
    on conflict (booking_id) do update set voucher_id=excluded.voucher_id,state='reserved',
      reserved_at=now(),redeemed_at=null;
  else
    delete from public.booking_voucher_reservations where booking_id=b.id and state='reserved';
  end if;
  update public.bookings set voucher_id=v.id,voucher_code=v.code,voucher_type=v.discount_type,
    voucher_value=v.discount_value,voucher_discount=v_discount,
    total_price=v_court_fee-v_discount+coalesce(paddle_fee,0),updated_at=now() where id=b.id;
  return jsonb_build_object('code',v.code,'discount',v_discount,
    'total_price',v_court_fee-v_discount+coalesce(b.paddle_fee,0));
end;
$$;

create function public.sync_booking_voucher_state()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v public.booking_vouchers; r public.booking_voucher_reservations;
begin
  if new.status is not distinct from old.status or new.voucher_id is null then return new; end if;
  select * into r from public.booking_voucher_reservations where booking_id=new.id;
  if r.state is distinct from 'reserved' then return new; end if;
  if new.status in ('pending','confirmed') then
    select * into v from public.booking_vouchers where id=r.voucher_id for update;
    if v.id is null or not v.enabled or v.deleted_at is not null
       or (v.expires_on is not null and v.expires_on < (now() at time zone 'Asia/Manila')::date) then
      raise exception 'This voucher is no longer available. Remove it or choose another voucher.';
    end if;
    if new.status='confirmed' then
      if v.usage_limit is not null and v.redemption_count>=v.usage_limit then
        raise exception 'This voucher has reached its usage limit';
      end if;
      update public.booking_vouchers set redemption_count=redemption_count+1,updated_at=now() where id=v.id;
      update public.booking_voucher_reservations set state='redeemed',redeemed_at=now() where booking_id=new.id;
      if new.total_price=0 then new.payment_status := 'fully_paid'; end if;
    end if;
  elsif new.status in ('cancelled','rejected') then
    update public.booking_voucher_reservations set state='released' where booking_id=new.id;
  end if;
  return new;
end;
$$;
create trigger booking_voucher_state before update of status on public.bookings
for each row execute function public.sync_booking_voucher_state();

-- Allow an owner to remove an unavailable voucher from a pending booking.
create function public.admin_remove_pending_booking_voucher(p_booking_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare b public.bookings;
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  select * into b from public.bookings where id=p_booking_id for update;
  if b.id is null or b.status<>'pending' or b.voucher_id is null then
    raise exception 'Only pending bookings with a voucher can be changed';
  end if;
  update public.booking_voucher_reservations set state='released' where booking_id=b.id and state='reserved';
  update public.bookings set total_price=total_price+voucher_discount,voucher_discount=0,
    voucher_id=null,voucher_code=null,voucher_type=null,voucher_value=null,updated_at=now() where id=b.id;
end;
$$;

-- Repricing a court selection must retain the booking's voucher terms.
create or replace function public.set_booking_court_price()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_hourly_rate integer; v_price jsonb; v_court_fee integer;
begin
  select c.hourly_rate into v_hourly_rate from public.courts c where c.id=new.court_id and c.active;
  if v_hourly_rate is null then raise exception 'This court is unavailable'; end if;
  if jsonb_typeof(new.court_selections)='array' and jsonb_array_length(new.court_selections)>0 then
    v_price := public.price_court_selections(new.booking_date,new.court_selections);
    new.court_selections := v_price->'selections';
    v_court_fee := (v_price->>'total')::integer;
  else
    v_court_fee := v_hourly_rate*new.duration_hours;
  end if;
  new.voucher_discount := public.booking_voucher_discount(v_court_fee,new.voucher_type,new.voucher_value);
  new.total_price := v_court_fee+coalesce(new.paddle_fee,0)-new.voucher_discount;
  return new;
end;
$$;

revoke all on function public.booking_voucher_discount(integer,text,integer) from public,anon,authenticated;
revoke all on function public.admin_list_booking_vouchers() from public,anon;
revoke all on function public.admin_save_booking_voucher(uuid,text,text,integer,date,integer,boolean) from public,anon;
revoke all on function public.admin_delete_booking_voucher(uuid) from public,anon;
revoke all on function public.admin_remove_pending_booking_voucher(uuid) from public,anon;
revoke all on function public.apply_guest_booking_voucher(uuid,text,text) from public,authenticated;
revoke all on function public.sync_booking_voucher_state() from public,anon,authenticated;
grant execute on function public.admin_list_booking_vouchers() to authenticated;
grant execute on function public.admin_save_booking_voucher(uuid,text,text,integer,date,integer,boolean) to authenticated;
grant execute on function public.admin_delete_booking_voucher(uuid) to authenticated;
grant execute on function public.admin_remove_pending_booking_voucher(uuid) to authenticated;
grant execute on function public.apply_guest_booking_voucher(uuid,text,text) to anon;

commit;
