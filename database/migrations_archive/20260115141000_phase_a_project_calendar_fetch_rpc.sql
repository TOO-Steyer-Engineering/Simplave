-- Phase A / Step 5
-- RPC: project_calendar_fetch(project_id, date_from, date_to, mode)
-- Returns JSON with:
-- - project {id, code, name}
-- - people[] (EMPLOYEE + EXTERNAL)
-- - entries[] (planning_entries for EMPLOYEEs in range)

begin;

-- ---------------------------------------------------------------------
-- Helper: is_project_leader(project_id) based on project_members.member_role
-- Compatible with legacy roles: project_lead/site_manager + future pl/bl/tpl
-- ---------------------------------------------------------------------
create or replace function public.is_project_leader(p_project_id uuid)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.project_members pm
    where pm.project_id = p_project_id
      and pm.tenant_id = app.current_tenant_id()
      and pm.employee_id in (
        select e.id
        from public.employees e
        where e.user_id = auth.uid()
          and e.tenant_id = app.current_tenant_id()
      )
      and pm.member_role in ('project_lead','site_manager','pl','bl','tpl')
  );
$$;

-- ---------------------------------------------------------------------
-- Helper: is_project_member(project_id)
-- ---------------------------------------------------------------------
create or replace function public.is_project_member(p_project_id uuid)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.project_members pm
    where pm.project_id = p_project_id
      and pm.tenant_id = app.current_tenant_id()
      and pm.employee_id in (
        select e.id
        from public.employees e
        where e.user_id = auth.uid()
          and e.tenant_id = app.current_tenant_id()
      )
  );
$$;

-- ---------------------------------------------------------------------
-- RPC: project_calendar_fetch
-- mode:
-- - 'ACTIVE'       => union(project_members, assignments overlapping range, externals in project)
-- - 'ALL_MEMBERS'  => members only (employees)
-- - 'ALL_ASSIGNMENTS' => assignees from assignments only (employees + externals)
-- ---------------------------------------------------------------------
create or replace function public.project_calendar_fetch(
  p_project_id uuid,
  p_date_from date,
  p_date_to date,
  p_mode text default 'ACTIVE'
)
returns jsonb
language plpgsql
security definer
as $rpc$
declare
  v_tenant_id uuid;
  v_is_leader boolean;
  v_is_member boolean;
  v_project jsonb;
  v_people jsonb;
  v_entries jsonb;
