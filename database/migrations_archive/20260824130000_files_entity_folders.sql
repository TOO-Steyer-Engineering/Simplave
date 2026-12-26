-- Dateiablage: Zuordnung ERP-Vorgang -> Ordner im Unternehmens-Space
-- File: 20260824130000_files_entity_folders.sql
--
-- Dateien liegen in oCIS unter ERP/{kind}/{folderKey}/. Hier steht nur die
-- stabile Zuordnung, damit eine geaenderte Belegnummer den Pfad nicht
-- verschiebt. Idempotent.

begin;

create table if not exists files.entity_folders (
  tenant_id    uuid not null
                 references public.tenants(id) on delete cascade,
  entity_kind  text not null
                 check (entity_kind in ('offer', 'order', 'invoice', 'expense_receipt')),
  entity_id    uuid not null,
  drive_id     text not null check (char_length(drive_id) between 1 and 255),
  path         text not null check (path like 'ERP/%' and char_length(path) between 5 and 512),
  created_at   timestamptz not null default now(),
  primary key (tenant_id, entity_kind, entity_id)
);

create unique index if not exists files_entity_folders_path_key
  on files.entity_folders (tenant_id, path);

create index if not exists files_entity_folders_tenant_idx
  on files.entity_folders (tenant_id);

alter table files.entity_folders enable row level security;

drop policy if exists files_entity_folders_select on files.entity_folders;
create policy files_entity_folders_select on files.entity_folders
  for select to authenticated
  using (tenant_id = public.current_tenant_id());

grant select on files.entity_folders to authenticated;
grant select, insert, update on files.entity_folders to service_role;

comment on table files.entity_folders is
  'Zuordnung Finanzvorgang zu Ordner im Unternehmens-Space (ERP/...)';

commit;
