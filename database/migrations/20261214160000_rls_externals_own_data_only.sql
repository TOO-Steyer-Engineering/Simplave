-- Externe und reine Zeiterfassungs-Benutzer (ohne jede Rolle im Mandanten) sehen über die
-- Datenbank-Schnittstelle nur noch ihre eigenen Daten.
--
-- Bisher galten mehrere Lese-/Schreibregeln für jeden angemeldeten Benutzer im Mandanten:
--   - projects: alle Projekte lesbar (projects_tenant_member_read),
--   - hr_core_work_sessions / _segments: Zeiten aller Kollegen lesen und ändern
--     (*_own_or_tenant_*),
--   - hr_core_employees: alle Mitarbeiter lesbar, inklusive sensibler Spalten.
-- Die Oberfläche zeigt das nicht, gezielte Abfragen über /api/database/rest/v1 aber schon.
--
-- Neue Regel: Wer mindestens eine Rolle im Mandanten hat, liest und arbeitet wie bisher.
-- Wer keine Rolle hat (z. B. externer Mitarbeiter nur mit Zeiterfassung), sieht nur sich
-- selbst, seine eigenen Zeiten und die Projekte, in denen er Mitglied ist.
--
-- Idempotent.

begin;

create or replace function public.has_any_tenant_role()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = auth.uid()
      and ur.tenant_id = public.current_tenant_id()
  );
$$;

revoke all on function public.has_any_tenant_role() from public;
grant execute on function public.has_any_tenant_role() to authenticated;

-- Eigene Mitarbeiter-ID(s) des angemeldeten Benutzers, ohne Rekursion über RLS.
create or replace function public.my_employee_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select e.id from public.hr_core_employees e where e.user_id = auth.uid();
$$;

revoke all on function public.my_employee_ids() from public;
grant execute on function public.my_employee_ids() to authenticated;

-- Projekte, in denen der angemeldete Benutzer Mitglied ist (an RLS von project_members vorbei).
create or replace function public.my_member_project_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.project_id
  from public.project_members m
  join public.hr_core_employees e on e.id = m.employee_id
  where e.user_id = auth.uid();
$$;

revoke all on function public.my_member_project_ids() from public;
grant execute on function public.my_member_project_ids() to authenticated;

-- ── Projekte: mit Rolle alle im Mandanten, ohne Rolle nur Mitgliedsprojekte

drop policy if exists projects_tenant_member_read on public.projects;
create policy projects_tenant_member_read on public.projects
  for select to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (
      public.has_any_tenant_role()
      or id in (select public.my_member_project_ids())
    )
  );

-- ── Mitarbeiter: mit Rolle alle im Mandanten (Namen werden vielerorts gebraucht), ohne Rolle nur sich selbst

drop policy if exists hr_core_employees_tenant_read on public.hr_core_employees;
create policy hr_core_employees_tenant_read on public.hr_core_employees
  for select to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and (public.has_any_tenant_role() or user_id = auth.uid())
  );

-- ── Zeiten: eigene immer, fremde nur mit Rolle im Mandanten

drop policy if exists hr_work_sessions_own_or_tenant_select on public.hr_core_work_sessions;
create policy hr_work_sessions_own_or_tenant_select on public.hr_core_work_sessions
  for select
  using (
    employee_id in (select public.my_employee_ids())
    or (tenant_id = public.current_tenant_id() and public.has_any_tenant_role())
  );

drop policy if exists hr_work_sessions_own_or_tenant_insert on public.hr_core_work_sessions;
create policy hr_work_sessions_own_or_tenant_insert on public.hr_core_work_sessions
  for insert
  with check (
    employee_id in (select public.my_employee_ids())
    or (tenant_id = public.current_tenant_id() and public.has_any_tenant_role())
  );

drop policy if exists hr_work_sessions_own_or_tenant_update on public.hr_core_work_sessions;
create policy hr_work_sessions_own_or_tenant_update on public.hr_core_work_sessions
  for update
  using (
    employee_id in (select public.my_employee_ids())
    or (tenant_id = public.current_tenant_id() and public.has_any_tenant_role())
  );

drop policy if exists hr_work_segments_own_or_tenant_select on public.hr_core_work_session_segments;
create policy hr_work_segments_own_or_tenant_select on public.hr_core_work_session_segments
  for select
  using (
    employee_id in (select public.my_employee_ids())
    or (tenant_id = public.current_tenant_id() and public.has_any_tenant_role())
  );

drop policy if exists hr_work_segments_own_or_tenant_insert on public.hr_core_work_session_segments;
create policy hr_work_segments_own_or_tenant_insert on public.hr_core_work_session_segments
  for insert
  with check (
    employee_id in (select public.my_employee_ids())
    or (tenant_id = public.current_tenant_id() and public.has_any_tenant_role())
  );

drop policy if exists hr_work_segments_own_or_tenant_update on public.hr_core_work_session_segments;
create policy hr_work_segments_own_or_tenant_update on public.hr_core_work_session_segments
  for update
  using (
    employee_id in (select public.my_employee_ids())
    or (tenant_id = public.current_tenant_id() and public.has_any_tenant_role())
  );

commit;
