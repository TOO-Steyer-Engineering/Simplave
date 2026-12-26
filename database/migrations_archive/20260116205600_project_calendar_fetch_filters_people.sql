drop function if exists public.project_calendar_fetch(uuid, date, date, text);
drop function if exists public.project_calendar_fetch(uuid, date, date, text, text);

create function public.project_calendar_fetch(
  p_project_id uuid,
  p_date_from date,
  p_date_to date,
  p_people_filter text,
  p_system_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid := public.current_tenant_id();

  kind_col text;
  employee_id_col text;
  display_name_col text;
  is_active_col text;
  is_member_col text;
  member_role_col text;
  dept_col text;
  company_col text;
  job_col text;
  comment_col text;

  kind_expr text;
  employee_id_expr text;
  row_id_expr text;
  display_name_expr text;
  is_active_expr text;
  is_member_expr text;
  member_role_expr text;
  dept_expr text;
  company_expr text;
  job_expr text;
  comment_expr text;

  sql text;
  v_payload jsonb;
begin
  if v_tenant_id is null then
    raise exception 'ERR_TENANT_REQUIRED' using errcode = 'P0001';
  end if;

  -- Resolve best-matching columns on planning_people
  select p.col into kind_col
  from unnest(array['kind','person_kind','resource_kind']) with ordinality as p(col, ord)
  join information_schema.columns c
    on c.table_schema='public' and c.table_name='planning_people' and c.column_name=p.col
  order by p.ord
  limit 1;

  select p.col into employee_id_col
  from unnest(array['employee_id']) with ordinality as p(col, ord)
  join information_schema.columns c
    on c.table_schema='public' and c.table_name='planning_people' and c.column_name=p.col
  order by p.ord
  limit 1;

  select p.col into display_name_col
  from unnest(array['display_name','name','label']) with ordinality as p(col, ord)
  join information_schema.columns c
    on c.table_schema='public' and c.table_name='planning_people' and c.column_name=p.col
  order by p.ord
  limit 1;

  select p.col into is_active_col
  from unnest(array['is_active','active']) with ordinality as p(col, ord)
  join information_schema.columns c
    on c.table_schema='public' and c.table_name='planning_people' and c.column_name=p.col
  order by p.ord
  limit 1;

  select p.col into is_member_col
  from unnest(array['is_member','is_project_member','is_assigned','is_in_project']) with ordinality as p(col, ord)
  join information_schema.columns c
    on c.table_schema='public' and c.table_name='planning_people' and c.column_name=p.col
  order by p.ord
  limit 1;

  select p.col into member_role_col
  from unnest(array['member_role','project_role','role','member_role_label','project_role_label']) with ordinality as p(col, ord)
  join information_schema.columns c
    on c.table_schema='public' and c.table_name='planning_people' and c.column_name=p.col
  order by p.ord
  limit 1;

  select p.col into dept_col
  from unnest(array['department_name','department_label']) with ordinality as p(col, ord)
  join information_schema.columns c
    on c.table_schema='public' and c.table_name='planning_people' and c.column_name=p.col
  order by p.ord
  limit 1;

  select p.col into company_col
  from unnest(array['company_name','company_label']) with ordinality as p(col, ord)
  join information_schema.columns c
    on c.table_schema='public' and c.table_name='planning_people' and c.column_name=p.col
  order by p.ord
  limit 1;

  select p.col into job_col
  from unnest(array['job_title','job_title_label','position_label','position_name']) with ordinality as p(col, ord)
  join information_schema.columns c
    on c.table_schema='public' and c.table_name='planning_people' and c.column_name=p.col
  order by p.ord
  limit 1;

  select p.col into comment_col
  from unnest(array['comment','note','remarks']) with ordinality as p(col, ord)
  join information_schema.columns c
    on c.table_schema='public' and c.table_name='planning_people' and c.column_name=p.col
  order by p.ord
  limit 1;

  kind_expr := case when kind_col is null then '''EMPLOYEE''::text' else format('p.%I', kind_col) end;
  employee_id_expr := case when employee_id_col is null then 'null::uuid' else format('p.%I', employee_id_col) end;
  row_id_expr := case
    when employee_id_col is null then 'p.id::text'
    else format('coalesce(p.%I::text, p.id::text)', employee_id_col)
  end;
  display_name_expr := case when display_name_col is null then 'null::text' else format('p.%I', display_name_col) end;
  is_active_expr := case when is_active_col is null then 'true' else format('p.%I', is_active_col) end;
  is_member_expr := case when is_member_col is null then 'false' else format('p.%I', is_member_col) end;
  member_role_expr := case when member_role_col is null then 'null::text' else format('p.%I', member_role_col) end;
  dept_expr := case when dept_col is null then 'null::text' else format('p.%I', dept_col) end;
  company_expr := case when company_col is null then 'null::text' else format('p.%I', company_col) end;
  job_expr := case when job_col is null then 'null::text' else format('p.%I', job_col) end;
  comment_expr := case when comment_col is null then 'null::text' else format('p.%I', comment_col) end;

  -- IMPORTANT:
  -- - entries are filtered by project (optional) + type (optional)
  -- - people are filtered by entries ONLY if (project filter OR type filter) is active
  sql := format($q$
with sys as (
  select id
  from public.system_planning_types
  where code = $6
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
  where pe.tenant_id = $1
    and pe.work_date between $3 and $4
    and (
      $2 is null
      or pe.project_id = $2
      or pe.project_id is null
    )
    and (
      $6 is null
      or pe.system_type_id = (select id from sys)
    )
),
filtered_employee_ids as (
  select distinct e.employee_id
  from entries e
  where e.employee_id is not null
),
people as (
  select
    %s as kind,
    %s as row_id,
    %s as display_name,
    %s as department_name,
    %s as company_name,
    %s as job_title,
    %s as is_member,
    %s as member_role,
    %s as comment
  from public.planning_people p
  where p.tenant_id = $1
    and ($5 = 'ALL' or (%s) = true)
    and (
      -- no filters => show all people
      ($2 is null and $6 is null)
      -- filters active => show only people that have at least one matching entry
      or (
        %s is not null
        and (%s) in (select employee_id from filtered_employee_ids)
      )
    )
),
project_row as (
  select jsonb_build_object('id', pr.id, 'code', pr.code, 'name', pr.name) as obj
  from public.projects pr
  where pr.tenant_id = $1
    and pr.id = $2
  limit 1
)
select jsonb_build_object(
  'project', (select obj from project_row),
  'people', (select coalesce(jsonb_agg(to_jsonb(people)), '[]'::jsonb) from people),
  'entries', (select coalesce(jsonb_agg(to_jsonb(entries)), '[]'::jsonb) from entries)
)
$q$,
    kind_expr,
    row_id_expr,
    display_name_expr,
    dept_expr,
    company_expr,
    job_expr,
    is_member_expr,
    member_role_expr,
    comment_expr,
    is_active_expr,
    employee_id_expr,
    employee_id_expr
  );

  execute sql
    into v_payload
    using v_tenant_id, p_project_id, p_date_from, p_date_to, p_people_filter, p_system_code;

  return v_payload;
end;
$$;

grant execute on function public.project_calendar_fetch(uuid,date,date,text,text) to authenticated;
