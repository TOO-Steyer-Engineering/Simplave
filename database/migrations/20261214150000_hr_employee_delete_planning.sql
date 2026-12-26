-- Mitarbeiter löschen scheiterte an planning_people_employee_fk (ON DELETE RESTRICT):
-- jeder Mitarbeiter hat automatisch eine Zeile in der Einsatzplanung (planning_people).
-- Vor dem Löschen: Planungsperson ohne Einträge entfernen; mit Einträgen als inaktive
-- externe Person behalten, damit die Planungshistorie nicht ins Leere zeigt.

create or replace function public.hr_employee_release_planning_person()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Personen mit Planungseinträgen oder Notizen: Historie behalten, Bezug zum Mitarbeiter lösen.
  update public.planning_people pp
     set kind = 'EXTERNAL'::public.planning_person_kind,
         employee_id = null,
         external_label = coalesce(nullif(btrim(pp.display_name), ''), 'Ehemaliger Mitarbeiter'),
         is_active = false,
         updated_at = now()
   where pp.employee_id = old.id
     and (
       exists (select 1 from public.planning_entries e where e.person_id = pp.id)
       or exists (select 1 from public.planning_person_notes n where n.person_id = pp.id)
     );

  -- Alle übrigen (nur automatisch angelegt) entfernen.
  delete from public.planning_people pp where pp.employee_id = old.id;

  return old;
end;
$$;

drop trigger if exists hr_employee_release_planning_person on public.hr_core_employees;
create trigger hr_employee_release_planning_person
  before delete on public.hr_core_employees
  for each row execute function public.hr_employee_release_planning_person();
