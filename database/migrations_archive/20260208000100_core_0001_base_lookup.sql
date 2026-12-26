-- =====================================================
-- CORE 0001: Base Lookup Tables (Countries, Languages, Currencies)
-- Schema: core
-- Seedable reference data for international finance operations
-- =====================================================

-- Create core schema
CREATE SCHEMA IF NOT EXISTS core;

-- Grant usage on core schema to all API roles
GRANT USAGE ON SCHEMA core TO anon, authenticated, service_role;

-- Default privileges for future tables in core schema
ALTER DEFAULT PRIVILEGES IN SCHEMA core GRANT SELECT ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA core GRANT INSERT, UPDATE, DELETE ON TABLES TO authenticated, service_role;

-- ─────────────────────────────────────────────────────
-- 1) Countries (ISO 3166-1 alpha-2)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS core.countries (
  code text PRIMARY KEY,         -- ISO 3166-1 alpha-2 (e.g. DE, AT, CH)
  name text NOT NULL
);

ALTER TABLE core.countries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS countries_read_all ON core.countries;
CREATE POLICY countries_read_all ON core.countries
  FOR SELECT USING (true);

GRANT SELECT ON core.countries TO authenticated;

-- ─────────────────────────────────────────────────────
-- 2) Languages (BCP-47)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS core.languages (
  code text PRIMARY KEY,         -- BCP-47 (e.g. de-DE, de-AT, en-US)
  name text NOT NULL
);

ALTER TABLE core.languages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS languages_read_all ON core.languages;
CREATE POLICY languages_read_all ON core.languages
  FOR SELECT USING (true);

GRANT SELECT ON core.languages TO authenticated;

-- ─────────────────────────────────────────────────────
-- 3) Currencies (ISO 4217)
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS core.currencies (
  code text PRIMARY KEY,         -- ISO 4217 (e.g. EUR, CHF, USD)
  name text NOT NULL,
  symbol text NOT NULL,
  minor_unit int NOT NULL DEFAULT 2  -- e.g. 2 for cents
);

ALTER TABLE core.currencies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS currencies_read_all ON core.currencies;
CREATE POLICY currencies_read_all ON core.currencies
  FOR SELECT USING (true);

GRANT SELECT ON core.currencies TO authenticated;

-- ─────────────────────────────────────────────────────
-- 4) Seed Data: Countries (DACH + common EU)
-- ─────────────────────────────────────────────────────
INSERT INTO core.countries (code, name) VALUES
  ('DE', 'Deutschland'),
  ('AT', 'Österreich'),
  ('CH', 'Schweiz'),
  ('FR', 'Frankreich'),
  ('IT', 'Italien'),
  ('NL', 'Niederlande'),
  ('BE', 'Belgien'),
  ('LU', 'Luxemburg'),
  ('PL', 'Polen'),
  ('CZ', 'Tschechien'),
  ('SK', 'Slowakei'),
  ('HU', 'Ungarn'),
  ('SI', 'Slowenien'),
  ('HR', 'Kroatien'),
  ('DK', 'Dänemark'),
  ('SE', 'Schweden'),
  ('NO', 'Norwegen'),
  ('FI', 'Finnland'),
  ('ES', 'Spanien'),
  ('PT', 'Portugal'),
  ('IE', 'Irland'),
  ('GB', 'Vereinigtes Königreich'),
  ('US', 'Vereinigte Staaten'),
  ('LI', 'Liechtenstein')
ON CONFLICT (code) DO NOTHING;

-- ─────────────────────────────────────────────────────
-- 5) Seed Data: Languages (DACH + common)
-- ─────────────────────────────────────────────────────
INSERT INTO core.languages (code, name) VALUES
  ('de-DE', 'Deutsch (Deutschland)'),
  ('de-AT', 'Deutsch (Österreich)'),
  ('de-CH', 'Deutsch (Schweiz)'),
  ('en-US', 'English (US)'),
  ('en-GB', 'English (UK)'),
  ('fr-FR', 'Français'),
  ('it-IT', 'Italiano'),
  ('nl-NL', 'Nederlands'),
  ('pl-PL', 'Polski'),
  ('cs-CZ', 'Čeština'),
  ('es-ES', 'Español'),
  ('pt-PT', 'Português')
ON CONFLICT (code) DO NOTHING;

-- ─────────────────────────────────────────────────────
-- 6) Seed Data: Currencies (DACH + common)
-- ─────────────────────────────────────────────────────
INSERT INTO core.currencies (code, name, symbol, minor_unit) VALUES
  ('EUR', 'Euro', '€', 2),
  ('CHF', 'Schweizer Franken', 'CHF', 2),
  ('USD', 'US-Dollar', '$', 2),
  ('GBP', 'Britisches Pfund', '£', 2),
  ('PLN', 'Polnischer Zloty', 'zł', 2),
  ('CZK', 'Tschechische Krone', 'Kč', 2),
  ('SEK', 'Schwedische Krone', 'kr', 2),
  ('NOK', 'Norwegische Krone', 'kr', 2),
  ('DKK', 'Dänische Krone', 'kr', 2),
  ('HUF', 'Ungarischer Forint', 'Ft', 0)
ON CONFLICT (code) DO NOTHING;
