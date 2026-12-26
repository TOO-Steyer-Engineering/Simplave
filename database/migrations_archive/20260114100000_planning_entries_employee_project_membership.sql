begin;

-- Helper: employee must be member of the project (tenant scoped)
create or replace function public.is_employee_project_member(
  p_project_id uuid,
  p_employee_id uuid
)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.project_members pm
    where pm.tenant_id = public.current_tenant_id()
      and pm.project_id = p_project_id
      and pm.employee_id = p_employee_id
  );
$$;

grant execute on function public.is_employee_project_member(uuid, uuid) to authenticated;

-- INSERT policy (replace)
drop policy if exists planning_entries_insert on public.planning_entries;

create policy planning_entries_insert
on public.planning_entries
for insert
to authenticated
with check (
  tenant_id = public.current_tenant_id()
  and (
    public.has_tenant_role(array['admin','office'])
    or (
      public.has_tenant_role(array['project_lead','site_manager'])
      and public.is_project_planning_type(type_id)
      and project_id is not null
      and public.is_current_user_project_member(project_id)
      and public.is_employee_project_member(project_id, employee_id)
    )
  )
);

-- UPDATE policy (replace)
drop policy if exists planning_entries_update on public.planning_entries;

create policy planning_entries_update
on public.planning_entries
for update
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and (
    public.has_tenant_role(array['admin','office'])
    or (
      public.has_tenant_role(array['project_lead','site_manager'])
      and public.is_project_planning_type(type_id)
      and project_id is not null
      and public.is_current_user_project_member(project_id)
      and public.is_employee_project_member(project_id, employee_id)
    )
  )
)
with check (
  tenant_id = public.current_tenant_id()
  and (
    public.has_tenant_role(array['admin','office'])
    or (
      public.has_tenant_role(array['project_lead','site_manager'])
      and public.is_project_planning_type(type_id)
      and project_id is not null
      and public.is_current_user_project_member(project_id)
      and public.is_employee_project_member(project_id, employee_id)
    )
  )
);

-- DELETE policy (replace)
drop policy if exists planning_entries_delete on public.planning_entries;

create policy planning_entries_delete
on public.planning_entries
for delete
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and (
    public.has_tenant_role(array['admin','office'])
    or (
      public.has_tenant_role(array['project_lead','site_manager'])
      and public.is_project_planning_type(type_id)
      and project_id is not null
      and public.is_current_user_project_member(project_id)
      and public.is_employee_project_member(project_id, employee_id)
    )
  )
);

commit;
