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

  dept_col text;
  company_col text;
  job_col text;
  comment_col text;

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

  -- Pick best matching columns from planning_people (schema-safe across iterations)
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
  from unnest(array['job_title','job_title_label','job_label','position_label','position_name']) with ordinality as p(col, ord)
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

  dept_expr := case when dept_col is null then 'null::text' else format('p.%I', dept_col) end;
  company_expr := case when company_col is null then 'null::text' else format('p.%I', company_col) end;
  job_expr := case when job_col is null then 'null::text' else format('p.%I', job_col) end;
  comment_expr := case when comment_col is null then 'null::text' else format('p.%I', comment_col) end;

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
    and pe.project_id = $2
    and (
      $6 is null
      or pe.system_type_id = (select id from sys)
    )
),
people as (
  select
    p.kind,
    coalesce(p.employee_id, p.id)::text as row_id,
    p.display_name,
    %s as department_name,
    %s as company_name,
    %s as job_title,
    p.is_member,
    p.member_role,
    %s as comment
  from public.planning_people p
  where p.tenant_id = $1
    and ($5 = 'ALL' or p.is_active = true)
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
$q$, dept_expr, company_expr, job_expr, comment_expr);

  execute sql
    into v_payload
    using v_tenant_id, p_project_id, p_date_from, p_date_to, p_people_filter, p_system_code;

  return v_payload;
end;
$$;

grant execute on function public.project_calendar_fetch(uuid,date,date,text,text) to authenticated;
