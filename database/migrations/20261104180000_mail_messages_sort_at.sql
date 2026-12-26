-- Mail-Listen nach Datum sortieren, auch gesendete Mails (November 2026)
-- File: 20261104180000_mail_messages_sort_at.sql
--
-- Der Mail-Dienst speichert bei ausgehenden Mails nur sent_at, received_at bleibt leer. Die
-- Listen sortierten nach received_at (NULLS LAST): im Ordner Gesendet standen eigene Mails
-- deshalb hinter allen anderen und in der Reihenfolge des Abgleichs statt nach Datum.
-- sort_at = received_at, sonst sent_at, sonst created_at; die Listen sortieren danach.
--
-- Idempotent.

alter table mail.email_messages
  add column if not exists sort_at timestamptz
  generated always as (coalesce(received_at, sent_at, created_at)) stored;

create index if not exists idx_mail_messages_folder_sort
  on mail.email_messages using btree (folder_id, sort_at desc);
create index if not exists idx_mail_messages_tenant_sort
  on mail.email_messages using btree (tenant_id, sort_at desc);

notify pgrst, 'reload schema';
