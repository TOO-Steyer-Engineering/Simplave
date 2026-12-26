-- ============================================================
-- Phase 5 / Hotfix (v2) - FIXED
-- Fix missing deps + complete planning setup (idempotent)
-- - ensure trigger function public.set_updated_at_generic()
-- (keine verschachtelten $$ / execute-Blöcke mehr)
-- ============================================================

begin;

-- ---------- 0) updated_at trigger function ----------
do $do$
begin
  if not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'set_updated_at_generic'
  ) then
    create function public.set_updated_at_generic()
    returns trigger
    language plpgsql
    as $fn$
    begin
      new.updated_at := now();
      return new;
    end;
    $fn$;
  end if;
end
$do$;

-- ---------- 1) ensure planning tables have updated_at triggers ----------
-- planning_types
do $do$
begin
  if exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'planning_types' and c.relkind = 'r'
  ) then
    if not exists (
      select 1 from pg_trigger
      where tgname = 'set_updated_at_planning_types'
    ) then
      create trigger set_updated_at_planning_types
      before update on public.planning_types
      for each row execute function public.set_updated_at_generic();
    end if;
  end if;
end
$do$;

-- planning_entries
do $do$
begin
  if exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'planning_entries' and c.relkind = 'r'
  ) then
    if not exists (
      select 1 from pg_trigger
      where tgname = 'set_updated_at_planning_entries'
    ) then
      create trigger set_updated_at_planning_entries
      before update on public.planning_entries
      for each row execute function public.set_updated_at_generic();
    end if;
  end if;
end
$do$;

commit;
