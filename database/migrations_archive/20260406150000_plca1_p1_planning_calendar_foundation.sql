-- PLCA1-P1: Planning calendar Variant A foundation — cost_center_id, planned_hours, default_hours, SERVICE_ASSIGNMENT.
-- No segment table; UNIQUE (tenant_id, work_date, employee_id) unchanged; no hour heuristics / backfill.

-- ---------------------------------------------------------------------------
-- 1) Columns + checks
-- ---------------------------------------------------------------------------
alter table public.planning_entries
  add column if not exists cost_center_id uuid null references public.cost_centers(id) on delete set null;

alter table public.planning_entries
  add column if not exists planned_hours numeric(10, 2) null;

alter table public.planning_entries
  drop constraint if exists planning_entries_planned_hours_non_negative;

alter table public.planning_entries
  add constraint planning_entries_planned_hours_non_negative
  check (planned_hours is null or planned_hours >= 0);

create index if not exists idx_planning_entries_cost_center
  on public.planning_entries (tenant_id, cost_center_id)
  where cost_center_id is not null;

alter table public.tenant_planning_type_settings
  add column if not exists default_hours numeric(10, 2) null;

alter table public.tenant_planning_type_settings
  drop constraint if exists tenant_planning_type_settings_default_hours_non_negative;

alter table public.tenant_planning_type_settings
  add constraint tenant_planning_type_settings_default_hours_non_negative
  check (default_hours is null or default_hours >= 0);

alter table public.tenant_custom_planning_types
  add column if not exists default_hours numeric(10, 2) null;

alter table public.tenant_custom_planning_types
  drop constraint if exists tenant_custom_planning_types_default_hours_non_negative;

alter table public.tenant_custom_planning_types
  add constraint tenant_custom_planning_types_default_hours_non_negative
  check (default_hours is null or default_hours >= 0);

-- ---------------------------------------------------------------------------
-- 2) Tenant coherence: cost_center_id must belong to same tenant as planning_entries
-- ---------------------------------------------------------------------------
create or replace function public.planning_entries_enforce_cost_center_tenant()
returns trigger
language plpgsql
as $$
begin
  if new.cost_center_id is not null then
    if not exists (
      select 1
      from public.cost_centers cc
      where cc.id = new.cost_center_id
        and cc.tenant_id = new.tenant_id
    ) then
      raise exception 'planning_entries.cost_center_id must reference cost_centers in the same tenant';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_planning_entries_cost_center_tenant on public.planning_entries;
create trigger trg_planning_entries_cost_center_tenant
  before insert or update of cost_center_id, tenant_id on public.planning_entries
  for each row
  execute function public.planning_entries_enforce_cost_center_tenant();

comment on column public.planning_entries.cost_center_id is
  'PLCA1-P1: Persisted cost center on the planning row; no derivation from FPBF1.';
comment on column public.planning_entries.planned_hours is
  'PLCA1-P1: Optional hour override; null uses type default_hours in resolution, else uncovered.';
comment on column public.tenant_planning_type_settings.default_hours is
  'PLCA1-P1: Tenant default hours per system planning type; no silent calendar heuristics.';
comment on column public.tenant_custom_planning_types.default_hours is
  'PLCA1-P1: Tenant default hours per custom planning type.';

-- ---------------------------------------------------------------------------
-- 3) System type SERVICE_ASSIGNMENT + tenant settings rows
-- ---------------------------------------------------------------------------
insert into public.system_planning_types (code, label_default, allows_project, is_active_system, sort_order_default)
values ('SERVICE_ASSIGNMENT', 'Service assignment', false, true, 75)
on conflict (code) do update set
  label_default = excluded.label_default,
  allows_project = excluded.allows_project,
  is_active_system = excluded.is_active_system,
  sort_order_default = excluded.sort_order_default;

insert into public.tenant_planning_type_settings (tenant_id, system_type_id, is_enabled, is_favorite)
select t.id, s.id, true, false
from public.tenants t
cross join public.system_planning_types s
where s.code = 'SERVICE_ASSIGNMENT'
  and not exists (
    select 1
    from public.tenant_planning_type_settings x
    where x.tenant_id = t.id
      and x.system_type_id = s.id
  );

-- ---------------------------------------------------------------------------
-- 4) i18n labels (catalog uses system_planning_type_translations)
-- ---------------------------------------------------------------------------
insert into public.system_planning_type_translations (system_type_id, locale, label)
select s.id, x.locale, x.label
from public.system_planning_types s
cross join (
  values
    ('de', 'Serviceeinsatz'),
    ('de-DE', 'Serviceeinsatz'),
    ('en', 'Service assignment'),
    ('en-US', 'Service assignment'),
    ('es', 'Asignación de servicio'),
    ('es-ES', 'Asignación de servicio'),
    ('fr', 'Intervention service'),
    ('fr-FR', 'Intervention service'),
    ('it', 'Intervento di servizio'),
    ('it-IT', 'Intervento di servizio'),
    ('nl', 'Service-inzet'),
    ('nl-NL', 'Service-inzet'),
    ('pl', 'Wyjazd serwisowy'),
    ('pl-PL', 'Wyjazd serwisowy'),
    ('ru', 'Сервисный выезд'),
    ('ru-RU', 'Сервисный выезд')
) as x(locale, label)
where s.code = 'SERVICE_ASSIGNMENT'
on conflict (system_type_id, locale) do update set label = excluded.label;

