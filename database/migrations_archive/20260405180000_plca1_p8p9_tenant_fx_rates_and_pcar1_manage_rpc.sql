-- PLCA1 P8/P9: Tenant-FX-Tabelle (explizite Quelle), RPC für PCAR1-Berechtigung (robust),
-- PCAR1-RLS um bestehendes Muster admin/office ergänzen (wie projects_modify).
--
-- SMRF-PCAR1: Policy-Statements auf public.project_cost_forecast_assignment_rate_mappings sind entfernt — die Tabelle
-- existiert erst ab 20260430150000. Office-Erweiterung für Insert/Update/Delete auf dieser Tabelle wird nachgezogen in
-- 20260504140000_plca1_p6_p8_pcaf_assignment_rate_deferred_after_pcar1_create.sql (nach Tabellenerstellung).

begin;

-- ---------------------------------------------------------------------------
-- RPC: gleiche effektive Logik wie Client-Checks, zentral in DB (kein reiner has_tenant_role-Client-SPOF)
-- ---------------------------------------------------------------------------
create or replace function public.pcar1_assignment_rates_can_manage()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    public.has_permission('projects.manage')
    or public.has_tenant_role(array['admin', 'IT/Admin']::text[])
    or public.has_tenant_role(array['admin', 'office']::text[]),
    false
  );
$$;

comment on function public.pcar1_assignment_rates_can_manage() is
  'PLCA1 P8/P9: darf project_cost_forecast_assignment_rate_mappings schreiben (projects.manage oder Admin/IT/Admin oder admin/office).';

grant execute on function public.pcar1_assignment_rates_can_manage() to authenticated;

-- ---------------------------------------------------------------------------
-- Tenant FX: explizite Wechselkursquelle (manuell gepflegt, Stichtag valid_from)
-- rate = Betrag in TO-Währung (Major) pro 1 Einheit FROM-Währung (Major)
-- ---------------------------------------------------------------------------
create table if not exists public.tenant_forecast_exchange_rates (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  from_currency text not null,
  to_currency text not null,
  valid_from date not null,
  rate numeric(30, 15) not null,
  source text not null default 'tenant_manual_entry',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tenant_forecast_fx_rate_positive_chk check (rate > 0::numeric),
  constraint tenant_forecast_fx_currency_chk check (
    char_length(trim(from_currency)) = 3
    and char_length(trim(to_currency)) = 3
  ),
  constraint tenant_forecast_fx_distinct_ccy_chk check (
    upper(trim(from_currency)) <> upper(trim(to_currency))
  )
);

create unique index if not exists uq_tenant_forecast_fx_pair_valid_from
  on public.tenant_forecast_exchange_rates (
    tenant_id,
    upper(trim(from_currency)),
    upper(trim(to_currency)),
    valid_from
  );

create index if not exists idx_tenant_forecast_fx_tenant_pair
  on public.tenant_forecast_exchange_rates (tenant_id, upper(trim(from_currency)), upper(trim(to_currency)));

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'set_updated_at_tenant_forecast_exchange_rates') then
    create trigger set_updated_at_tenant_forecast_exchange_rates
      before update on public.tenant_forecast_exchange_rates
      for each row execute function public.set_updated_at();
  end if;
end$$;

comment on table public.tenant_forecast_exchange_rates is
  'PLCA1 P9: explizite Forecast-FX-Kurse je Tenant; rate = TO-Major pro 1 FROM-Major; gültig ab valid_from.';

alter table public.tenant_forecast_exchange_rates enable row level security;

drop policy if exists tenant_forecast_fx_select_tenant on public.tenant_forecast_exchange_rates;
create policy tenant_forecast_fx_select_tenant
  on public.tenant_forecast_exchange_rates
  for select
  to authenticated
  using (
    tenant_id in (select p.tenant_id from public.profiles p where p.id = auth.uid())
  );

drop policy if exists tenant_forecast_fx_write_manager on public.tenant_forecast_exchange_rates;
create policy tenant_forecast_fx_write_manager
  on public.tenant_forecast_exchange_rates
  for insert
  to authenticated
  with check (
    tenant_id = public.current_tenant_id()
    and public.pcar1_assignment_rates_can_manage()
  );

drop policy if exists tenant_forecast_fx_update_manager on public.tenant_forecast_exchange_rates;
create policy tenant_forecast_fx_update_manager
  on public.tenant_forecast_exchange_rates
  for update
  to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and public.pcar1_assignment_rates_can_manage()
  )
  with check (
    tenant_id = public.current_tenant_id()
    and public.pcar1_assignment_rates_can_manage()
  );

drop policy if exists tenant_forecast_fx_delete_manager on public.tenant_forecast_exchange_rates;
create policy tenant_forecast_fx_delete_manager
  on public.tenant_forecast_exchange_rates
  for delete
  to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and public.pcar1_assignment_rates_can_manage()
  );

commit;
