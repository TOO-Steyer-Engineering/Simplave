do $$
begin
  if exists (select 1 from pg_constraint where conname = 'project_members_employee_fk') then
    alter table public.project_members drop constraint project_members_employee_fk;
  end if;

  if exists (select 1 from pg_constraint where conname = 'project_members_project_fk') then
    alter table public.project_members drop constraint project_members_project_fk;
  end if;
end
$$;
