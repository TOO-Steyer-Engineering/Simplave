-- SMRF-PCAR1: Nachzug für PLCA1 P6 (Spalte rate_per_hour_minor) und P8 (RLS Insert/Update/Delete mit admin/office)
-- auf public.project_cost_forecast_assignment_rate_mappings.
-- Voraussetzungen:
--   - CREATE TABLE in 20260430150000_pcar1_project_cost_forecast_assignment_rate_mappings.sql
--   - public.pcar1_assignment_rates_can_manage() in 20260405180000_plca1_p8p9_tenant_fx_rates_and_pcar1_manage_rpc.sql
-- Neutralisierte frühe Dateien: 20260405140000 (P6), 20260405180000 (nur PCAR1-Teil auf dieser Tabelle).

begin;

-- ---------------------------------------------------------------------------
-- P6 (übernommen aus 20260405140000_plca1_p6_pcar1_rate_per_hour_minor.sql)
-- ---------------------------------------------------------------------------
alter table public.project_cost_forecast_assignment_rate_mappings
  add column if not exists rate_per_hour_minor bigint null;

alter table public.project_cost_forecast_assignment_rate_mappings
  drop constraint if exists project_cost_forecast_rate_hour_minor_chk;

alter table public.project_cost_forecast_assignment_rate_mappings
  add constraint project_cost_forecast_rate_hour_minor_chk
  check (rate_per_hour_minor is null or rate_per_hour_minor >= 0);

comment on column public.project_cost_forecast_assignment_rate_mappings.rate_per_hour_minor is
  'PLCA1 P6: optional explicit minor units per resolved planning hour for this mapping row. When null, hours-based monetary forecast is monetary_uncovered for cells using this mapping (no implicit day-rate conversion).';

-- ---------------------------------------------------------------------------
-- P8 PCAR1 RLS: admin/office (übernommen aus 20260405180000, PCAR1-Tabellen-Teil)
-- Ersetzt die Basispolicies aus 20260430150000 um dieselbe erweiterte Rolle wie geplant.
-- ---------------------------------------------------------------------------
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
      or public.has_tenant_role(ARRAY['admin', 'office']::text[])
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
      or public.has_tenant_role(ARRAY['admin', 'office']::text[])
    )
  )
  with check (
    tenant_id = public.current_tenant_id()
    and (
      public.has_permission('projects.manage')
      or public.has_tenant_role(ARRAY['admin', 'IT/Admin']::text[])
      or public.has_tenant_role(ARRAY['admin', 'office']::text[])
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
      or public.has_tenant_role(ARRAY['admin', 'office']::text[])
    )
  );

commit;
