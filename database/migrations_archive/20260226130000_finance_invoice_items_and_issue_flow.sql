-- Finance: invoice items + issue flow (drift-safe)
-- File: 20260226130000_finance_invoice_items_and_issue_flow.sql

begin;

-- 1) Items table (create if missing)
create table if not exists public.finance_invoice_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  invoice_id uuid not null references public.finance_invoices(id) on delete cascade,
  position int not null default 1,
  title text not null,
  description text,
  quantity numeric not null default 1,
  unit_price numeric not null default 0,
  tax_rate numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 1b) Heal schema drift when table already exists (idempotent)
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

-- safe backfill for required columns
update public.finance_invoice_items set position = 1 where position is null;
update public.finance_invoice_items set quantity = 1 where quantity is null;
update public.finance_invoice_items set unit_price = 0 where unit_price is null;
update public.finance_invoice_items set tax_rate = 0 where tax_rate is null;
update public.finance_invoice_items set title = 'Item' where title is null;

-- 1c) Index for ordering (must run after position exists)
create index if not exists finance_invoice_items_invoice_position_idx
  on public.finance_invoice_items (invoice_id, position);

-- updated_at trigger (safe to define)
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

-- 2) Issue flow fields on invoices
alter table if exists public.finance_invoices
  add column if not exists status text not null default 'draft',
  add column if not exists issued_at timestamptz,
  add column if not exists due_date date;

-- 3) Allowed statuses constraint (idempotent)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'finance_invoices_status_chk'
  ) then
    alter table public.finance_invoices
      add constraint finance_invoices_status_chk
      check (status in ('draft','issued','paid','void'));
  end if;
end;
$$;

-- 4) RPC: finalize/issue invoice (assign number if missing)
create or replace function public.finance_issue_invoice(p_invoice_id uuid)
returns table(invoice_id uuid, invoice_number text, status text, issued_at timestamptz)
language plpgsql
security definer
as $$
declare
  v_tenant uuid;
  v_no text;
  v_status text;
  v_year int;
begin
  select tenant_id, invoice_number, status into v_tenant, v_no, v_status
  from public.finance_invoices
  where id = p_invoice_id;

  if v_tenant is null then
    raise exception 'invoice_not_found';
  end if;

  if v_status <> 'draft' then
    return query
      select id, invoice_number, status, issued_at
      from public.finance_invoices
      where id = p_invoice_id;
    return;
  end if;

  if v_no is null then
    v_year := extract(year from now())::int;
    select invoice_number into v_no
    from public.finance_next_invoice_number(v_tenant, v_year);

    update public.finance_invoices
      set invoice_number = v_no,
          invoice_year = v_year,
          invoice_seq = nullif(split_part(v_no, '-', 3), '')::int
    where id = p_invoice_id
      and invoice_number is null;
  end if;

  update public.finance_invoices
    set status = 'issued',
        issued_at = now()
  where id = p_invoice_id
    and status = 'draft';

  return query
    select id, invoice_number, status, issued_at
    from public.finance_invoices
    where id = p_invoice_id;
end;
$$;

revoke all on function public.finance_issue_invoice(uuid) from public;
grant execute on function public.finance_issue_invoice(uuid) to authenticated;

-- 5) RLS for items
alter table public.finance_invoice_items enable row level security;

drop policy if exists finance_invoice_items_rw on public.finance_invoice_items;
create policy finance_invoice_items_rw
  on public.finance_invoice_items
  for all
  to authenticated
  using (tenant_id = public.current_tenant_id())
  with check (tenant_id = public.current_tenant_id());

commit;
