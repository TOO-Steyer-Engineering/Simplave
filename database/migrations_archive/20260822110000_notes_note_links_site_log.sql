-- notes.note_links: Bautagebuch eines Projekts als Verknuepfungsziel.
-- entity_id = projects.projects.id; die Route oeffnet /dashboard/projects/{id}/site-log.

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
    'site_log'
  ));

comment on column notes.note_links.entity_type is
  'ERP-/Mail-Zieltyp; site_log verweist auf projects.projects.id (Bautagebuch des Projekts)';
