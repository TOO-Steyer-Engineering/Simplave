-- Virgin-/Produktions-Installationen dürfen keine Demo-/Systemprojekte mehr
-- automatisch anlegen. Früher: Profil-Bootstrap → bootstrap_seed_demo_project_for_tenant
-- → seed_default_projects_for_tenant (ADMIN/INTERN/SALES/PRODUCTION) + DEV-P1.
--
-- system_projects-Katalog und seed_default_projects_for_tenant() bleiben erhalten
-- für expliziten Aufruf (Dev/Admin). Automatik über Bootstrap ist aus.

create or replace function public.bootstrap_seed_demo_project_for_tenant(
  p_tenant uuid,
  p_employee_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Absichtlich leer: keine Projekte beim ersten Login / Profil-Bootstrap.
  return;
end;
$$;

comment on function public.bootstrap_seed_demo_project_for_tenant(uuid, uuid) is
  'No-op since 2026-08-06. Previously seeded DEV-P1 + system default projects on profile bootstrap. Use seed_default_projects_for_tenant() explicitly if needed.';

revoke all on function public.bootstrap_seed_demo_project_for_tenant(uuid, uuid) from public;
