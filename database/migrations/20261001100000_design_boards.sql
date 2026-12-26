-- Designbook-Boards: Skizzen im Notizbuch, ohne externen Design-Dienst.
-- File: 20261001100000_design_boards.sql
-- Idempotent.

begin;

create table if not exists notes.boards (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null default public.current_tenant_id()
                references public.tenants(id) on delete cascade,
  owner_id    uuid not null references public.profiles(id) on delete restrict,
  title       text not null default '' check (char_length(title) <= 200),
  document    jsonb not null default '{"elements":[],"files":{},"appState":{}}'::jsonb,
  created_at  timestamptz not null default now(),
  created_by  uuid,
  updated_at  timestamptz not null default now(),
  updated_by  uuid,
  deleted_at  timestamptz
);

create index if not exists idx_notes_boards_owner
  on notes.boards (tenant_id, owner_id, updated_at desc)
  where deleted_at is null;

grant select, insert, update on notes.boards to authenticated;

alter table notes.boards enable row level security;

drop policy if exists notes_boards_select on notes.boards;
create policy notes_boards_select on notes.boards
  for select to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and deleted_at is null
    and owner_id = auth.uid()
    and public.has_permission('notes.read')
  );

drop policy if exists notes_boards_insert on notes.boards;
create policy notes_boards_insert on notes.boards
  for insert to authenticated
  with check (
    tenant_id = public.current_tenant_id()
    and owner_id = auth.uid()
    and public.has_permission('notes.write')
  );

drop policy if exists notes_boards_update on notes.boards;
create policy notes_boards_update on notes.boards
  for update to authenticated
  using (
    tenant_id = public.current_tenant_id()
    and owner_id = auth.uid()
    and public.has_permission('notes.write')
  )
  with check (
    tenant_id = public.current_tenant_id()
    and owner_id = auth.uid()
    and public.has_permission('notes.write')
  );

commit;
