-- Sichert Hilfsbelege (Proforma, Quittung, Lieferschein, Ausgabenbeleg, Zahlungsbestätigung)
-- für Anlegen in der App: Tabelle + RLS + Standard-Nummernkreise.
-- Idempotent — auch wenn 20260626250000/26370000 bereits gelaufen sind.

begin;

create table if not exists finance.proforma_invoices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  proforma_number text not null,
  status text not null default 'draft'
    check (status in ('draft', 'sent', 'accepted', 'void')),
  customer_id uuid references finance.customers(id) on delete set null,
  customer_name text,
  order_id uuid references finance.orders(id) on delete set null,
  total_amount_minor bigint not null default 0,
  currency_code text not null default 'EUR',
  issue_date date not null default current_date,
  valid_until date,
  notes_internal text,
  legal_entity_id uuid references public.hr_core_legal_entities(id) on delete set null,
  company_snapshot jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists uq_proforma_invoices_tenant_number
  on finance.proforma_invoices (tenant_id, proforma_number);

create index if not exists idx_proforma_invoices_tenant_customer
  on finance.proforma_invoices (tenant_id, customer_id);

alter table finance.proforma_invoices enable row level security;

drop policy if exists proforma_invoices_select on finance.proforma_invoices;
create policy proforma_invoices_select on finance.proforma_invoices
  for select to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role());

drop policy if exists proforma_invoices_insert on finance.proforma_invoices;
create policy proforma_invoices_insert on finance.proforma_invoices
  for insert to authenticated
  with check (tenant_id = public.current_tenant_id() and public.has_finance_role());

drop policy if exists proforma_invoices_update on finance.proforma_invoices;
create policy proforma_invoices_update on finance.proforma_invoices
  for update to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role())
  with check (tenant_id = public.current_tenant_id() and public.has_finance_role());

drop policy if exists proforma_invoices_delete on finance.proforma_invoices;
create policy proforma_invoices_delete on finance.proforma_invoices
  for delete to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role());

grant select, insert, update, delete on finance.proforma_invoices to authenticated;

drop policy if exists "tenant_isolation_receipts" on finance.receipts;
drop policy if exists receipts_select on finance.receipts;
create policy receipts_select on finance.receipts
  for select to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role());
drop policy if exists receipts_insert on finance.receipts;
create policy receipts_insert on finance.receipts
  for insert to authenticated
  with check (tenant_id = public.current_tenant_id() and public.has_finance_role());
drop policy if exists receipts_update on finance.receipts;
create policy receipts_update on finance.receipts
  for update to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role())
  with check (tenant_id = public.current_tenant_id() and public.has_finance_role());
drop policy if exists receipts_delete on finance.receipts;
create policy receipts_delete on finance.receipts
  for delete to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role());

drop policy if exists "tenant_isolation_expense_receipts" on finance.expense_receipts;
drop policy if exists expense_receipts_select on finance.expense_receipts;
create policy expense_receipts_select on finance.expense_receipts
  for select to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role());
drop policy if exists expense_receipts_insert on finance.expense_receipts;
create policy expense_receipts_insert on finance.expense_receipts
  for insert to authenticated
  with check (tenant_id = public.current_tenant_id() and public.has_finance_role());
drop policy if exists expense_receipts_update on finance.expense_receipts;
create policy expense_receipts_update on finance.expense_receipts
  for update to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role())
  with check (tenant_id = public.current_tenant_id() and public.has_finance_role());
drop policy if exists expense_receipts_delete on finance.expense_receipts;
create policy expense_receipts_delete on finance.expense_receipts
  for delete to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role());

drop policy if exists "tenant_isolation_payment_confirmations" on finance.payment_confirmations;
drop policy if exists payment_confirmations_select on finance.payment_confirmations;
create policy payment_confirmations_select on finance.payment_confirmations
  for select to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role());
drop policy if exists payment_confirmations_insert on finance.payment_confirmations;
create policy payment_confirmations_insert on finance.payment_confirmations
  for insert to authenticated
  with check (tenant_id = public.current_tenant_id() and public.has_finance_role());
drop policy if exists payment_confirmations_update on finance.payment_confirmations;
create policy payment_confirmations_update on finance.payment_confirmations
  for update to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role())
  with check (tenant_id = public.current_tenant_id() and public.has_finance_role());
drop policy if exists payment_confirmations_delete on finance.payment_confirmations;
create policy payment_confirmations_delete on finance.payment_confirmations
  for delete to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role());

-- Nummernkreise für delivery_note, receipt, expense_receipt, payment_confirmation, proforma_invoice
do $$
declare
  r record;
begin
  for r in select id from public.tenants loop
    perform core.seed_default_number_sequences_for_tenant(r.id);
  end loop;
end;
$$;

commit;
