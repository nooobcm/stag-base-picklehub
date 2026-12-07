begin;

-- Keep the public schedule read path independent of the admin-only helper.
-- Calling is_admin() from the shared anon policy makes every anonymous
-- SELECT fail when anon lacks EXECUTE on that helper.
drop policy if exists "Anyone can read enabled special court rates"
  on public.special_court_rates;

create policy "Anyone can read enabled special court rates"
  on public.special_court_rates for select to anon, authenticated
  using (enabled);

create policy "Admins can read all special court rates"
  on public.special_court_rates for select to authenticated
  using (public.is_admin());

commit;
