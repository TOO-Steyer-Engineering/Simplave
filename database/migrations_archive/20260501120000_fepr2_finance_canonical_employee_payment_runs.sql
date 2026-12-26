-- FEPR2: Kanonische Employee-Payment-Runs (Finance) — nicht Vendor-AP, nicht AR-Kundenzahlungen, keine Payroll-Berechnungsengine.
-- Header + Positionszeilen; Beträge in Minor Units; Rechtsträger und abgedeckter Zeitraum explizit.

begin;

create table if not exists public.employee_payment_runs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  legal_entity_id uuid not null references public.hr_core_legal_entities(id) on delete restrict,
  run_number text not null,
  status text not null default 'draft'
    check (status in ('draft', 'prepared', 'posted_exported', 'completed', 'voided')),
  covered_period_start date not null,
  covered_period_end date not null,
  payment_date date null,
  currency_code text not null default 'EUR',
  created_by uuid null references auth.users(id) on delete set null,
  notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint employee_payment_runs_period_chk check (covered_period_start <= covered_period_end),
  constraint employee_payment_runs_currency_chk check (char_length(trim(currency_code)) = 3)
);

comment on table public.employee_payment_runs is 'FEPR2: Kanonischer Finance-Employee-Payment-Run (Batch-Header). Kein Vendor-Payment-Run, keine AR-Zahlung; siehe docs/finance/FEPR2_FINANCE_CANONICAL_EMPLOYEE_PAYMENT_RUN_FOUNDATION.md';

create unique index if not exists uq_employee_payment_runs_tenant_run_number
  on public.employee_payment_runs (tenant_id, run_number);

create index if not exists idx_employee_payment_runs_tenant
  on public.employee_payment_runs (tenant_id);

create index if not exists idx_employee_payment_runs_tenant_status
  on public.employee_payment_runs (tenant_id, status);

create index if not exists idx_employee_payment_runs_legal_entity
  on public.employee_payment_runs (tenant_id, legal_entity_id);

create or replace function public.employee_payment_runs_enforce_tenant_legal_entity()
returns trigger
language plpgsql
as $$
begin
  if not exists (
    select 1 from public.hr_core_legal_entities le
    where le.id = new.legal_entity_id and le.tenant_id = new.tenant_id
  ) then
    raise exception 'legal_entity_id must belong to same tenant';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_employee_payment_runs_tenant_le on public.employee_payment_runs;
create trigger trg_employee_payment_runs_tenant_le
  before insert or update on public.employee_payment_runs
  for each row
  EXECUTE FUNCTION public.employee_payment_runs_enforce_tenant_legal_entity();

drop trigger if exists trg_employee_payment_runs_updated_at on public.employee_payment_runs;
create trigger trg_employee_payment_runs_updated_at
  before update on public.employee_payment_runs
  for each row
  EXECUTE FUNCTION public.finance_core_set_updated_at();

alter table public.employee_payment_runs enable row level security;

drop policy if exists employee_payment_runs_select on public.employee_payment_runs;
drop policy if exists employee_payment_runs_write on public.employee_payment_runs;

create policy employee_payment_runs_select on public.employee_payment_runs
  for select to authenticated
  using (tenant_id = public.current_tenant_id() and public.finance_core_can_read());

create policy employee_payment_runs_write on public.employee_payment_runs
  for all to authenticated
  using (tenant_id = public.current_tenant_id() and public.finance_core_can_write())
  with check (tenant_id = public.current_tenant_id() and public.finance_core_can_write());

grant select, insert, update, delete on public.employee_payment_runs to authenticated;

-- Positionszeilen pro Mitarbeiter
create table if not exists public.employee_payment_run_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  run_id uuid not null references public.employee_payment_runs(id) on delete cascade,
  employee_id uuid not null references public.hr_core_employees(id) on delete restrict,
  amount_minor bigint not null check (amount_minor >= 0),
  currency_code text not null default 'EUR',
  line_status text not null default 'included'
    check (line_status in ('included', 'voided')),
  hr_source_reference text null,
  created_at timestamptz not null default now(),
  constraint employee_payment_run_items_currency_chk check (char_length(trim(currency_code)) = 3)
);

comment on table public.employee_payment_run_items is 'FEPR2: Zeilen je Mitarbeiter je Run. hr_source_reference nur dokumentarisch (kein stiller HR-Wahrheitsersatz).';
comment on column public.employee_payment_run_items.hr_source_reference is 'Optional: Freitext-Referenz zu HR-Kontext (z. B. salary_record-Id als Text); keine FK-Wahrheitspflicht in FEPR2.';

create index if not exists idx_employee_payment_run_items_tenant
  on public.employee_payment_run_items (tenant_id);

create index if not exists idx_employee_payment_run_items_run
  on public.employee_payment_run_items (run_id);

create index if not exists idx_employee_payment_run_items_employee
  on public.employee_payment_run_items (tenant_id, employee_id);

create or replace function public.employee_payment_run_items_enforce_tenant()
returns trigger
language plpgsql
as $$
declare
  r_tenant uuid;
  e_tenant uuid;
begin
  select tenant_id into r_tenant from public.employee_payment_runs where id = new.run_id;
  if r_tenant is null then
    raise exception 'run_id not found';
  end if;
  if r_tenant <> new.tenant_id then
    raise exception 'run tenant mismatch';
  end if;
  select tenant_id into e_tenant from public.hr_core_employees where id = new.employee_id;
  if e_tenant is null then
    raise exception 'employee_id not found';
  end if;
  if e_tenant <> new.tenant_id then
    raise exception 'employee must belong to same tenant';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_employee_payment_run_items_tenant on public.employee_payment_run_items;
create trigger trg_employee_payment_run_items_tenant
  before insert or update on public.employee_payment_run_items
  for each row
  EXECUTE FUNCTION public.employee_payment_run_items_enforce_tenant();

alter table public.employee_payment_run_items enable row level security;

drop policy if exists employee_payment_run_items_select on public.employee_payment_run_items;
drop policy if exists employee_payment_run_items_write on public.employee_payment_run_items;

create policy employee_payment_run_items_select on public.employee_payment_run_items
  for select to authenticated
  using (tenant_id = public.current_tenant_id() and public.finance_core_can_read());

create policy employee_payment_run_items_write on public.employee_payment_run_items
  for all to authenticated
  using (tenant_id = public.current_tenant_id() and public.finance_core_can_write())
  with check (tenant_id = public.current_tenant_id() and public.finance_core_can_write());

grant select, insert, update, delete on public.employee_payment_run_items to authenticated;

commit;
