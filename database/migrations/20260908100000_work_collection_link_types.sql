-- Team-Sammlungen: Mail, Kalender, Dateiablage als Verknuepfungstypen
-- File: 20260908100000_work_collection_link_types.sql
--
-- item_id bleibt text: Dateiablage speichert {d,p} JSON, Mail/Kalender UUIDs.
-- Idempotent.

begin;

alter table public.work_collection_items
  drop constraint if exists work_collection_items_item_type_check;

alter table public.work_collection_items
  add constraint work_collection_items_item_type_check
  check (item_type in (
    'note',
    'note_folder',
    'task',
    'project_document',
    'file_folder',
    'file',
    'mail_message',
    'calendar_event'
  ));

commit;
