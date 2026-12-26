-- ============================================================
-- Hotfix
-- Ensure public.set_updated_at_generic() exists + add triggers/FK
-- ============================================================

-- 1) Trigger function (simple, stable)
create or replace function public.set_updated_at_generic()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- 2) Triggers (idempotent)
do $$
begin
  if exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='projects'
  ) then
    if not exists (select 1 from pg_trigger where tgname='set_updated_at_projects') then
      create trigger set_updated_at_projects
        before update on public.projects
        for each row
        execute function public.set_updated_at_generic();
    end if;
  end if;

  if exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='planning_types'
  ) then
    if not exists (select 1 from pg_trigger where tgname='set_updated_at_planning_types') then
      create trigger set_updated_at_planning_types
        before update on public.planning_types
        for each row
        execute function public.set_updated_at_generic();
    end if;
  end if;

  if exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='planning_entries'
  ) then
    if not exists (select 1 from pg_trigger where tgname='set_updated_at_planning_entries') then
      create trigger set_updated_at_planning_entries
        before update on public.planning_entries
        for each row
        execute function public.set_updated_at_generic();
    end if;
  end if;
end $$;

-- 3) FK project_id -> projects.id (idempotent)
do $$
begin
  if exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='planning_entries'
  )
  and exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='projects'
  ) then
    if not exists (select 1 from pg_constraint where conname='planning_entries_project_id_fkey') then
      alter table public.planning_entries
        add constraint planning_entries_project_id_fkey
        foreign key (project_id) references public.projects(id)
        on delete set null;
    end if;
  end if;
end $$;
