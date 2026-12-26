-- Mehrere Bankverbindungen je Lieferant und Kunde (mit Währung und Standardkonto).
-- Das Standardkonto eines Lieferanten wird zusätzlich in finance.vendors.bank_* gespiegelt,
-- weil Zahlungsläufe und Bestellungen diese Spalten lesen.

create table if not exists finance.party_bank_accounts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id(),
  entity_type text not null check (entity_type in ('vendor', 'customer')),
  entity_id uuid not null,
  label text,
  iban text not null,
  bic text,
  account_holder text,
  bank_name text,
  currency_code text,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_party_bank_accounts_entity
  on finance.party_bank_accounts (tenant_id, entity_type, entity_id);
create unique index if not exists uq_party_bank_accounts_default
  on finance.party_bank_accounts (tenant_id, entity_type, entity_id) where is_default;

alter table finance.party_bank_accounts enable row level security;

drop policy if exists party_bank_accounts_tenant_read on finance.party_bank_accounts;
create policy party_bank_accounts_tenant_read on finance.party_bank_accounts
  for select to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role());

drop policy if exists party_bank_accounts_finance_write on finance.party_bank_accounts;
create policy party_bank_accounts_finance_write on finance.party_bank_accounts
  to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role())
  with check (tenant_id = public.current_tenant_id() and public.has_finance_role());

grant select, insert, update, delete on finance.party_bank_accounts to authenticated;
grant all on finance.party_bank_accounts to service_role;

-- Bestehende Lieferanten-Konten übernehmen (einmalig, nur wenn noch keins angelegt ist).
insert into finance.party_bank_accounts (tenant_id, entity_type, entity_id, iban, bic, account_holder, currency_code, is_default)
select v.tenant_id, 'vendor', v.id, trim(v.bank_iban), nullif(trim(coalesce(v.bank_bic, '')), ''),
       nullif(trim(coalesce(v.bank_account_holder, '')), ''), v.default_currency_code, true
  from finance.vendors v
 where nullif(trim(coalesce(v.bank_iban, '')), '') is not null
   and not exists (
     select 1 from finance.party_bank_accounts b
      where b.tenant_id = v.tenant_id and b.entity_type = 'vendor' and b.entity_id = v.id
   );

notify pgrst, 'reload schema';
