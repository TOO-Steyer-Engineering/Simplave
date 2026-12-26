-- ============================================================
-- Cost Centers (Kostenstellen) - HR+ Feature
-- ============================================================

-- Create cost_centers table
create table if not exists public.cost_centers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  code text,
  name text not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, code)
);

-- Add cost_center_id to employees if not exists
do $$
begin
  if not exists (
    select 1 from information_schema.columns 
    where table_schema = 'public' 
    and table_name = 'employees' 
    and column_name = 'cost_center_id'
  ) then
    alter table public.employees add column cost_center_id uuid references public.cost_centers(id) on delete set null;
  end if;
end $$;

-- RLS for cost_centers
alter table public.cost_centers enable row level security;

-- Drop existing policies if any
drop policy if exists "cost_centers_tenant_read" on public.cost_centers;
drop policy if exists "cost_centers_tenant_write" on public.cost_centers;

-- Read policy: users can read cost centers of their tenant
create policy "cost_centers_tenant_read" on public.cost_centers
  for select
  using (tenant_id = public.current_tenant_id());

-- Write policy: admin, hr, office can manage cost centers
create policy "cost_centers_tenant_write" on public.cost_centers
  for all
  using (tenant_id = public.current_tenant_id() and (public.is_admin() or public.is_hr() or public.has_role('office')))
  with check (tenant_id = public.current_tenant_id() and (public.is_admin() or public.is_hr() or public.has_role('office')));

-- Index
create index if not exists idx_cost_centers_tenant on public.cost_centers(tenant_id);
