-- Ensure note_scope exists and is usable for scoping notes by filter context
alter table public.planning_person_notes
  add column if not exists note_scope text;

alter table public.planning_person_notes
  alter column note_scope set default 'global';

update public.planning_person_notes
set note_scope = 'global'
where note_scope is null or note_scope = '';

alter table public.planning_person_notes
  alter column note_scope set not null;

-- Rebuild unique constraint to include note_scope
drop index if exists public.planning_person_notes_uniq;

create unique index if not exists planning_person_notes_uniq
  on public.planning_person_notes (tenant_id, project_id, note_scope, person_kind, person_id);
