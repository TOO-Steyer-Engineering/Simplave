-- Designbook-Boards können einem Projekt gehören.
-- File: 20261004100000_design_board_project.sql
-- Idempotent.

begin;

alter table notes.boards
  add column if not exists project_id uuid references public.projects(id) on delete set null;

create index if not exists idx_notes_boards_project
  on notes.boards (tenant_id, project_id)
  where deleted_at is null and project_id is not null;

commit;
