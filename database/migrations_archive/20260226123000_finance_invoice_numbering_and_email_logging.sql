-- Finance: Invoice Nummernkreis + Email Logging (tenant scoped)
-- File: 20260226123000_finance_invoice_numbering_and_email_logging.sql

begin;

-- 1) Counter pro Tenant + Jahr
create table if not exists public.finance_invoice_counters (
  tenant_id uuid not null,
  year int not null,
  next_seq int not null default 1,
  updated_at timestamptz not null default now(),
  primary key (tenant_id, year)
);

-- 2) Invoices Tabelle: Nummern-Felder (falls Tabelle existiert, nur ergänzen)
alter table if exists public.finance_invoices
  add column if not exists invoice_number text,
  add column if not exists invoice_year int,
  add column if not exists invoice_seq int;

create unique index if not exists finance_invoices_tenant_invoice_number_uq
  on public.finance_invoices (tenant_id, invoice_number)
  where invoice_number is not null;

-- 3) Tenant Settings (logging BCC) - Spalte zu bestehender Tabelle hinzufügen
alter table if exists public.tenant_settings
  add column if not exists invoice_email_logging_bcc text;

-- 4) Audit Log für Invoice Email (mailto/open)
create table if not exists public.finance_invoice_email_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  invoice_id uuid not null,
  created_at timestamptz not null default now(),
  created_by uuid,
  mode text not null,
  to_email text,
  cc_email text,
  bcc_email text,
  subject text,
  body_preview text
);

create index if not exists finance_invoice_email_logs_tenant_created_at_idx
  on public.finance_invoice_email_logs (tenant_id, created_at desc);

-- 5) Helper: current tenant - public.current_tenant_id() bereits vorhanden

-- 6) Funktion: Nächste Invoice-Nummer ziehen (mit row-lock)
create or replace function public.finance_next_invoice_number(p_tenant_id uuid, p_year int)
returns table(invoice_number text, invoice_year int, invoice_seq int)
language plpgsql
security definer
as $$
declare
  v_seq int;
begin
  insert into public.finance_invoice_counters (tenant_id, year, next_seq)
  values (p_tenant_id, p_year, 1)
  on conflict (tenant_id, year) do nothing;

  select next_seq into v_seq
  from public.finance_invoice_counters
  where tenant_id = p_tenant_id and year = p_year
  for update;

  update public.finance_invoice_counters
    set next_seq = v_seq + 1,
        updated_at = now()
  where tenant_id = p_tenant_id and year = p_year;

  invoice_year := p_year;
  invoice_seq := v_seq;
  invoice_number := 'INV-' || p_year::text || '-' || lpad(v_seq::text, 6, '0');
  return next;
end;
$$;

revoke all on function public.finance_next_invoice_number(uuid, int) from public;
grant execute on function public.finance_next_invoice_number(uuid, int) to authenticated;

-- 7) RLS
alter table public.finance_invoice_counters enable row level security;
alter table public.finance_invoice_email_logs enable row level security;

drop policy if exists finance_invoice_counters_rw on public.finance_invoice_counters;
create policy finance_invoice_counters_rw
  on public.finance_invoice_counters
  for all
  to authenticated
  using (tenant_id = public.current_tenant_id())
  with check (tenant_id = public.current_tenant_id());

drop policy if exists finance_invoice_email_logs_rw on public.finance_invoice_email_logs;
create policy finance_invoice_email_logs_rw
  on public.finance_invoice_email_logs
  for all
  to authenticated
  using (tenant_id = public.current_tenant_id())
  with check (tenant_id = public.current_tenant_id());

commit;
