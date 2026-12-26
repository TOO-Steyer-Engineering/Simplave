-- =====================================================
-- Company HQ Model Refactor: Legal Form Catalog (P1)
-- core.legal_form_catalog with per-country legal form codes
-- =====================================================

CREATE TABLE IF NOT EXISTS core.legal_form_catalog (
  country_code text NOT NULL,
  code text NOT NULL,
  label_i18n jsonb NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (country_code, code)
);

CREATE INDEX IF NOT EXISTS idx_legal_form_catalog_country_active
  ON core.legal_form_catalog(country_code, is_active, sort_order);

ALTER TABLE core.legal_form_catalog ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS legal_form_catalog_read_all ON core.legal_form_catalog;
CREATE POLICY legal_form_catalog_read_all ON core.legal_form_catalog
  FOR SELECT TO authenticated USING (true);

GRANT SELECT ON core.legal_form_catalog TO authenticated;

-- Seed minimal set for DE/AT/CH (idempotent: ON CONFLICT DO NOTHING)
INSERT INTO core.legal_form_catalog (country_code, code, label_i18n, sort_order) VALUES
('DE','GMBH','{"de":"GmbH","en":"GmbH","es":"GmbH","it":"GmbH","nl":"GmbH","fr":"GmbH","pl":"GmbH","ru":"GmbH"}'::jsonb,10),
('DE','UG','{"de":"UG (haftungsbeschränkt)","en":"UG (limited liability)","es":"UG (responsabilidad limitada)","it":"UG (responsabilità limitata)","nl":"UG (beperkte aansprakelijkheid)","fr":"UG (responsabilité limitée)","pl":"UG (ograniczona odpowiedzialność)","ru":"UG (ограниченная ответственность)"}'::jsonb,20),
('DE','AG','{"de":"AG","en":"AG","es":"AG","it":"AG","nl":"AG","fr":"AG","pl":"AG","ru":"AG"}'::jsonb,30),
('DE','EK','{"de":"e.K.","en":"Sole proprietorship (e.K.)","es":"Empresa individual (e.K.)","it":"Ditta individuale (e.K.)","nl":"Eenmanszaak (e.K.)","fr":"Entreprise individuelle (e.K.)","pl":"Działalność jednoosobowa (e.K.)","ru":"ИП (e.K.)"}'::jsonb,40),
('AT','GMBH','{"de":"GmbH","en":"GmbH","es":"GmbH","it":"GmbH","nl":"GmbH","fr":"GmbH","pl":"GmbH","ru":"GmbH"}'::jsonb,10),
('AT','AG','{"de":"AG","en":"AG","es":"AG","it":"AG","nl":"AG","fr":"AG","pl":"AG","ru":"AG"}'::jsonb,20),
('CH','GMBH','{"de":"GmbH","en":"GmbH","es":"GmbH","it":"GmbH","nl":"GmbH","fr":"Sàrl","pl":"GmbH","ru":"GmbH"}'::jsonb,10),
('CH','AG','{"de":"AG","en":"AG","es":"AG","it":"AG","nl":"AG","fr":"SA","pl":"AG","ru":"AG"}'::jsonb,20)
ON CONFLICT (country_code, code) DO NOTHING;
