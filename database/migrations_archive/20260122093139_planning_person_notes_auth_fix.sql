create or replace function public.current_employee_id()
returns uuid
language sql
stable
as $$
  select e.id
  from public.employees e
  where e.tenant_id = public.current_tenant_id()
    and e.user_id = auth.uid()
  limit 1
$$;

create or replace function public.is_hr_or_ceo()
returns boolean
language sql
stable
as $$
  select public.has_role_any(array['HR','CEO','ADMIN']);
$$;

grant execute on function public.current_employee_id() to authenticated;
grant execute on function public.is_hr_or_ceo() to authenticated;
