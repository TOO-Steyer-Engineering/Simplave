-- Phase 5 Step 2.1: Seed planning types (idempotent)

insert into public.planning_types (tenant_id, code, label, is_project, is_active)
select t.id, x.code, x.label, x.is_project, true
from public.tenants t
cross join (
  values
    ('project',  'Projekt',   true),
    ('vacation', 'Urlaub',    false),
    ('sick',     'Krank',     false),
    ('flex',     'Gleitzeit', false),
    ('training', 'Schulung',  false),
    ('other',    'Sonstiges', false)
) as x(code, label, is_project)
where not exists (
  select 1
  from public.planning_types pt
  where pt.tenant_id = t.id
    and pt.code = x.code
);
