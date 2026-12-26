-- ============================================================
-- Planning: Self-Service-RLS
-- Jeder Mitarbeiter darf SEINE EIGENEN planning_entries sehen und pflegen
-- (anlegen/ändern/löschen), unabhängig von der Rolle. Admin/Office sowie
-- Projektleiter/Bauleiter (projektbezogen) behalten ihre bestehenden Rechte.
-- Ergänzt die Policies aus 20260114090100_planning_entries_project_based_edit_rights.sql.
-- ============================================================

alter table public.planning_entries enable row level security;

drop policy if exists planning_entries_select on public.planning_entries;
drop policy if exists planning_entries_insert on public.planning_entries;
drop policy if exists planning_entries_update on public.planning_entries;
drop policy if exists planning_entries_delete on public.planning_entries;

create policy planning_entries_select
on public.planning_entries
for select
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and (
    public.has_tenant_role(array['admin','office','hr','project_lead','site_manager'])
    or employee_id = public.current_employee_id()
  )
);

create policy planning_entries_insert
on public.planning_entries
for insert
to authenticated
with check (
  tenant_id = public.current_tenant_id()
  and (
    public.has_tenant_role(array['admin','office'])
    or employee_id = public.current_employee_id()
    or (
      public.has_tenant_role(array['project_lead','site_manager'])
      and public.is_project_planning_type(type_id) = true
      and project_id is not null
      and public.is_current_user_project_member(project_id) = true
    )
  )
);

create policy planning_entries_update
on public.planning_entries
for update
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and (
    public.has_tenant_role(array['admin','office'])
    or employee_id = public.current_employee_id()
    or (
      public.has_tenant_role(array['project_lead','site_manager'])
      and public.is_project_planning_type(type_id) = true
      and project_id is not null
      and public.is_current_user_project_member(project_id) = true
    )
  )
)
with check (
  tenant_id = public.current_tenant_id()
  and (
    public.has_tenant_role(array['admin','office'])
    or employee_id = public.current_employee_id()
    or (
      public.has_tenant_role(array['project_lead','site_manager'])
      and public.is_project_planning_type(type_id) = true
      and project_id is not null
      and public.is_current_user_project_member(project_id) = true
    )
  )
);

create policy planning_entries_delete
on public.planning_entries
for delete
to authenticated
using (
  tenant_id = public.current_tenant_id()
  and (
    public.has_tenant_role(array['admin','office'])
    or employee_id = public.current_employee_id()
    or (
      public.has_tenant_role(array['project_lead','site_manager'])
      and public.is_project_planning_type(type_id) = true
      and project_id is not null
      and public.is_current_user_project_member(project_id) = true
    )
  )
);
