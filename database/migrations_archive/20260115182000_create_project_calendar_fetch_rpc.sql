drop function if exists public.project_calendar_fetch(uuid,date,date,text);

create or replace function public.project_calendar_fetch(
  p_project_id uuid,
  p_date_from date,
  p_date_to date,
  p_people_filter text default 'ACTIVE'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant uuid;
begin
  v_tenant := public.current_tenant_id();

  if v_tenant is null then
    raise exception 'ERR_TENANT_REQUIRED';
  end if;

  if p_project_id is null then
    raise exception 'ERR_PROJECT_ID_REQUIRED';
  end if;

  return public.project_calendar_fetch_debug(
    v_tenant,
    p_project_id,
    p_date_from,
    p_date_to,
    p_people_filter
  );
end;
$$;

revoke all on function public.project_calendar_fetch(uuid,date,date,text) from public;
grant execute on function public.project_calendar_fetch(uuid,date,date,text) to authenticated;
