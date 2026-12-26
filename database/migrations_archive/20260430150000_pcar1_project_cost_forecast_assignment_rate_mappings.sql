-- PCAR1: Minimale kanonische Forecast-Zuordnung Assignment → Tagessatz (nicht Payroll, nicht Zahlungslauf).
-- Tenant-sicher, projektbezogen; optional pro system_planning_type oder Projekt-Default.

begin;

create table if not exists public.project_cost_forecast_assignment_rate_mappings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  mapping_scope text not null,
  system_type_id uuid null references public.system_planning_types(id) on delete cascade,
  currency_code text not null,
  rate_per_day_minor bigint not null,
  note text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_cost_forecast_rate_scope_chk check (
    mapping_scope in ('project_default', 'system_planning_type')
    and (
      (mapping_scope = 'project_default' and system_type_id is null)
      or (mapping_scope = 'system_planning_type' and system_type_id is not null)
    )
  ),
  constraint project_cost_forecast_rate_minor_chk check (rate_per_day_minor >= 0),
  constraint project_cost_forecast_rate_currency_chk check (char_length(trim(currency_code)) = 3)
);

create unique index if not exists uq_pcaf_rate_proj_default
  on public.project_cost_forecast_assignment_rate_mappings (tenant_id, project_id)
  where mapping_scope = 'project_default';

create unique index if not exists uq_pcaf_rate_proj_system_type
  on public.project_cost_forecast_assignment_rate_mappings (tenant_id, project_id, system_type_id)
  where mapping_scope = 'system_planning_type';

create index if not exists idx_pcaf_rate_tenant_project
  on public.project_cost_forecast_assignment_rate_mappings (tenant_id, project_id);

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'set_updated_at_project_cost_forecast_assignment_rate_mappings') then
    create trigger set_updated_at_project_cost_forecast_assignment_rate_mappings
      before update on public.project_cost_forecast_assignment_rate_mappings
      for each row execute function public.set_updated_at();
  end if;
end$$;

comment on table public.project_cost_forecast_assignment_rate_mappings is
  'PCAR1: tenant-scoped forecast rates per planning day cell (minor units per day). Not payroll or payment-run truth.';

alter table public.project_cost_forecast_assignment_rate_mappings enable row level security;

drop policy if exists pcaf_assignment_rate_select_project_member on public.project_cost_forecast_assignment_rate_mappings;
create policy pcaf_assignment_rate_select_project_member
  on public.project_cost_forecast_assignment_rate_mappings
  for select
  to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and public.projects_core_can_read()
    and exists (
      select 1
      from public.hr_core_employees e
      inner join public.project_members pm
        on pm.employee_id = e.id
       and pm.tenant_id = project_cost_forecast_assignment_rate_mappings.tenant_id
      where e.user_id = auth.uid()
        and pm.project_id = project_cost_forecast_assignment_rate_mappings.project_id
    )
  );

drop policy if exists pcaf_assignment_rate_insert_manager on public.project_cost_forecast_assignment_rate_mappings;
create policy pcaf_assignment_rate_insert_manager
  on public.project_cost_forecast_assignment_rate_mappings
  for insert
  to authenticated
  with check (
    tenant_id = public.current_tenant_id()
    and (
      public.has_permission('projects.manage')
      or public.has_tenant_role(ARRAY['admin', 'IT/Admin']::text[])
    )
  );

drop policy if exists pcaf_assignment_rate_update_manager on public.project_cost_forecast_assignment_rate_mappings;
create policy pcaf_assignment_rate_update_manager
  on public.project_cost_forecast_assignment_rate_mappings
  for update
  to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (
      public.has_permission('projects.manage')
      or public.has_tenant_role(ARRAY['admin', 'IT/Admin']::text[])
    )
  )
  with check (
    tenant_id = public.current_tenant_id()
    and (
      public.has_permission('projects.manage')
      or public.has_tenant_role(ARRAY['admin', 'IT/Admin']::text[])
    )
  );

drop policy if exists pcaf_assignment_rate_delete_manager on public.project_cost_forecast_assignment_rate_mappings;
create policy pcaf_assignment_rate_delete_manager
  on public.project_cost_forecast_assignment_rate_mappings
  for delete
  to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (
      public.has_permission('projects.manage')
      or public.has_tenant_role(ARRAY['admin', 'IT/Admin']::text[])
    )
  );

commit;
