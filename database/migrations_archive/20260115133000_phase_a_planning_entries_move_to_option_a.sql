-- Phase A / Step 3
-- planning_entries: add new type resolution columns + location_id, backfill from legacy type_id -> planning_types.code
-- Add validation trigger skeleton (full validation will be completed once RPCs are added)

begin;

-- ---------------------------------------------------------------------
-- 1) Add columns (additive)
-- ---------------------------------------------------------------------
alter table public.planning_entries
  add column if not exists location_id uuid null;

alter table public.planning_entries
  add column if not exists type_kind text null;

alter table public.planning_entries
  add column if not exists system_type_id uuid null;

alter table public.planning_entries
  add column if not exists custom_type_id uuid null;

-- ---------------------------------------------------------------------
-- 2) Add constraints (idempotent)
-- ---------------------------------------------------------------------
alter table public.planning_entries
  drop constraint if exists planning_entries_type_kind_check;

alter table public.planning_entries
  add constraint planning_entries_type_kind_check
  check (type_kind in ('SYSTEM','CUSTOM'));

alter table public.planning_entries
  drop constraint if exists planning_entries_type_ref_check;

alter table public.planning_entries
  add constraint planning_entries_type_ref_check
  check (
    (type_kind = 'SYSTEM' and system_type_id is not null and custom_type_id is null)
    or
    (type_kind = 'CUSTOM' and custom_type_id is not null and system_type_id is null)
    or
    (type_kind is null and system_type_id is null and custom_type_id is null)
  );

-- ---------------------------------------------------------------------
-- 3) Foreign keys (only add if missing)
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'planning_entries_location_id_fkey'
  ) then
    alter table public.planning_entries
      add constraint planning_entries_location_id_fkey
      foreign key (location_id) references public.locations(id) on delete set null;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'planning_entries_system_type_id_fkey'
  ) then
    alter table public.planning_entries
      add constraint planning_entries_system_type_id_fkey
      foreign key (system_type_id) references public.system_planning_types(id) on delete restrict;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'planning_entries_custom_type_id_fkey'
  ) then
    alter table public.planning_entries
      add constraint planning_entries_custom_type_id_fkey
      foreign key (custom_type_id) references public.tenant_custom_planning_types(id) on delete restrict;
  end if;
end$$;

-- ---------------------------------------------------------------------
-- 4) Backfill location_id from employees (only where null)
-- ---------------------------------------------------------------------
update public.planning_entries pe
set location_id = e.location_id
from public.employees e
where e.id = pe.employee_id
  and pe.location_id is null;

-- ---------------------------------------------------------------------
-- 5) Backfill type_kind/system_type_id from legacy type_id (only where new fields are null)
-- Mapping:
-- planning_types.code: sick/vacation/flex/project -> system_planning_types.code: SICK/VACATION/FLEX/OFFICE
-- ---------------------------------------------------------------------
with map as (
  select
    pt.id as legacy_type_id,
    case pt.code
      when 'sick' then 'SICK'
      when 'vacation' then 'VACATION'
      when 'flex' then 'FLEX'
      when 'project' then 'OFFICE'
      else null
    end as system_code
  from public.planning_types pt
),
resolved as (
  select m.legacy_type_id, s.id as system_type_id
  from map m
  join public.system_planning_types s on s.code = m.system_code
  where m.system_code is not null
)
update public.planning_entries pe
set
  type_kind = 'SYSTEM',
  system_type_id = r.system_type_id,
  custom_type_id = null
from resolved r
where pe.type_id = r.legacy_type_id
  and pe.type_kind is null
  and pe.system_type_id is null
  and pe.custom_type_id is null;

-- ---------------------------------------------------------------------
-- 6) Sanity: any rows still with legacy type_id but missing new mapping?
-- (leave as-is; Step 3 check query will reveal)
-- ---------------------------------------------------------------------

commit;
