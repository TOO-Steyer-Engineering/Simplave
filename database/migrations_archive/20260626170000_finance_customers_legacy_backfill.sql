-- Backfill finance.customers + primary contacts from legacy public.finance_customers
-- (nach LEG-/C-900xx-Migration fehlten legal_name, vat_id und Kontakte in finance.customers)

begin;

insert into finance.customers (
  tenant_id,
  customer_number,
  name,
  legal_name,
  status,
  default_currency_code,
  default_language_code
)
select
  fc.tenant_id,
  regexp_replace(fc.customer_number, '^DEB-', 'C-'),
  fc.name,
  fc.legal_name,
  case when fc.is_active then 'active' else 'inactive' end,
  'EUR',
  'de-DE'
from public.finance_customers fc
where not exists (
  select 1
  from finance.customers c
  where c.tenant_id = fc.tenant_id
    and c.name = fc.name
);

update finance.customers c
set
  legal_name = coalesce(c.legal_name, fc.legal_name),
  customer_number = coalesce(
    c.customer_number,
    regexp_replace(fc.customer_number, '^DEB-', 'C-')
  )
from public.finance_customers fc
where c.tenant_id = fc.tenant_id
  and c.name = fc.name;

insert into finance.customer_contacts (
  tenant_id,
  customer_id,
  name,
  email,
  phone,
  role,
  is_primary
)
select
  fc.tenant_id,
  c.id,
  coalesce(nullif(fc.legal_name, ''), fc.name),
  fc.email,
  fc.phone,
  'Zentrale',
  true
from public.finance_customers fc
join finance.customers c
  on c.tenant_id = fc.tenant_id
 and c.name = fc.name
where (fc.email is not null or fc.phone is not null)
  and not exists (
    select 1
    from finance.customer_contacts cc
    where cc.customer_id = c.id
      and cc.is_primary = true
  );

commit;
