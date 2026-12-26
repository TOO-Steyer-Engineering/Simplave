-- Umsatzsteuer je Land (Befund B-16, Oktober 2026)
-- File: 20261020130000_tax_profiles_per_country.sql
--
-- Steuerprofile je Land (finance_plus.tax_profiles/tax_rates) gab es schon, aber nur
-- mit Finance+ lesbar und von keinem Beleg benutzt: Positionen hatten keinen Satz,
-- jede Rechnung lief mit 0 %. Jetzt:
--   - Profile und Sätze für alle Finanz-Rollen lesbar (ohne Finance+), schreiben mit
--     finance.manage oder als Admin; Einstellungen → Finanzen → Steuern.
--   - Profil: Schalter Kleinunternehmer mit Pflichthinweis; ein Profil je Land und Firma.
--   - Satz: Standard-Kennzeichen, Steuerkategorie (UNTDID 5305, für E-Rechnung und
--     Vorschlag Reverse Charge/Ausfuhr), Hinweistext für die Rechnung, Reihenfolge.
--   - Positionen in Angebot, Auftrag und Rechnung speichern Satz, Kategorie und Steuer
--     als Momentaufnahme; spätere Satzänderungen ändern keine Belege.
--   - Belegkopf: tax_note (Hinweise für den Druck, z. B. § 19 UStG, Reverse Charge).
--   - Länderliste um die übrigen EU-Länder, Kasachstan und Nachbarn ergänzt.
--
-- Idempotent.

begin;

-- ── Länder

insert into core.countries (code, name) values
  ('BG', 'Bulgarien'), ('CY', 'Zypern'), ('EE', 'Estland'), ('GR', 'Griechenland'),
  ('LT', 'Litauen'), ('LV', 'Lettland'), ('MT', 'Malta'), ('RO', 'Rumänien'),
  ('KZ', 'Kasachstan'), ('RU', 'Russland'), ('UZ', 'Usbekistan'), ('KG', 'Kirgisistan'),
  ('UA', 'Ukraine'), ('TR', 'Türkei'), ('BY', 'Belarus'), ('GE', 'Georgien'), ('AM', 'Armenien')
on conflict (code) do nothing;

-- ── Profile

alter table finance_plus.tax_profiles add column if not exists small_business boolean not null default false;
alter table finance_plus.tax_profiles add column if not exists small_business_note text;
create unique index if not exists tax_profiles_tenant_country_uq
  on finance_plus.tax_profiles (tenant_id, country_code);

-- ── Sätze

alter table finance_plus.tax_rates add column if not exists category_code text not null default 'S';
alter table finance_plus.tax_rates add column if not exists invoice_note text;
alter table finance_plus.tax_rates add column if not exists is_default boolean not null default false;
alter table finance_plus.tax_rates add column if not exists sort_order integer not null default 0;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'tax_rates_category_code_check') then
    alter table finance_plus.tax_rates add constraint tax_rates_category_code_check
      check (category_code in ('S', 'AA', 'E', 'AE', 'K', 'G', 'O', 'Z', 'L', 'M'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'tax_rates_rate_bp_check') then
    alter table finance_plus.tax_rates add constraint tax_rates_rate_bp_check
      check (rate_bp between 0 and 10000);
  end if;
end;
$$;
create unique index if not exists tax_rates_one_default_per_profile
  on finance_plus.tax_rates (tax_profile_id) where is_default;

-- ── Positionen: Satz als Momentaufnahme

alter table finance.order_items add column if not exists tax_rate_id uuid;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'order_items_tax_rate_id_fk') then
    alter table finance.order_items add constraint order_items_tax_rate_id_fk
      foreign key (tax_rate_id) references finance_plus.tax_rates(id) on delete set null;
  end if;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['invoice_items', 'offer_items', 'order_items'] loop
    execute format('alter table finance.%I add column if not exists tax_rate_bps integer not null default 0', t);
    execute format('alter table finance.%I add column if not exists tax_category_code text', t);
    execute format('alter table finance.%I add column if not exists tax_minor bigint not null default 0', t);
  end loop;
  foreach t in array array['invoices', 'offers', 'orders'] loop
    execute format('alter table finance.%I add column if not exists tax_note text', t);
  end loop;
end;
$$;

-- ── Rechte: ohne Finance+, schreiben nur mit finance.manage oder als Admin

drop policy if exists tax_profiles_read on finance_plus.tax_profiles;
drop policy if exists tax_profiles_write on finance_plus.tax_profiles;
drop policy if exists tax_rates_read on finance_plus.tax_rates;
drop policy if exists tax_rates_write on finance_plus.tax_rates;

create policy tax_profiles_read on finance_plus.tax_profiles
  for select to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role());
create policy tax_profiles_write on finance_plus.tax_profiles
  for all to authenticated
  using (tenant_id = public.current_tenant_id() and (public.has_permission('finance.manage') or public.has_plus_admin()))
  with check (tenant_id = public.current_tenant_id() and (public.has_permission('finance.manage') or public.has_plus_admin()));
create policy tax_rates_read on finance_plus.tax_rates
  for select to authenticated
  using (tenant_id = public.current_tenant_id() and public.has_finance_role());
create policy tax_rates_write on finance_plus.tax_rates
  for all to authenticated
  using (tenant_id = public.current_tenant_id() and (public.has_permission('finance.manage') or public.has_plus_admin()))
  with check (tenant_id = public.current_tenant_id() and (public.has_permission('finance.manage') or public.has_plus_admin()));

revoke all on finance_plus.tax_profiles, finance_plus.tax_rates from anon;

-- ── Festschreibung: Steuerhinweis gehört zu den gedruckten Angaben

create or replace function finance.trg_invoice_header_frozen()
returns trigger
language plpgsql
as $$
begin
  if old.status = 'draft' or current_setting('finance.allow_frozen_edit', true) = 'on' then
    return new;
  end if;
  if new.status = 'draft' then
    raise exception 'invoice_not_editable: ausgestellte Rechnung kann nicht zurück in den Entwurf' using errcode = '55000';
  end if;
  if new.tenant_id is distinct from old.tenant_id
     or new.invoice_number is distinct from old.invoice_number
     or new.customer_id is distinct from old.customer_id
     or new.order_id is distinct from old.order_id
     or new.site_id is distinct from old.site_id
     or new.invoice_date is distinct from old.invoice_date
     or new.due_date is distinct from old.due_date
     or new.language_code is distinct from old.language_code
     or new.currency_code is distinct from old.currency_code
     or new.subject is distinct from old.subject
     or new.total_net_minor is distinct from old.total_net_minor
     or new.total_tax_minor is distinct from old.total_tax_minor
     or new.total_gross_minor is distinct from old.total_gross_minor
     or new.rounding_delta_minor is distinct from old.rounding_delta_minor
     or new.tax_profile_id is distinct from old.tax_profile_id
     or new.tax_note is distinct from old.tax_note
     or new.legal_entity_id is distinct from old.legal_entity_id
     or new.replaces_invoice_id is distinct from old.replaces_invoice_id
     or (old.customer_snapshot is not null and new.customer_snapshot is distinct from old.customer_snapshot)
     or (old.issuer_snapshot is not null and new.issuer_snapshot is distinct from old.issuer_snapshot)
     or (old.payment_terms_snapshot is not null and new.payment_terms_snapshot is distinct from old.payment_terms_snapshot)
  then
    raise exception 'invoice_not_editable: Rechnung % (Status %) ist ausgestellt; Korrektur per Gutschrift.',
      old.invoice_number, old.status using errcode = '55000';
  end if;
  return new;
end;
$$;

commit;

notify pgrst, 'reload schema';
