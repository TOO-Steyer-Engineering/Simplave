-- -------------------------------------------------------------------
-- Organigramm: Abteilungsbaum (parent) + Abteilungsleitung (head)
-- Neue Spalten sind durch bestehende RLS-Policies abgedeckt.
-- -------------------------------------------------------------------

alter table public.departments
  add column if not exists parent_department_id uuid,
  add column if not exists head_employee_id uuid;

-- Foreign Keys (DO-Block, damit erneutes Anwenden nicht fehlschlägt)
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'departments_parent_department_id_fkey'
  ) then
    alter table public.departments
      add constraint departments_parent_department_id_fkey
      foreign key (parent_department_id) references public.departments(id)
      on delete set null;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'departments_head_employee_id_fkey'
  ) then
    alter table public.departments
      add constraint departments_head_employee_id_fkey
      foreign key (head_employee_id) references public.hr_core_employees(id)
      on delete set null;
  end if;
end $$;

create index if not exists departments_parent_department_id_idx
  on public.departments(parent_department_id);
create index if not exists departments_head_employee_id_idx
  on public.departments(head_employee_id);
