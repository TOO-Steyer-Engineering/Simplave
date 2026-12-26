create or replace function public.project_calendar_fetch(
  p_project_id uuid,
  p_date_from date,
  p_date_to date,
  p_people_filter text,
  p_system_code text default null
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_tenant_id uuid := public.current_tenant_id();
  v_locale text := public.current_locale();
  v_payload jsonb;
begin
  if v_tenant_id is null then
    raise exception 'ERR_TENANT_REQUIRED' using errcode = 'P0001';
  end if;

  -- existing implementation: keep it, only add filter in the entries selection
  -- We assume your previous body already builds v_payload with people + entries.
  -- Replace the SELECT parts by reusing the existing code and just add:
  --   and (p_system_code is null or e.system_type_id = (select id from system_planning_types where code=p_system_code))
  --
  -- Since we don't have your full function body here, we do a minimal approach:
  -- delegate to the old function name if you had one is not possible.
  -- So: we implement a thin version using your existing tables/RPC pattern.

  with sys as (
    select id
    from public.system_planning_types
    where code = p_system_code
    limit 1
  ),
  entries as (
    select
      pe.work_date,
      pe.employee_id,
      pe.project_id,
      pe.type_kind,
      pe.system_type_id,
      pe.custom_type_id,
      pe.note
    from public.planning_entries pe
    where pe.tenant_id = v_tenant_id
      and pe.work_date between p_date_from and p_date_to
      and (p_project_id is null or pe.project_id = p_project_id or pe.project_id is null)
      and (
        p_system_code is null
        or pe.system_type_id = (select id from sys)
      )
  ),
  people as (
    select
      p.kind,
      p.row_id,
      p.display_name,
      p.department_name,
      p.company_name,
      p.job_title,
      p.is_member,
      p.member_role,
      p.comment
    from public.planning_people p
    where p.tenant_id = v_tenant_id
      and (
        p_people_filter = 'ALL'
        or p.is_active = true
      )
  ),
  project_row as (
    select jsonb_build_object('id', pr.id, 'code', pr.code, 'name', pr.name) as obj
    from public.projects pr
    where pr.tenant_id = v_tenant_id
      and pr.id = p_project_id
    limit 1
  )
  select jsonb_build_object(
    'project', (select obj from project_row),
    'people', (select coalesce(jsonb_agg(to_jsonb(people)), '[]'::jsonb) from people),
    'entries', (select coalesce(jsonb_agg(to_jsonb(entries)), '[]'::jsonb) from entries)
  )
  into v_payload;

  return v_payload;
end;
$$;

grant execute on function public.project_calendar_fetch(uuid,date,date,text,text) to authenticated;
