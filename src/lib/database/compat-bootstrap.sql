-- =============================================================================
-- EasyERP Supabase-Kompatibilitäts-Bootstrap
-- =============================================================================
-- Stellt das minimale Set an Supabase-spezifischen Schemas, Tabellen, Rollen
-- und Funktionen bereit, das die EasyERP-Migrationen voraussetzen.
--
-- Diese Datei ist idempotent: Sie kann sicher mehrfach ausgeführt werden, und
-- existierende Supabase-Objekte werden nicht überschrieben. Auf einer echten
-- Supabase-Cloud-Datenbank werden keine Veränderungen vorgenommen, weil dort
-- alle relevanten Objekte bereits existieren.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- Rollen
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN NOINHERIT BYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticator') THEN
    CREATE ROLE authenticator NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_admin') THEN
    CREATE ROLE supabase_admin NOLOGIN NOINHERIT;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- auth-Schema
-- -----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS auth;

CREATE TABLE IF NOT EXISTS auth.users (
  instance_id            uuid,
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aud                    varchar(255),
  role                   varchar(255),
  email                  varchar(255) UNIQUE,
  encrypted_password     varchar(255),
  email_confirmed_at     timestamptz,
  invited_at             timestamptz,
  confirmation_token     varchar(255),
  confirmation_sent_at   timestamptz,
  recovery_token         varchar(255),
  recovery_sent_at       timestamptz,
  email_change_token     varchar(255),
  email_change           varchar(255),
  email_change_sent_at   timestamptz,
  last_sign_in_at        timestamptz,
  raw_app_meta_data      jsonb DEFAULT '{}'::jsonb,
  raw_user_meta_data     jsonb DEFAULT '{}'::jsonb,
  is_super_admin         boolean,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  phone                  varchar(255) UNIQUE,
  phone_confirmed_at     timestamptz,
  phone_change           varchar(255) DEFAULT '',
  phone_change_token     varchar(255) DEFAULT '',
  phone_change_sent_at   timestamptz,
  confirmed_at           timestamptz GENERATED ALWAYS AS (LEAST(email_confirmed_at, phone_confirmed_at)) STORED,
  email_change_confirm_status smallint DEFAULT 0,
  banned_until           timestamptz,
  reauthentication_token varchar(255) DEFAULT '',
  reauthentication_sent_at timestamptz,
  is_sso_user            boolean NOT NULL DEFAULT false,
  deleted_at             timestamptz
);

-- auth.uid(): liest den Subject-Claim aus dem PostgREST/GoTrue-JWT.
-- Im selbst-gehosteten reinen Postgres-Setup (ohne PostgREST) bleibt der
-- Setting-Wert leer und die Funktion liefert NULL — RLS-Policies, die auf
-- auth.uid() basieren, sind dann effektiv geschlossen, was ein sicheres
-- Default-Verhalten für Self-Hosted ist.
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
LANGUAGE sql STABLE
AS $func$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
$func$;

CREATE OR REPLACE FUNCTION auth.role() RETURNS text
LANGUAGE sql STABLE
AS $func$
  SELECT coalesce(
    NULLIF(current_setting('request.jwt.claim.role', true), ''),
    'anon'
  )
$func$;

CREATE OR REPLACE FUNCTION auth.email() RETURNS text
LANGUAGE sql STABLE
AS $func$
  SELECT NULLIF(current_setting('request.jwt.claim.email', true), '')
$func$;

CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb
LANGUAGE sql STABLE
AS $func$
  SELECT coalesce(
    NULLIF(current_setting('request.jwt.claims', true), '')::jsonb,
    '{}'::jsonb
  )
$func$;

-- -----------------------------------------------------------------------------
-- storage-Schema
-- -----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS storage;

CREATE TABLE IF NOT EXISTS storage.buckets (
  id                  text PRIMARY KEY,
  name                text NOT NULL,
  owner               uuid REFERENCES auth.users(id),
  created_at          timestamptz DEFAULT now(),
  updated_at          timestamptz DEFAULT now(),
  public              boolean DEFAULT false,
  avif_autodetection  boolean DEFAULT false,
  file_size_limit     bigint,
  allowed_mime_types  text[],
  owner_id            text
);

CREATE TABLE IF NOT EXISTS storage.objects (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id            text REFERENCES storage.buckets(id),
  name                 text,
  owner                uuid REFERENCES auth.users(id),
  created_at           timestamptz DEFAULT now(),
  updated_at           timestamptz DEFAULT now(),
  last_accessed_at     timestamptz DEFAULT now(),
  metadata             jsonb,
  path_tokens          text[] GENERATED ALWAYS AS (string_to_array(name, '/')) STORED,
  version              text,
  owner_id             text,
  user_metadata        jsonb,
  UNIQUE (bucket_id, name)
);

CREATE INDEX IF NOT EXISTS buckets_name_idx ON storage.buckets (name);
CREATE INDEX IF NOT EXISTS objects_bucket_id_idx ON storage.objects (bucket_id);
CREATE INDEX IF NOT EXISTS objects_name_idx ON storage.objects (name);

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT SELECT ON auth.users TO anon, authenticated, service_role;

GRANT USAGE ON SCHEMA storage TO anon, authenticated, service_role;
GRANT ALL ON storage.buckets TO service_role;
GRANT ALL ON storage.objects TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON storage.buckets TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO authenticated;
