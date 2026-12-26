-- notes.note_links: E-Mail-Nachrichten als Verknuepfungsziel (Design 2026-08-06).
-- entity_id fuer mail_message = mail.email_messages.id (kanonische UUID).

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
    'vendor', 'customer', 'legal_entity', 'site', 'mail_message'
  ));

comment on column notes.note_links.entity_type is
  'ERP-/Mail-Zieltyp; mail_message verweist auf mail.email_messages.id';
