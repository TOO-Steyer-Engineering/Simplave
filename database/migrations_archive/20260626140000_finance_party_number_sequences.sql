-- Party numbers (customers / vendors) via core.number_sequences

begin;

alter table core.number_sequences drop constraint if exists number_sequences_type_check;
alter table core.number_sequences add constraint number_sequences_type_check check (
  type in (
    'offer',
    'order',
    'invoice',
    'dunning',
    'credit_note',
    'delivery_note',
    'proforma_invoice',
    'receipt',
    'expense_receipt',
    'payment_confirmation',
    'employee',
    'project',
    'customer',
    'vendor'
  )
);

drop policy if exists ns_finance_doc_sequences_write on core.number_sequences;
create policy ns_finance_doc_sequences_write on core.number_sequences
  for all
  to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and public.has_finance_role()
    and type in (
      'offer',
      'order',
      'invoice',
      'dunning',
      'credit_note',
      'delivery_note',
      'proforma_invoice',
      'receipt',
      'expense_receipt',
      'payment_confirmation',
      'customer',
      'vendor'
    )
  )
  with check (
    tenant_id = public.current_tenant_id()
    and public.has_finance_role()
    and type in (
      'offer',
      'order',
      'invoice',
      'dunning',
      'credit_note',
      'delivery_note',
      'proforma_invoice',
      'receipt',
      'expense_receipt',
      'payment_confirmation',
      'customer',
      'vendor'
    )
  );

-- Service-role / automation: explicit tenant (session wrapper uses current_tenant_id())
create or replace function public.try_next_core_sequence_number_for_tenant(
  p_tenant_id uuid,
  p_type text,
  p_site_id uuid default null
)
returns text
language sql
security definer
set search_path = core, public
as $$
  select core.next_number_or_null(p_tenant_id, p_type, p_site_id);
$$;

revoke all on function public.try_next_core_sequence_number_for_tenant(uuid, text, uuid) from public;
grant execute on function public.try_next_core_sequence_number_for_tenant(uuid, text, uuid) to service_role;
grant execute on function public.try_next_core_sequence_number_for_tenant(uuid, text, uuid) to authenticated;

-- Default sequences: C-00001 (customers), V-00001 (vendors) — language-neutral prefixes
insert into core.number_sequences (
  tenant_id,
  site_id,
  type,
  name,
  description,
  format_prefix,
  format_infix,
  padding,
  reset_policy,
  next_value,
  is_active
)
select
  t.id,
  null,
  'customer',
  'Customers',
  'Auto-generated customer numbers (C-00001, …)',
  'C-',
  '',
  5,
  'never',
  coalesce(
    (
      select count(*) + 1
      from finance.customers c
      where c.tenant_id = t.id
    ),
    1
  ),
  true
from public.tenants t
where not exists (
  select 1
  from core.number_sequences ns
  where ns.tenant_id = t.id
    and ns.type = 'customer'
    and ns.site_id is null
);

insert into core.number_sequences (
  tenant_id,
  site_id,
  type,
  name,
  description,
  format_prefix,
  format_infix,
  padding,
  reset_policy,
  next_value,
  is_active
)
select
  t.id,
  null,
  'vendor',
  'Vendors',
  'Auto-generated vendor numbers (V-00001, …)',
  'V-',
  '',
  5,
  'never',
  coalesce(
    (
      select count(*) + 1
      from finance.vendors v
      where v.tenant_id = t.id
    ),
    1
  ),
  true
from public.tenants t
where not exists (
  select 1
  from core.number_sequences ns
  where ns.tenant_id = t.id
    and ns.type = 'vendor'
    and ns.site_id is null
);

-- Normalize legacy dev-seed prefixes to language-neutral C-/V- format
update finance.customers
set customer_number = regexp_replace(customer_number, '^DEB-', 'C-')
where customer_number ~ '^DEB-[0-9]+$';

update finance.vendors
set vendor_number = regexp_replace(vendor_number, '^KRED-', 'V-')
where vendor_number ~ '^KRED-[0-9]+$';

with ranked as (
  select
    id,
    'C-' || lpad((90000 + row_number() over (partition by tenant_id order by created_at))::text, 5, '0') as new_number
  from finance.customers
  where customer_number like 'LEG-%'
)
update finance.customers c
set customer_number = r.new_number
from ranked r
where c.id = r.id;

commit;