-- ---------------------------------------------------------------------------
-- 5) Resolved view: include default_hours
-- ---------------------------------------------------------------------------
create or replace view public.tenant_planning_types_resolved as
select
  ts.tenant_id,
  'SYSTEM'::text as type_kind,
  s.id as type_id,
  s.id as system_type_id,
  null::uuid as custom_type_id,
  s.code,
  coalesce(ts.label_override, s.label_default) as label,
  s.allows_project,
  ts.is_enabled,
  ts.is_favorite,
  coalesce(ts.sort_order_override, s.sort_order_default) as sort_order,
  ts.default_hours
from public.tenant_planning_type_settings ts
join public.system_planning_types s on s.id = ts.system_type_id

union all

select
  ct.tenant_id,
  'CUSTOM'::text as type_kind,
  ct.id as type_id,
  null::uuid as system_type_id,
  ct.id as custom_type_id,
  coalesce(ct.code, 'CUSTOM') as code,
  ct.label,
  ct.allows_project,
  ct.is_enabled,
  ct.is_favorite,
  ct.sort_order,
  ct.default_hours
from public.tenant_custom_planning_types ct;

-- ---------------------------------------------------------------------------
-- 6) planning_system_type_catalog: expose default_hours (same RPC contract + column)
-- ---------------------------------------------------------------------------
-- Postgres forbids changing OUT/return row type via CREATE OR REPLACE; drop first.
drop function if exists public.planning_system_type_catalog() cascade;
drop function if exists public.planning_system_type_catalog_for_locale(text) cascade;

create or replace function public.planning_system_type_catalog()
returns table (
  system_type_id uuid,
  code text,
  label text,
  allows_project boolean,
  sort_order integer,
  is_enabled boolean,
  is_favorite boolean,
  default_hours numeric
)
language sql
stable
as $$
  with loc as (
    select public.current_locale() as locale,
           split_part(public.current_locale(), '-', 1) as lang
  )
  select
    s.id as system_type_id,
    s.code,
    coalesce(tr_exact.label, tr_lang.label, s.label_default) as label,
    s.allows_project,
    coalesce(tset.sort_order_override, s.sort_order_default) as sort_order,
    coalesce(tset.is_enabled, false) as is_enabled,
    coalesce(tset.is_favorite, false) as is_favorite,
    tset.default_hours
  from public.system_planning_types s
  left join public.tenant_planning_type_settings tset
    on tset.system_type_id = s.id
   and tset.tenant_id = public.current_tenant_id()
  left join loc on true
  left join public.system_planning_type_translations tr_exact
    on tr_exact.system_type_id = s.id
   and tr_exact.locale = loc.locale
  left join public.system_planning_type_translations tr_lang
    on tr_lang.system_type_id = s.id
   and tr_lang.locale = loc.lang
  order by coalesce(tset.sort_order_override, s.sort_order_default), s.code;
$$;

grant execute on function public.planning_system_type_catalog() to authenticated;

create or replace function public.planning_system_type_catalog_for_locale(p_locale text)
returns table (
  system_type_id uuid,
  code text,
  label text,
  allows_project boolean,
  sort_order integer,
  is_enabled boolean,
  is_favorite boolean,
  default_hours numeric
)
language sql
stable
as $$
  with loc as (
    select
      nullif(trim(p_locale), '') as locale,
      split_part(nullif(trim(p_locale), ''), '-', 1) as lang
  )
  select
    s.id as system_type_id,
    s.code,
    coalesce(tr_exact.label, tr_lang.label, s.label_default) as label,
    s.allows_project,
    coalesce(tset.sort_order_override, s.sort_order_default) as sort_order,
    coalesce(tset.is_enabled, false) as is_enabled,
    coalesce(tset.is_favorite, false) as is_favorite,
    tset.default_hours
  from public.system_planning_types s
  left join public.tenant_planning_type_settings tset
    on tset.system_type_id = s.id
   and tset.tenant_id = public.current_tenant_id()
  left join loc on true
  left join public.system_planning_type_translations tr_exact
    on tr_exact.system_type_id = s.id
   and tr_exact.locale = loc.locale
  left join public.system_planning_type_translations tr_lang
    on tr_lang.system_type_id = s.id
   and tr_lang.locale = loc.lang
  order by coalesce(tset.sort_order_override, s.sort_order_default), s.code;
$$;

grant execute on function public.planning_system_type_catalog_for_locale(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 7) project_calendar_fetch_v2_impl: return cost_center_id + planned_hours
-- ---------------------------------------------------------------------------
create or replace function public.project_calendar_fetch_v2_impl(
  p_context_project_id uuid,
  p_date_from date,
  p_date_to date,
  p_people_filter text,
  p_filter_mode text,
  p_type_code text,
  p_filter_project_id uuid,
  p_project_null_only boolean
)
returns jsonb
language plpgsql
stable
security definer
set search_path = 'public'
as $function$
declare
  v_tenant_id uuid;
  v_mode text := upper(coalesce(p_filter_mode, 'ALL'));
