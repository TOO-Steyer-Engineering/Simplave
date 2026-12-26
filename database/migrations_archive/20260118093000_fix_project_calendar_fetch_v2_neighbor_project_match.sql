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
        pe.note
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

select pg_notify('pgrst','reload schema');
