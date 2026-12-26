-- Beleg per Mail senden: Standardtexte je Belegart und Sprache, gemerkter Versandweg je Person.

alter table public.tenant_settings
  add column if not exists finance_mail_texts jsonb not null default '{}'::jsonb;

comment on column public.tenant_settings.finance_mail_texts is
  'Betreff und Text für Belegmails: {"offer": {"de": {"subject": "...", "body": "..."}}, ...}. Leer = Standardtext der Sprache.';

alter table public.profiles
  add column if not exists finance_send_mode text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_finance_send_mode_check'
  ) then
    alter table public.profiles
      add constraint profiles_finance_send_mode_check
      check (finance_send_mode is null or finance_send_mode in ('simplave', 'external'));
  end if;
end $$;

comment on column public.profiles.finance_send_mode is
  'Gemerkter Weg beim Senden von Belegen: simplave (Mailfenster) oder external (.eml fürs eigene Mailprogramm). Null = jedes Mal fragen.';
