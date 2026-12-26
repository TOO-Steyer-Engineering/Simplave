-- Dateiablage (oCIS): Zuordnungstabellen und Modulschalter
-- File: 20260822090000_files_core.sql
--
-- Dateien, Ordner, Versionen, Papierkorb und Freigaben liegen AUSSCHLIESSLICH
-- in oCIS. Hier steht nur, was EasyERP zusaetzlich wissen muss: welcher
-- Unternehmens-Space zu welchem Mandanten gehoert, und welche oCIS-Kennung zu
-- welchem Profil. Letzteres ist ein Zwischenspeicher, keine Quelle -- die
-- Zuordnung liesse sich jederzeit ueber LibreGraph neu ermitteln.
--
-- Idempotent.

begin;

create schema if not exists files;

create table if not exists files.tenant_spaces (
  tenant_id  uuid primary key
               references public.tenants(id) on delete cascade,
  drive_id   text not null check (char_length(drive_id) between 1 and 255),
  created_at timestamptz not null default now()
);

create table if not exists files.user_identities (
  profile_id   uuid primary key
                 references public.profiles(id) on delete cascade,
  tenant_id    uuid not null default public.current_tenant_id()
                 references public.tenants(id) on delete cascade,
  ocis_user_id text not null check (char_length(ocis_user_id) between 1 and 255),
  created_at   timestamptz not null default now()
);

create index if not exists files_user_identities_tenant_idx
  on files.user_identities (tenant_id);

-- oCIS kennt keine Mandanten. Die Trennung existiert nur, weil EasyERP sie zieht,
-- also gehoert die Klammer in die Datenbank und nicht erst in den Code, der diese
-- Zeilen schreibt. Beides waere ohne Eindeutigkeit RLS-unsichtbar: zwei Zeilen mit
-- demselben Wert sind jede fuer sich in ihrem Mandanten regulaer.
--   drive_id doppelt     -> zwei Mandanten schreiben in denselben oCIS-Space
--   ocis_user_id doppelt -> eine Freigabe landet bei der falschen Person
create unique index if not exists files_tenant_spaces_drive_id_key
  on files.tenant_spaces (drive_id);
create unique index if not exists files_user_identities_ocis_user_id_key
  on files.user_identities (ocis_user_id);

-- profile_id und tenant_id muessen zusammengehoeren. Ohne diese Klammer waere eine
-- Zeile mit dem Profil aus Mandant A und der tenant_id von Mandant B zulaessig, und
-- die Lesepolitik unten zeigte sie Mandant B -- die Regel "das Freigabeziel liegt im
-- selben Mandanten" stuetzte sich dann auf eine ungebundene Spalte.
-- public.profiles(id) ist bereits Primaerschluessel; der Index ist damit ohnehin
-- eindeutig und existiert nur, damit der zusammengesetzte Fremdschluessel darauf
-- zeigen kann. Der einspaltige Fremdschluessel aus der Tabellendefinition bleibt
-- daneben stehen, weil "create table if not exists" ihn in bestehenden Datenbanken
-- nicht mehr aendert.
create unique index if not exists profiles_id_tenant_id_key
  on public.profiles (id, tenant_id);

alter table files.user_identities
  drop constraint if exists files_user_identities_profile_tenant_fkey;
alter table files.user_identities
  add constraint files_user_identities_profile_tenant_fkey
  foreign key (profile_id, tenant_id)
  references public.profiles (id, tenant_id) on delete cascade;

alter table files.tenant_spaces  enable row level security;
alter table files.user_identities enable row level security;

-- Lesen nur im eigenen Mandanten. Geschrieben wird ausschliesslich ueber den
-- Service-Role-Client der Bereitstellung -- deshalb bewusst KEINE
-- INSERT/UPDATE/DELETE-Policy fuer authenticated.
drop policy if exists files_tenant_spaces_select on files.tenant_spaces;
create policy files_tenant_spaces_select on files.tenant_spaces
  for select to authenticated
  using (tenant_id = public.current_tenant_id());

drop policy if exists files_user_identities_select on files.user_identities;
create policy files_user_identities_select on files.user_identities
  for select to authenticated
  using (tenant_id = public.current_tenant_id());

-- Lesen laeuft ueber authenticated und wird von den Policies oben begrenzt.
-- Schreiben laeuft ueber service_role, das RLS umgeht -- ohne diese Rechte
-- scheitert die Bereitstellung mit "permission denied for schema files";
-- BYPASSRLS ersetzt das Schemarecht nicht.
-- anon bleibt bewusst aussen vor: das Modul verlangt immer eine Sitzung.
-- Kein delete: der Entwurf kennt keinen Pfad, der hier loescht. Faellt ein
-- Mandant oder ein Profil weg, raeumen die Fremdschluessel-Kaskaden auf.
-- Bewusst KEIN "alter default privileges": das Schema soll keine weiteren
-- Tabellen bekommen, und eine kuenftige braeuchte ihren Grant dort, wo sie
-- angelegt wird -- nicht stillschweigend von hier.
grant usage on schema files to authenticated, service_role;
grant select on files.tenant_spaces, files.user_identities to authenticated;
grant select, insert, update
  on files.tenant_spaces, files.user_identities to service_role;

alter table public.tenant_settings
  add column if not exists files_module_enabled boolean not null default false;

comment on column public.tenant_settings.files_module_enabled
  is 'Dateiablage (oCIS) fuer diesen Mandanten aktiv';

commit;
