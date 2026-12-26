-- Zeiterfassung: Mitarbeiter ohne Projektrechte buchen nur auf Projekte, in denen sie Mitglied sind.
--
-- Bisher listete die Zeiterfassung alle aktiven Projekte des Mandanten. Für externe Mitarbeiter
-- (z. B. nur Stunden auf ein Projekt) soll die Projektmitgliedschaft (public.project_members)
-- festlegen, worauf gebucht werden darf. Wer projects.read oder hr.write hat, bucht weiter frei.

create or replace function public.hr_bookable_projects()
returns table (id uuid, code text, name text, finance_customer_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.code, p.name, p.finance_customer_id
  from public.projects p
  where p.tenant_id = public.current_tenant_id()
    and p.status = 'ACTIVE'
    and (
      public.has_permission('projects.read')
      or public.has_permission('hr.write')
      or exists (
        select 1
        from public.project_members m
        join public.hr_core_employees e on e.id = m.employee_id
        where m.project_id = p.id
          and e.user_id = auth.uid()
      )
    )
  order by p.name;
$$;

revoke all on function public.hr_bookable_projects() from public;
grant execute on function public.hr_bookable_projects() to authenticated;

-- Dieselbe Regel in der Datenbank: Projektbuchungen nur auf Mitgliedsprojekte, sofern der
-- Aufrufer keine Projekt- oder Personalrechte hat. Bestehende Buchungen bleiben unberührt;
-- geprüft wird nur, wenn ein Projekt neu gesetzt oder geändert wird.
create or replace function public.hr_segment_project_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.project_id is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.project_id is not distinct from old.project_id then
    return new;
  end if;
  -- Systemjobs ohne angemeldeten Benutzer
  if auth.uid() is null then
    return new;
  end if;
  if public.has_permission('projects.read') or public.has_permission('hr.write') then
    return new;
  end if;
  if exists (
    select 1
    from public.project_members m
    where m.project_id = new.project_id
      and m.employee_id = new.employee_id
  ) then
    return new;
  end if;
  raise exception 'PROJECT_NOT_ASSIGNED' using errcode = 'P0001';
end;
$$;

drop trigger if exists hr_segment_project_guard on public.hr_core_work_session_segments;
create trigger hr_segment_project_guard
  before insert or update of project_id on public.hr_core_work_session_segments
  for each row execute function public.hr_segment_project_guard();
