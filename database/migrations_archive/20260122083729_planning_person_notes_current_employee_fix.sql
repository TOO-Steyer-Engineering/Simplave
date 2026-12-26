create or replace function public.current_employee_id()
returns uuid
language plpgsql
stable
as $$
declare
  prof_email text;
  eid uuid;
begin
  -- Profile email (profiles.id == auth.uid())
  select p.email
    into prof_email
  from public.profiles p
  where p.tenant_id = public.current_tenant_id()
    and p.id = auth.uid()
  limit 1;

  -- 1) Preferred: employees.user_id == auth.uid()
  select e.id
    into eid
  from public.employees e
  where e.tenant_id = public.current_tenant_id()
    and e.user_id = auth.uid()
  limit 1;

  if eid is not null then
    return eid;
  end if;

  -- 2) Fallback: match by email (work_email first, then email)
  if prof_email is null then
    return null;
  end if;

  select e.id
    into eid
  from public.employees e
  where e.tenant_id = public.current_tenant_id()
    and (
      (e.work_email is not null and lower(e.work_email) = lower(prof_email))
      or
      (e.email is not null and lower(e.email) = lower(prof_email))
    )
  limit 1;

  return eid;
end;
$$;

create or replace function public.is_project_member(p_project_id uuid)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.project_members pm
    where pm.tenant_id = public.current_tenant_id()
      and pm.project_id = p_project_id
      and pm.employee_id = public.current_employee_id()
  );
$$;

grant execute on function public.current_employee_id() to authenticated;
grant execute on function public.is_project_member(uuid) to authenticated;
