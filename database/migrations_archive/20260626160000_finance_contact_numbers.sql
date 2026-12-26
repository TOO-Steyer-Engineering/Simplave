-- Contact numbers (K-00001, …) for customer/vendor/free contacts

begin;

alter table finance.customer_contacts
  add column if not exists contact_number text;

alter table finance.vendor_contacts
  add column if not exists contact_number text;

alter table finance.free_contacts
  add column if not exists contact_number text;

create unique index if not exists uq_customer_contacts_tenant_contact_number
  on finance.customer_contacts(tenant_id, contact_number)
  where contact_number is not null;

create unique index if not exists uq_vendor_contacts_tenant_contact_number
  on finance.vendor_contacts(tenant_id, contact_number)
  where contact_number is not null;

create unique index if not exists uq_free_contacts_tenant_contact_number
  on finance.free_contacts(tenant_id, contact_number)
  where contact_number is not null;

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
    'vendor',
    'contact'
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
      'vendor',
      'contact'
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
      'vendor',
      'contact'
    )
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
  'contact',
  'Contacts',
  'Auto-generated contact numbers (K-00001, …)',
  'K-',
  '',
  5,
  'never',
  coalesce(
    (
      select count(*) + 1
      from (
        select cc.id from finance.customer_contacts cc where cc.tenant_id = t.id
        union all
        select vc.id from finance.vendor_contacts vc where vc.tenant_id = t.id
        union all
        select fc.id from finance.free_contacts fc where fc.tenant_id = t.id
      ) all_contacts
    ),
    1
  ),
  true
from public.tenants t
where not exists (
  select 1
  from core.number_sequences ns
  where ns.tenant_id = t.id
    and ns.type = 'contact'
    and ns.site_id is null
);

with unified as (
  select id, tenant_id, created_at, 'customer'::text as src
  from finance.customer_contacts
  union all
  select id, tenant_id, created_at, 'vendor'::text
  from finance.vendor_contacts
  union all
  select id, tenant_id, created_at, 'free'::text
  from finance.free_contacts
),
ranked as (
  select
    id,
    src,
    'K-' || lpad(row_number() over (partition by tenant_id order by created_at, id)::text, 5, '0') as num
  from unified
)
update finance.customer_contacts c
set contact_number = r.num
from ranked r
where c.id = r.id
  and r.src = 'customer'
  and c.contact_number is null;

with unified as (
  select id, tenant_id, created_at, 'customer'::text as src
  from finance.customer_contacts
  union all
  select id, tenant_id, created_at, 'vendor'::text
  from finance.vendor_contacts
  union all
  select id, tenant_id, created_at, 'free'::text
  from finance.free_contacts
),
ranked as (
  select
    id,
    src,
    'K-' || lpad(row_number() over (partition by tenant_id order by created_at, id)::text, 5, '0') as num
  from unified
)
update finance.vendor_contacts c
set contact_number = r.num
from ranked r
where c.id = r.id
  and r.src = 'vendor'
  and c.contact_number is null;

with unified as (
  select id, tenant_id, created_at, 'customer'::text as src
  from finance.customer_contacts
  union all
  select id, tenant_id, created_at, 'vendor'::text
  from finance.vendor_contacts
  union all
  select id, tenant_id, created_at, 'free'::text
  from finance.free_contacts
),
ranked as (
  select
    id,
    src,
    'K-' || lpad(row_number() over (partition by tenant_id order by created_at, id)::text, 5, '0') as num
  from unified
)
update finance.free_contacts c
set contact_number = r.num
from ranked r
where c.id = r.id
  and r.src = 'free'
  and c.contact_number is null;

commit;