begin
  if p_project_id is null then
    raise exception 'ERR_PROJECT_ID_REQUIRED';
  end if;

  if p_date_from is null or p_date_to is null or p_date_from >= p_date_to then
    raise exception 'ERR_RANGE_INVALID';
  end if;

  v_tenant_id := app.current_tenant_id();
  if v_tenant_id is null then
    raise exception 'ERR_NO_TENANT_CONTEXT';
  end if;

  v_is_leader := public.is_project_leader(p_project_id);
  v_is_member := public.is_project_member(p_project_id);

  if not (v_is_leader or v_is_member) then
    raise exception 'ERR_NOT_AUTHORIZED';
  end if;

  -- project info
  select to_jsonb(x)
  into v_project
  from (
    select p.id, p.code, p.name
    from public.projects p
    where p.id = p_project_id
      and p.tenant_id = v_tenant_id
  ) x;

  if v_project is null then
    raise exception 'ERR_PROJECT_NOT_FOUND';
  end if;

  -- people: EMPLOYEEs (members and/or assignments depending on mode)
  with
  members as (
    select
      'EMPLOYEE'::text as kind,
      e.id as row_id,
      (e.first_name || ' ' || e.last_name) as display_name,
      null::text as company_name,
      d.name as department_name,
      null::text as job_title, -- later from employees.job_title
      pm.member_role,
      true as is_member,
      coalesce(pmm.comment, null) as comment
    from public.project_members pm
    join public.employees e on e.id = pm.employee_id and e.tenant_id = pm.tenant_id
    left join public.departments d on d.id = e.department_id
    left join public.project_member_meta pmm
      on pmm.tenant_id = pm.tenant_id and pmm.project_id = pm.project_id and pmm.employee_id = pm.employee_id
    where pm.tenant_id = v_tenant_id
      and pm.project_id = p_project_id
  ),
  emp_assigned_in_range as (
    select distinct
      'EMPLOYEE'::text as kind,
      e.id as row_id,
      (e.first_name || ' ' || e.last_name) as display_name,
      null::text as company_name,
      d.name as department_name,
      null::text as job_title,
      null::text as member_role,
      false as is_member,
      coalesce(pmm.comment, null) as comment
    from public.project_assignments pa
    join public.employees e on e.id = pa.employee_id and e.tenant_id = pa.tenant_id
    left join public.departments d on d.id = e.department_id
    left join public.project_member_meta pmm
      on pmm.tenant_id = pa.tenant_id and pmm.project_id = pa.project_id and pmm.employee_id = pa.employee_id
    where pa.tenant_id = v_tenant_id
      and pa.project_id = p_project_id
      and pa.assignee_kind = 'EMPLOYEE'
      and pa.employee_id is not null
      and daterange(pa.date_from, coalesce(pa.date_to, 'infinity'::date), '[)') &&
          daterange(p_date_from, p_date_to, '[)')
  ),
  externals as (
    select
      'EXTERNAL'::text as kind,
      er.id as row_id,
      er.display_name as display_name,
      er.company_name,
      null::text as department_name,
      er.job_title,
      null::text as member_role,
      false as is_member,
      er.comment
    from public.project_external_resources er
    where er.tenant_id = v_tenant_id
      and er.project_id = p_project_id
      and er.is_active = true
  ),
  external_assigned_in_range as (
    select distinct
      'EXTERNAL'::text as kind,
      er.id as row_id,
      er.display_name,
      er.company_name,
      null::text as department_name,
      er.job_title,
      null::text as member_role,
      false as is_member,
      er.comment
    from public.project_assignments pa
    join public.project_external_resources er
      on er.id = pa.external_resource_id
     and er.tenant_id = pa.tenant_id
     and er.project_id = pa.project_id
    where pa.tenant_id = v_tenant_id
      and pa.project_id = p_project_id
      and pa.assignee_kind = 'EXTERNAL'
      and pa.external_resource_id is not null
      and daterange(pa.date_from, coalesce(pa.date_to, 'infinity'::date), '[)') &&
          daterange(p_date_from, p_date_to, '[)')
  ),
  people_union as (
    select * from members
    where p_mode in ('ACTIVE','ALL_MEMBERS')
    union
    select * from emp_assigned_in_range
    where p_mode in ('ACTIVE','ALL_ASSIGNMENTS')
    union
    select * from externals
    where p_mode = 'ACTIVE'
    union
    select * from external_assigned_in_range
    where p_mode = 'ALL_ASSIGNMENTS'
  ),
  people_dedup as (
    select
      kind,
      row_id,
      max(display_name) as display_name,
      max(company_name) as company_name,
      max(department_name) as department_name,
      max(job_title) as job_title,
      max(member_role) as member_role,
      bool_or(is_member) as is_member,
      max(comment) as comment
    from people_union
    group by kind, row_id
  )
  select coalesce(jsonb_agg(to_jsonb(p) order by p.kind, p.display_name), '[]'::jsonb)
  into v_people
  from (
    select *
    from people_dedup
  ) p;

  -- entries: only EMPLOYEE rows in people, for range
  with emp_ids as (
    select (p->>'row_id')::uuid as employee_id
    from jsonb_array_elements(v_people) p
    where p->>'kind' = 'EMPLOYEE'
  )
  select coalesce(jsonb_agg(to_jsonb(x) order by x.work_date, x.employee_id), '[]'::jsonb)
  into v_entries
  from (
    select
      pe.work_date,
      pe.employee_id,
      pe.type_kind,
      pe.system_type_id,
      pe.custom_type_id,
      pe.project_id,
      pe.note
    from public.planning_entries pe
    join emp_ids e on e.employee_id = pe.employee_id
    where pe.tenant_id = v_tenant_id
      and pe.work_date >= p_date_from
      and pe.work_date <  p_date_to
  ) x;

  return jsonb_build_object(
    'project', v_project,
    'people', v_people,
    'entries', v_entries
  );
end;
$rpc$;

grant execute on function public.project_calendar_fetch(uuid, date, date, text) to authenticated;

commit;
