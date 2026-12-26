-- ============================================================
-- Phase 5 / Step 2.1 (FIX 2)
-- Kalender: Rollen- & Projektberechtigungen
--
-- Wichtig:
-- - roles identifier column in this project: roles.name
-- - project_members kann zum Zeitpunkt dieser Migration noch nicht existieren
--   -> daher PL/pgSQL + to_regclass() Check
-- ============================================================

-- Prüft, ob der aktuelle User Admin / HR / Office ist
create or replace function public.is_calendar_admin()
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = auth.uid()
      and r.name in ('admin', 'hr', 'office')
  );
$$;

-- Prüft, ob der aktuelle User Project Lead / Site Manager
-- im angegebenen Projekt ist.
-- Falls project_members noch nicht existiert, wird FALSE zurückgegeben.
create or replace function public.can_edit_project(p_project_id uuid)
returns boolean
language plpgsql
stable
as $$
declare
  result boolean;
begin
  -- table not present yet (migration order) -> no project edit rights
  if to_regclass('public.project_members') is null then
    return false;
  end if;

  select exists (
    select 1
    from public.project_members pm
    join public.user_roles ur on ur.user_id = auth.uid()
    join public.roles r on r.id = ur.role_id
    where pm.project_id = p_project_id
      and pm.user_id = auth.uid()
      and r.name in ('project_lead', 'site_manager')
  )
  into result;

  return result;
end;
$$;
