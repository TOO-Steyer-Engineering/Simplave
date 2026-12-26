-- Baustelle Schritt 3 (Inhaber, Oktober 2026): Plan, Räume und Gewerke.
-- Ein Raum ist die Gruppe der Abschnitte mit gleicher Bezeichnung auf Plan und Seite;
-- je Gewerk ein Abschnitt mit eigenen Phasen. Einträge und Aufgaben bekommen einen Bezug
-- auf Raum (Abschnitt) und Stelle im Plan. Räume einrichten nur mit "Pläne verwalten".

alter table public.project_plan_sections
  add column if not exists contractor_name text;

alter table public.project_site_log_entries
  add column if not exists plan_section_id uuid references public.project_plan_sections(id) on delete set null,
  add column if not exists plan_pin jsonb;

alter table public.tenant_tasks
  add column if not exists plan_section_id uuid references public.project_plan_sections(id) on delete set null,
  add column if not exists plan_pin jsonb;

create index if not exists project_site_log_entries_plan_section_idx
  on public.project_site_log_entries (plan_section_id) where plan_section_id is not null;
create index if not exists tenant_tasks_plan_section_idx
  on public.tenant_tasks (plan_section_id) where plan_section_id is not null;

-- Räume zeichnen und ändern: Recht "Pläne verwalten" (vorher Projektkonfiguration).
drop policy if exists plan_sections_write on public.project_plan_sections;
create policy plan_sections_write on public.project_plan_sections
  for all
  using (
    tenant_id = public.current_tenant_id()
    and exists (
      select 1 from public.project_plans pl
      where pl.id = project_plan_sections.plan_id
        and public.can_access_project_capability(pl.project_id, 'plan.manage')
    )
  )
  with check (
    tenant_id = public.current_tenant_id()
    and exists (
      select 1 from public.project_plans pl
      where pl.id = project_plan_sections.plan_id
        and public.can_access_project_capability(pl.project_id, 'plan.manage')
    )
  );
