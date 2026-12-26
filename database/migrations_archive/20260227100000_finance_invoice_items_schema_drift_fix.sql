-- Finance: heal schema drift for finance_invoice_items
-- File: 20260227100000_finance_invoice_items_schema_drift_fix.sql

begin;

create table if not exists public.finance_invoice_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  invoice_id uuid not null,
  position int not null default 1,
  title text not null,
  description text,
  quantity numeric not null default 1,
  unit_price numeric not null default 0,
  tax_rate numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table if exists public.finance_invoice_items
  add column if not exists tenant_id uuid,
  add column if not exists invoice_id uuid,
  add column if not exists position int,
  add column if not exists title text,
  add column if not exists description text,
  add column if not exists quantity numeric,
  add column if not exists unit_price numeric,
  add column if not exists tax_rate numeric,
  add column if not exists created_at timestamptz,
  add column if not exists updated_at timestamptz;

alter table public.finance_invoice_items
  alter column position set default 1,
  alter column quantity set default 1,
  alter column unit_price set default 0,
  alter column tax_rate set default 0,
  alter column created_at set default now(),
  alter column updated_at set default now();

do $$
begin
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='finance_invoice_items' and column_name='name') then
    update public.finance_invoice_items set title = coalesce(title, name::text) where title is null;
  end if;

  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='finance_invoice_items' and column_name='label') then
    update public.finance_invoice_items set title = coalesce(title, label::text) where title is null;
  end if;

  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='finance_invoice_items' and column_name='line_no') then
    update public.finance_invoice_items set position = coalesce(position, nullif(line_no::int, 0)) where position is null;
  end if;

  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='finance_invoice_items' and column_name='vat_rate') then
    update public.finance_invoice_items set tax_rate = coalesce(tax_rate, vat_rate::numeric) where tax_rate is null;
  end if;

  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='finance_invoice_items' and column_name='qty') then
    update public.finance_invoice_items set quantity = coalesce(quantity, qty::numeric) where quantity is null;
  end if;

  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='finance_invoice_items' and column_name='price') then
    update public.finance_invoice_items set unit_price = coalesce(unit_price, price::numeric) where unit_price is null;
  end if;
end;
$$;

update public.finance_invoice_items set position = 1 where position is null;
update public.finance_invoice_items set quantity = 1 where quantity is null;
update public.finance_invoice_items set unit_price = 0 where unit_price is null;
update public.finance_invoice_items set tax_rate = 0 where tax_rate is null;
update public.finance_invoice_items set title = 'Item' where title is null;

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema='public' and table_name='finance_invoices') then
    if not exists (select 1 from pg_constraint where conname = 'finance_invoice_items_invoice_id_fkey') then
      alter table public.finance_invoice_items
        add constraint finance_invoice_items_invoice_id_fkey
        foreign key (invoice_id) references public.finance_invoices(id) on delete cascade;
    end if;
  end if;
end;
$$;

create index if not exists finance_invoice_items_invoice_position_idx
  on public.finance_invoice_items (invoice_id, position);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_updated_at_finance_invoice_items on public.finance_invoice_items;
create trigger set_updated_at_finance_invoice_items
before update on public.finance_invoice_items
for each row execute function public.set_updated_at();

alter table public.finance_invoice_items enable row level security;

drop policy if exists finance_invoice_items_rw on public.finance_invoice_items;
create policy finance_invoice_items_rw
  on public.finance_invoice_items
  for all
  to authenticated
  using (tenant_id = public.current_tenant_id())
  with check (tenant_id = public.current_tenant_id());

commit;
