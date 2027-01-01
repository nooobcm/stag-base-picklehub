-- STAG-BASE expenses data-model draft
-- Review only. Access controls and Storage configuration are outside this draft.
-- Do not apply to production until those portions have been completed separately.
begin;

create table if not exists public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 100),
  description text not null check (length(btrim(description)) between 1 and 1000),
  is_default boolean not null default false,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists expense_categories_name_unique
  on public.expense_categories (lower(btrim(name)));

insert into public.expense_categories (name,description,is_default,sort_order)
values
  ('Utilities','Expenses related to essential utility services used in operating STAG-BASE.',true,1),
  ('Court Maintenance & Repairs','Expenses for maintaining existing courts and repairing damaged court facilities or equipment.',true,2),
  ('Court Improvements & Renovations','Expenses for upgrading, improving, expanding, or renovating the pickleball facility.',true,3),
  ('Sports Equipment & Accessories','Purchases of sports equipment and accessories used by customers and the business.',true,4),
  ('Cleaning & Sanitation','Expenses for maintaining cleanliness, hygiene, and sanitation throughout the facility.',true,5),
  ('Facility & Property Expenses','Expenses related to the property, building, and general facility operations.',true,6),
  ('Staff & Labor','Payments and benefits provided to employees or individuals performing work for STAG-BASE.',true,7),
  ('Office & Administrative Supplies','Purchases of materials and supplies required for administrative and office operations.',true,8),
  ('Marketing & Advertising','Expenses incurred to promote STAG-BASE and attract customers.',true,9),
  ('Technology & Subscriptions','Expenses related to digital infrastructure, software, online services, and technology used by the business.',true,10),
  ('Permits, Licenses & Legal Fees','Payments required for business registration, legal compliance, permits, and professional services.',true,11),
  ('Transportation & Delivery','Expenses incurred when transporting people, purchasing supplies, or delivering business materials.',true,12),
  ('Security & Safety','Expenses related to protecting the facility, customers, employees, and business assets.',true,13),
  ('Taxes & Financial Charges','Taxes and financial charges incurred through business operations and financial transactions.',true,14),
  ('Miscellaneous','Other legitimate business expenses that do not belong to any of the predefined major categories.',true,15)
on conflict do nothing;

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 160),
  amount numeric(12,2) not null check (amount > 0 and amount <= 9999999999.99),
  category_id uuid not null references public.expense_categories(id) on delete restrict,
  expense_date date not null check (isfinite(expense_date)),
  payment_method text check (payment_method in ('Cash','GCash','Bank Transfer','Other')),
  description text check (length(description) <= 4000),
  receipt_file_path text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists expenses_date_idx on public.expenses(expense_date);
create index if not exists expenses_category_idx on public.expenses(category_id);
create index if not exists expenses_method_idx on public.expenses(payment_method);
-- Keep updated_at current for changes made outside the frontend as well.
create or replace function public.set_expense_draft_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists expense_categories_updated_at on public.expense_categories;
create trigger expense_categories_updated_at
  before update on public.expense_categories
  for each row execute function public.set_expense_draft_updated_at();

drop trigger if exists expenses_updated_at on public.expenses;
create trigger expenses_updated_at
  before update on public.expenses
  for each row execute function public.set_expense_draft_updated_at();

commit;
