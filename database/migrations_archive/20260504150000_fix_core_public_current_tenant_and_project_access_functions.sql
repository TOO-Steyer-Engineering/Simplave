-- SDFC: Schema-Drift-Korrektur für Kernfunktionen (Health-Scan / db lint).
-- Repo-Beleg: public.profiles hat PK id (= auth.uid()), keine user_id-Spalte in Migrationen.
-- public.project_members: employee_id → public.employees.user_id (kein pm.user_id).

begin;

-- ---------------------------------------------------------------------------
-- public.current_tenant_id()
-- Vorher: Zweig mit p.user_id trotz fehlender Spalte in den Repo-Migrationen (Lint: 42703).
-- Jetzt: Tenant nur über profiles.id = auth.uid() (wie core_init / employees policies pattern).
-- ---------------------------------------------------------------------------
create or replace function public.current_tenant_id()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tenant uuid;
begin
  select p.tenant_id into v_tenant
  from public.profiles p
  where p.id = auth.uid()
  limit 1;

  return v_tenant;
end;
$$;

grant execute on function public.current_tenant_id() to authenticated;

-- app.current_tenant_id bleibt delegierend (20260321183000)
create or replace function app.current_tenant_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select public.current_tenant_id();
$$;

grant execute on function app.current_tenant_id() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- public.can_edit_project(uuid)
-- Vorher: pm.user_id (existiert nicht; Lint: project_members.user_id).
-- Jetzt: gleiche Achse wie can_manage_project (20260225210000): current_employee_id() + pm.member_role.
--        (Kein Join auf public.employees — Tabelle heißt nach HR-Rename hr_core_employees.)
-- ---------------------------------------------------------------------------
create or replace function public.can_edit_project(p_project_id uuid)
returns boolean
language plpgsql
stable
as $$
declare
  result boolean;
begin
  if to_regclass('public.project_members') is null then
    return false;
  end if;

  select exists (
    select 1
    from public.project_members pm
    where pm.project_id = p_project_id
      and pm.tenant_id = public.current_tenant_id()
      and pm.employee_id = public.current_employee_id()
      and pm.member_role in ('project_lead', 'site_manager')
  )
  into result;

  return coalesce(result, false);
end;
$$;

grant execute on function public.can_edit_project(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- public.current_locale()
-- Vorher: dynamischer SQL-Pfad mit profiles.user_id (Spalte in Repo-Migrationen nicht angelegt).
-- Jetzt: locale über profiles.id = auth.uid() (gleiche Identitätsachse wie current_tenant_id).
-- ---------------------------------------------------------------------------
create or replace function public.current_locale()
returns text
language plpgsql
stable
as $$
declare
  loc text;
begin
  select p.locale into loc
  from public.profiles p
  where p.id = auth.uid();

  return coalesce(loc, 'de-AT');
end;
$$;

grant execute on function public.current_locale() to authenticated;

commit;
