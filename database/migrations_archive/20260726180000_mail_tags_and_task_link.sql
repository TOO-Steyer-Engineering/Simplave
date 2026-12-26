-- E-Mail-Tags (Outlook-Kategorien) + Aufgaben-Verknuepfung zu E-Mails
-- File: 20260726180000_mail_tags_and_task_link.sql
--
-- 1) mail.email_tags: mandantenweiter Tag-Katalog. Die Zuordnung an der
--    Nachricht liegt weiterhin in mail.email_messages.categories (text[]),
--    die Spalte existiert seit dem Schema-Fundament. Tags werden ueber den
--    Namen zugeordnet — wie Outlook-Kategorien.
-- 2) Standard-Tag "Nachverfolgung" (is_system) je Mandant. Nicht loeschbar.
-- 3) tenant_tasks darf jetzt auf eine E-Mail zeigen (linked_entity_type
--    'mail_message', linked_entity_id = mail.email_messages.id).
--
-- Idempotent.

begin;

-- ─────────────────────────────────────────────────────
-- 1) Tag-Katalog
-- ─────────────────────────────────────────────────────
create table if not exists mail.email_tags (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id()
    references public.tenants(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  color text not null default 'amber'
    check (color in ('amber', 'blue', 'green', 'red', 'purple', 'gray')),
  -- Standard-Tag des Mandanten: immer vorhanden, nicht loeschbar
  is_system boolean not null default false,
  sort_order int not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table mail.email_tags is
  'Mandantenweiter Tag-Katalog fuer E-Mails. Zuordnung an der Nachricht ueber mail.email_messages.categories (Name).';

create unique index if not exists uq_mail_email_tags_tenant_name
  on mail.email_tags (tenant_id, lower(name));

create index if not exists idx_mail_email_tags_tenant
  on mail.email_tags (tenant_id, sort_order, name);

drop trigger if exists set_updated_at_mail_email_tags on mail.email_tags;
create trigger set_updated_at_mail_email_tags
before update on mail.email_tags
for each row execute function public.set_updated_at();

alter table mail.email_tags enable row level security;

drop policy if exists mail_email_tags_select on mail.email_tags;
create policy mail_email_tags_select on mail.email_tags
  for select to authenticated
  using (tenant_id = public.current_tenant_id());

drop policy if exists mail_email_tags_insert on mail.email_tags;
create policy mail_email_tags_insert on mail.email_tags
  for insert to authenticated
  with check (tenant_id = public.current_tenant_id());

drop policy if exists mail_email_tags_update on mail.email_tags;
create policy mail_email_tags_update on mail.email_tags
  for update to authenticated
  using (tenant_id = public.current_tenant_id())
  with check (tenant_id = public.current_tenant_id());

-- Standard-Tag bleibt bestehen
drop policy if exists mail_email_tags_delete on mail.email_tags;
create policy mail_email_tags_delete on mail.email_tags
  for delete to authenticated
  using (tenant_id = public.current_tenant_id() and is_system = false);

grant select, insert, update, delete on mail.email_tags to authenticated;

-- ─────────────────────────────────────────────────────
-- 2) Standard-Tag je Mandant
-- ─────────────────────────────────────────────────────
insert into mail.email_tags (tenant_id, name, color, is_system, sort_order)
select t.id, 'Nachverfolgung', 'amber', true, 0
  from public.tenants t
on conflict do nothing;

-- Filter "Tag X" laeuft ueber categories @> ARRAY[name]
create index if not exists idx_mail_messages_categories
  on mail.email_messages using gin (categories);

-- ─────────────────────────────────────────────────────
-- 3) Aufgabe -> E-Mail
-- ─────────────────────────────────────────────────────
alter table public.tenant_tasks
  drop constraint if exists tenant_tasks_linked_entity_type_check;

alter table public.tenant_tasks
  add constraint tenant_tasks_linked_entity_type_check
  check (
    linked_entity_type is null
    or linked_entity_type in (
      'general',
      'reminder',
      'operations',
      'it',
      'compliance',
      'project',
      'finance_customer',
      'finance_offer',
      'finance_order',
      'finance_invoice',
      'finance_vendor',
      'hr_employee',
      'mail_message'
    )
  );

commit;
