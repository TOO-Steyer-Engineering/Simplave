-- E-Mail-Signatursteuerung — Firmenvorlage + persoenliche Ebene
-- File: 20260726160000_mail_signature_management.sql
--
-- Spec: docs/superpowers/specs/2026-07-26-mail-signatur-steuerung-design.md
-- Plan: docs/superpowers/plans/2026-07-26-mail-signatur-steuerung.md
--
-- Die Firmenvorlage liegt bei den uebrigen Branding-Werten in tenant_settings
-- (dort liegen logo_file_id, logo_url, primary_color schon). Die persoenliche
-- Ebene bekommt eine eigene Tabelle, weil sie pro Benutzer RLS-geschuetzt ist.
--
-- mail.email_accounts.signature_html bleibt unangetastet: postfachbezogen und
-- damit unpassend zum Vorlagenmodell. Bewusst nicht migriert.
--
-- Idempotent.

begin;

alter table public.tenant_settings
  add column if not exists mail_signature_template_html text,
  add column if not exists mail_signature_enabled boolean not null default true;

comment on column public.tenant_settings.mail_signature_template_html is
  'HTML-Vorlage der Firmensignatur mit Platzhaltern wie {{user.name}}, {{company.vatId}}, {{personal.block}}';

comment on column public.tenant_settings.mail_signature_enabled is
  'Schalter fuer die Firmensignatur; false = Composer fuegt keine Signatur ein';

create table if not exists mail.user_signatures (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.current_tenant_id()
    references public.tenants(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  personal_block_html text,
  job_title text,
  department text,
  phone text,
  mobile text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mail_user_signatures_tenant_user_key unique (tenant_id, user_id)
);

comment on table mail.user_signatures is
  'Persoenliche Signatur-Ebene: Zusatzblock und Korrekturfelder. NULL in einem Korrekturfeld heisst: HR-Wert gilt.';

drop trigger if exists set_updated_at_mail_user_signatures on mail.user_signatures;
create trigger set_updated_at_mail_user_signatures
before update on mail.user_signatures
for each row execute function public.set_updated_at();

alter table mail.user_signatures enable row level security;

drop policy if exists mail_user_signatures_select on mail.user_signatures;
create policy mail_user_signatures_select on mail.user_signatures
  for select to authenticated
  using (tenant_id = public.current_tenant_id() and user_id = auth.uid());

drop policy if exists mail_user_signatures_insert on mail.user_signatures;
create policy mail_user_signatures_insert on mail.user_signatures
  for insert to authenticated
  with check (tenant_id = public.current_tenant_id() and user_id = auth.uid());

drop policy if exists mail_user_signatures_update on mail.user_signatures;
create policy mail_user_signatures_update on mail.user_signatures
  for update to authenticated
  using (tenant_id = public.current_tenant_id() and user_id = auth.uid())
  with check (tenant_id = public.current_tenant_id() and user_id = auth.uid());

drop policy if exists mail_user_signatures_delete on mail.user_signatures;
create policy mail_user_signatures_delete on mail.user_signatures
  for delete to authenticated
  using (tenant_id = public.current_tenant_id() and user_id = auth.uid());

grant select, insert, update, delete on mail.user_signatures to authenticated;

commit;
