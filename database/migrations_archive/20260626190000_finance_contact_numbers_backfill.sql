-- Backfill contact_number for contacts created after 20260626160000 (e.g. legacy customer backfill)

begin;

with unified as (
  select id, tenant_id, created_at, contact_number, 'customer'::text as src
  from finance.customer_contacts
  union all
  select id, tenant_id, created_at, contact_number, 'vendor'::text
  from finance.vendor_contacts
  union all
  select id, tenant_id, created_at, contact_number, 'free'::text
  from finance.free_contacts
),
max_per_tenant as (
  select
    tenant_id,
    coalesce(
      max((regexp_replace(contact_number, '^K-', ''))::int) filter (where contact_number ~ '^K-[0-9]+$'),
      0
    ) as max_seq
  from unified
  group by tenant_id
),
missing as (
  select
    u.id,
    u.tenant_id,
    u.created_at,
    u.src,
    row_number() over (partition by u.tenant_id order by u.created_at, u.id) as rn
  from unified u
  where u.contact_number is null
),
numbered as (
  select
    m.id,
    m.src,
    'K-' || lpad((x.max_seq + m.rn)::text, 5, '0') as num
  from missing m
  join max_per_tenant x on x.tenant_id = m.tenant_id
)
update finance.customer_contacts c
set contact_number = n.num
from numbered n
where c.id = n.id
  and n.src = 'customer'
  and c.contact_number is null;

with unified as (
  select id, tenant_id, created_at, contact_number, 'customer'::text as src
  from finance.customer_contacts
  union all
  select id, tenant_id, created_at, contact_number, 'vendor'::text
  from finance.vendor_contacts
  union all
  select id, tenant_id, created_at, contact_number, 'free'::text
  from finance.free_contacts
),
max_per_tenant as (
  select
    tenant_id,
    coalesce(
      max((regexp_replace(contact_number, '^K-', ''))::int) filter (where contact_number ~ '^K-[0-9]+$'),
      0
    ) as max_seq
  from unified
  group by tenant_id
),
missing as (
  select
    u.id,
    u.tenant_id,
    u.created_at,
    u.src,
    row_number() over (partition by u.tenant_id order by u.created_at, u.id) as rn
  from unified u
  where u.contact_number is null
),
numbered as (
  select
    m.id,
    m.src,
    'K-' || lpad((x.max_seq + m.rn)::text, 5, '0') as num
  from missing m
  join max_per_tenant x on x.tenant_id = m.tenant_id
)
update finance.vendor_contacts c
set contact_number = n.num
from numbered n
where c.id = n.id
  and n.src = 'vendor'
  and c.contact_number is null;

with unified as (
  select id, tenant_id, created_at, contact_number, 'customer'::text as src
  from finance.customer_contacts
  union all
  select id, tenant_id, created_at, contact_number, 'vendor'::text
  from finance.vendor_contacts
  union all
  select id, tenant_id, created_at, contact_number, 'free'::text
  from finance.free_contacts
),
max_per_tenant as (
  select
    tenant_id,
    coalesce(
      max((regexp_replace(contact_number, '^K-', ''))::int) filter (where contact_number ~ '^K-[0-9]+$'),
      0
    ) as max_seq
  from unified
  group by tenant_id
),
missing as (
  select
    u.id,
    u.tenant_id,
    u.created_at,
    u.src,
    row_number() over (partition by u.tenant_id order by u.created_at, u.id) as rn
  from unified u
  where u.contact_number is null
),
numbered as (
  select
    m.id,
    m.src,
    'K-' || lpad((x.max_seq + m.rn)::text, 5, '0') as num
  from missing m
  join max_per_tenant x on x.tenant_id = m.tenant_id
)
update finance.free_contacts c
set contact_number = n.num
from numbered n
where c.id = n.id
  and n.src = 'free'
  and c.contact_number is null;

commit;
