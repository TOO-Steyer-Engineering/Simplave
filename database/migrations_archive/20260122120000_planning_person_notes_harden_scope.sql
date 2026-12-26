begin;

update public.planning_person_notes
set note_scope = 'type:__ALL__::proj:__ALL__'
where note_scope = 'global';

alter table public.planning_person_notes
  alter column note_scope drop default;

alter table public.planning_person_notes
  alter column note_scope set not null;

do $$
begin
  if exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'i'
      and c.relname = 'planning_person_notes_uniq'
  ) then
    execute 'drop index public.planning_person_notes_uniq';
  end if;
end
$$;

create unique index if not exists planning_person_notes_uq
on public.planning_person_notes (tenant_id, project_id, note_scope, person_kind, person_id);

commit;