begin
  v_tenant_id := public.current_tenant_id();
  if v_tenant_id is null then
    raise exception 'ERR_TENANT_REQUIRED';
  end if;

  return (
    with
    sys_type as (
      select id, code, coalesce(allows_project,false) as allows_project
      from public.system_planning_types
      where code = p_type_code
      limit 1
    ),
    proj_sys as (
      select id, code
      from public.system_planning_types
      where code in ('PROJECT','OFFICE','HOME_OFFICE','SITE')
    ),
    sickvac_sys as (
      select id, code
      from public.system_planning_types
      where code in ('SICK','VACATION')
    ),

    base_entries as (
      select
        pe.work_date,
        pe.employee_id,
        pe.project_id,
        pe.type_kind,
        pe.system_type_id,
        pe.custom_type_id,
        pe.note,
        pe.cost_center_id,
        pe.planned_hours
      from public.planning_entries pe
      where pe.tenant_id = v_tenant_id
        and pe.work_date between p_date_from and p_date_to
    ),

    project_entries_all as (
      select
        be.employee_id,
        be.work_date,
        be.project_id
      from base_entries be
      where be.employee_id is not null
        and be.system_type_id in (select id from proj_sys)
        and be.project_id is not null
    ),

    nearest_project as (
      select
        be.employee_id,
        be.work_date,
        coalesce(
          (
            select pef.project_id
            from project_entries_all pef
            where pef.employee_id = be.employee_id
              and pef.work_date = (
                select min(pef2.work_date)
                from project_entries_all pef2
                where pef2.employee_id = be.employee_id
                  and pef2.work_date > be.work_date
              )
            limit 1
          ),
          (
            select pep.project_id
            from project_entries_all pep
            where pep.employee_id = be.employee_id
              and pep.work_date = (
                select max(pep2.work_date)
                from project_entries_all pep2
                where pep2.employee_id = be.employee_id
                  and pep2.work_date < be.work_date
              )
            limit 1
          )
        ) as nearest_project_id
      from base_entries be
      where be.employee_id is not null
    ),

    filtered_entries as (
      select be.*
      from base_entries be
      left join nearest_project np
        on np.employee_id = be.employee_id
       and np.work_date = be.work_date
      where
        case
          when v_mode = 'ALL' then true

          when v_mode = 'TYPE' then (
            be.system_type_id = (select id from sys_type)
            and (
              (select allows_project from sys_type) = false
              or (
                (select allows_project from sys_type) = true
                and (
                  (p_project_null_only = true and be.project_id is null)
                  or (p_project_null_only = false and p_filter_project_id is not null and be.project_id = p_filter_project_id)
                  or (p_project_null_only = false and p_filter_project_id is null)
                )
              )
            )
          )

          when v_mode = 'PROJECT' then (
            (
              be.system_type_id in (select id from proj_sys)
              and (
                p_filter_project_id is null
                or be.project_id = p_filter_project_id
              )
            )
            or
            (
              be.system_type_id in (select id from sickvac_sys)
              and be.employee_id is not null
              and np.nearest_project_id is not null
              and (
                p_filter_project_id is null
                or np.nearest_project_id = p_filter_project_id
              )
            )
          )

          else true
        end
    ),

    matching_people as (
      select distinct fe.employee_id
      from filtered_entries fe
      where fe.employee_id is not null
    ),

    people as (
      select
        p.kind,
        coalesce(p.employee_id, p.id)::text as row_id,
        p.display_name,
        p.department_label as department_name,
        p.company_label as company_name,
        p.position_label as job_title,
        (pm.employee_id is not null) as is_member,
        null::text as member_role,
        null::text as comment
      from public.planning_people p
      left join public.project_members pm
        on p_context_project_id is not null
       and pm.tenant_id = v_tenant_id
       and pm.project_id = p_context_project_id
       and pm.employee_id = p.employee_id
      where p.tenant_id = v_tenant_id
        and (p_people_filter = 'ALL' or p.is_active = true)
        and (
          v_mode = 'ALL'
          or p.employee_id in (select employee_id from matching_people)
        )
    ),

    project_row as (
      select jsonb_build_object('id', pr.id, 'code', pr.code, 'name', pr.name) as obj
      from public.projects pr
      where pr.tenant_id = v_tenant_id
        and pr.id = p_context_project_id
      limit 1
    )

    select jsonb_build_object(
      'project', (select obj from project_row),
      'people', (select coalesce(jsonb_agg(to_jsonb(people)), '[]'::jsonb) from people),
      'entries', (select coalesce(jsonb_agg(to_jsonb(filtered_entries)), '[]'::jsonb) from filtered_entries)
    )
  );
end;
$function$;

select pg_notify('pgrst', 'reload schema');
