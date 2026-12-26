-- notes.folder_links + entity_type 'task' auf note_links und folder_links.
-- Idempotent. task.entity_id = public.tenant_tasks.id.

begin;

do $$
declare
  c_name text;
begin
  select con.conname into c_name
  from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
  where nsp.nspname = 'notes'
    and rel.relname = 'note_links'
    and con.contype = 'c'
    and pg_get_constraintdef(con.oid) ilike '%entity_type%';

  if c_name is not null then
    execute format('alter table notes.note_links drop constraint %I', c_name);
  end if;
end $$;

alter table notes.note_links
  add constraint note_links_entity_type_check
  check (entity_type in (
    'invoice', 'offer', 'order', 'project', 'employee',
    'vendor', 'customer', 'legal_entity', 'site', 'mail_message',
    'site_log', 'task'
  ));

comment on column notes.note_links.entity_type is
  'ERP-/Mail-Zieltyp; site_log = projects.projects.id (Bautagebuch); task = tenant_tasks.id';

create table if not exists notes.folder_links (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null default public.current_tenant_id()
                references public.tenants(id) on delete cascade,
  folder_id   uuid not null references notes.folders(id) on delete cascade,
  entity_type text not null check (entity_type in (
                'invoice', 'offer', 'order', 'project', 'employee',
                'vendor', 'customer', 'legal_entity', 'site', 'mail_message',
                'site_log', 'task')),
  entity_id   uuid not null,
  created_at  timestamptz not null default now(),
  created_by  uuid
);

create unique index if not exists uq_notes_folder_links
  on notes.folder_links (folder_id, entity_type, entity_id);
create index if not exists idx_notes_folder_links_entity
  on notes.folder_links (tenant_id, entity_type, entity_id);

comment on column notes.folder_links.entity_type is
  'Gleicher Zielkatalog wie notes.note_links; keine Vererbung auf Notizen im Ordner';

alter table notes.folder_links enable row level security;

drop policy if exists notes_folder_links_select on notes.folder_links;
create policy notes_folder_links_select on notes.folder_links
  for select to authenticated
  using (tenant_id = public.current_tenant_id()
         and notes.folder_permission(folder_id) <> 'none');

drop policy if exists notes_folder_links_write on notes.folder_links;
create policy notes_folder_links_write on notes.folder_links
  for all to authenticated
  using (tenant_id = public.current_tenant_id()
         and notes.folder_permission(folder_id) = 'write')
  with check (tenant_id = public.current_tenant_id()
              and notes.folder_permission(folder_id) = 'write');

grant select, insert, update, delete on notes.folder_links to authenticated;

commit;
