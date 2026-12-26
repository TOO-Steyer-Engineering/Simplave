-- =====================================================
-- LEGAL CORE: Jurisdiction Seed – 10 Rechtsprofile, Labels, Requirements, Documents
-- Module: legal_multijurisdiction_hardening
-- Spec: easy_erp_p1_multijurisdiction_legal_profiles_cursor_spec.json
-- =====================================================

-- Slug mapping: document_kind -> canonical slug
-- about->about, legal_notice->impressum, privacy_notice->privacy, terms->terms, licenses->licenses, accessibility->accessibility, security->security

-- ─────────────────────────────────────────────────────
-- 1) legal_jurisdictions – 10 Rechtsprofile
-- ─────────────────────────────────────────────────────
INSERT INTO legal.legal_jurisdictions (code, default_locale, available_locales, display_name, sort_order) VALUES
  ('DE', 'de', '["de","en"]'::jsonb, '{"de":"Deutschland","en":"Germany"}'::jsonb, 10),
  ('AT', 'de', '["de","en"]'::jsonb, '{"de":"Österreich","en":"Austria"}'::jsonb, 20),
  ('CH', 'de', '["de","fr","it","en"]'::jsonb, '{"de":"Schweiz","fr":"Suisse","it":"Svizzera","en":"Switzerland"}'::jsonb, 30),
  ('GB', 'en', '["en"]'::jsonb, '{"en":"United Kingdom"}'::jsonb, 40),
  ('ES', 'es', '["es","en"]'::jsonb, '{"es":"España","en":"Spain"}'::jsonb, 50),
  ('FR', 'fr', '["fr","en"]'::jsonb, '{"fr":"France","en":"France"}'::jsonb, 60),
  ('IT', 'it', '["it","en"]'::jsonb, '{"it":"Italia","en":"Italy"}'::jsonb, 70),
  ('NL', 'nl', '["nl","en"]'::jsonb, '{"nl":"Nederland","en":"Netherlands"}'::jsonb, 80),
  ('PL', 'pl', '["pl","en"]'::jsonb, '{"pl":"Polska","en":"Poland"}'::jsonb, 90),
  ('RU', 'ru', '["ru","en"]'::jsonb, '{"ru":"Россия","en":"Russia"}'::jsonb, 100)
ON CONFLICT (code) DO UPDATE SET
  default_locale = EXCLUDED.default_locale,
  available_locales = EXCLUDED.available_locales,
  display_name = EXCLUDED.display_name,
  sort_order = EXCLUDED.sort_order,
  updated_at = now();

-- ─────────────────────────────────────────────────────
-- 2) legal_glossary_entries – Labels je Jurisdiction/Locale
-- ─────────────────────────────────────────────────────
INSERT INTO legal.legal_glossary_entries (jurisdiction_code, locale, glossary_key, label) VALUES
  ('DE', 'de', 'legal_notice', 'Impressum'),
  ('DE', 'en', 'legal_notice', 'Legal notice'),
  ('DE', 'de', 'privacy_notice', 'Datenschutz'),
  ('DE', 'en', 'privacy_notice', 'Privacy'),
  ('AT', 'de', 'legal_notice', 'Offenlegung & Anbieterangaben'),
  ('AT', 'en', 'legal_notice', 'Disclosure & provider information'),
  ('AT', 'de', 'privacy_notice', 'Datenschutz'),
  ('AT', 'en', 'privacy_notice', 'Privacy'),
  ('CH', 'de', 'legal_notice', 'Anbieterangaben'),
  ('CH', 'fr', 'legal_notice', 'Informations sur le fournisseur'),
  ('CH', 'it', 'legal_notice', 'Informazioni sul fornitore'),
  ('CH', 'en', 'legal_notice', 'Provider information'),
  ('CH', 'de', 'privacy_notice', 'Datenschutzerklärung'),
  ('CH', 'fr', 'privacy_notice', 'Déclaration de confidentialité'),
  ('CH', 'it', 'privacy_notice', 'Informativa sulla protezione dei dati'),
  ('CH', 'en', 'privacy_notice', 'Privacy statement'),
  ('GB', 'en', 'legal_notice', 'Legal notice'),
  ('GB', 'en', 'privacy_notice', 'Privacy notice'),
  ('ES', 'es', 'legal_notice', 'Aviso legal'),
  ('ES', 'en', 'legal_notice', 'Legal notice'),
  ('ES', 'es', 'privacy_notice', 'Política de privacidad'),
  ('ES', 'en', 'privacy_notice', 'Privacy policy'),
  ('FR', 'fr', 'legal_notice', 'Mentions légales'),
  ('FR', 'en', 'legal_notice', 'Legal notice'),
  ('FR', 'fr', 'privacy_notice', 'Politique de confidentialité'),
  ('FR', 'en', 'privacy_notice', 'Privacy policy'),
  ('IT', 'it', 'legal_notice', 'Informazioni legali'),
  ('IT', 'en', 'legal_notice', 'Legal notice'),
  ('IT', 'it', 'privacy_notice', 'Informativa sulla privacy'),
  ('IT', 'en', 'privacy_notice', 'Privacy policy'),
  ('NL', 'nl', 'legal_notice', 'Bedrijfsgegevens'),
  ('NL', 'en', 'legal_notice', 'Business information'),
  ('NL', 'nl', 'privacy_notice', 'Privacyverklaring'),
  ('NL', 'en', 'privacy_notice', 'Privacy statement'),
  ('PL', 'pl', 'legal_notice', 'Informacje o usługodawcy'),
  ('PL', 'en', 'legal_notice', 'Provider information'),
  ('PL', 'pl', 'privacy_notice', 'Polityka prywatności'),
  ('PL', 'en', 'privacy_notice', 'Privacy policy'),
  ('RU', 'ru', 'legal_notice', 'Сведения об операторе'),
  ('RU', 'en', 'legal_notice', 'Operator information'),
  ('RU', 'ru', 'privacy_notice', 'Политика обработки персональных данных'),
  ('RU', 'en', 'privacy_notice', 'Personal data processing policy')
ON CONFLICT (jurisdiction_code, locale, glossary_key) DO UPDATE SET label = EXCLUDED.label;

-- ─────────────────────────────────────────────────────
-- 3) legal_documents – Pro Jurisdiction (AT, CH, GB, ES, FR, IT, NL, PL, RU)
--    DE bereits aus Refactor-Migration
-- ─────────────────────────────────────────────────────
INSERT INTO legal.legal_documents (jurisdiction_code, document_kind, document_type, slug, visibility_mode, acceptance_requirement_mode, sort_order)
SELECT j.code, dk.kind::legal.document_kind, dk.legacy_type, dk.slug, 'both'::legal.visibility_mode,
  CASE WHEN dk.kind IN ('privacy_notice','terms') THEN 'required_once_per_version'::legal.acceptance_requirement_mode ELSE 'none'::legal.acceptance_requirement_mode END,
  dk.ord
FROM (VALUES
  ('about', 'about'::legal.document_type, 'about', 10),
  ('legal_notice', 'imprint'::legal.document_type, 'impressum', 20),
  ('privacy_notice', 'privacy'::legal.document_type, 'privacy', 30),
  ('terms', 'terms'::legal.document_type, 'terms', 40),
  ('licenses', 'licenses'::legal.document_type, 'licenses', 50),
  ('accessibility', 'accessibility'::legal.document_type, 'accessibility', 60),
  ('security', 'security'::legal.document_type, 'security', 70)
) AS dk(kind, legacy_type, slug, ord)
CROSS JOIN (SELECT code FROM legal.legal_jurisdictions WHERE code IN ('AT','CH','GB','ES','FR','IT','NL','PL','RU')) j
ON CONFLICT (jurisdiction_code, document_kind) DO NOTHING;

-- ─────────────────────────────────────────────────────
-- 4) legal_jurisdiction_requirements – required_provider_fields, publish_checks
-- ─────────────────────────────────────────────────────
INSERT INTO legal.legal_jurisdiction_requirements (jurisdiction_code, document_kind, requirement_key, requirement_value, sort_order) VALUES
  ('DE', 'legal_notice'::legal.document_kind, 'required_provider_fields', '["legal_name","legal_form","street","postal_code","city","country_code","contact_email","representatives","register_name_if_applicable","register_number_if_applicable","vat_id_if_applicable"]'::jsonb, 10),
  ('DE', 'privacy_notice'::legal.document_kind, 'required_provider_fields', '["legal_name","street","postal_code","city","country_code","contact_email"]'::jsonb, 10),
  ('AT', 'legal_notice'::legal.document_kind, 'required_provider_fields', '["legal_name","legal_form","street","postal_code","city","country_code","contact_email","company_purpose_if_required","representatives","register_name_if_applicable","register_number_if_applicable","vat_id_if_applicable"]'::jsonb, 10),
  ('AT', 'privacy_notice'::legal.document_kind, 'required_provider_fields', '["legal_name","street","postal_code","city","country_code","contact_email"]'::jsonb, 10),
  ('CH', 'legal_notice'::legal.document_kind, 'required_provider_fields', '["legal_name","street","postal_code","city","country_code","contact_email"]'::jsonb, 10),
  ('CH', 'privacy_notice'::legal.document_kind, 'required_provider_fields', '["legal_name","street","postal_code","city","country_code","contact_email"]'::jsonb, 10),
  ('GB', 'legal_notice'::legal.document_kind, 'required_provider_fields', '["registered_name","registered_office_address","contact_email","company_number_if_applicable","place_of_registration_if_applicable","vat_id_if_applicable"]'::jsonb, 10),
  ('GB', 'privacy_notice'::legal.document_kind, 'required_provider_fields', '["registered_name","registered_office_address","contact_email"]'::jsonb, 10),
  ('ES', 'legal_notice'::legal.document_kind, 'required_provider_fields', '["legal_name","street","postal_code","city","country_code","contact_email","commercial_register_data_if_applicable","tax_id_if_applicable"]'::jsonb, 10),
  ('ES', 'privacy_notice'::legal.document_kind, 'required_provider_fields', '["legal_name","street","postal_code","city","country_code","contact_email"]'::jsonb, 10),
  ('FR', 'legal_notice'::legal.document_kind, 'required_provider_fields', '["legal_name","street","postal_code","city","country_code","contact_email","company_registration_number_if_applicable","vat_id_if_applicable"]'::jsonb, 10),
  ('FR', 'privacy_notice'::legal.document_kind, 'required_provider_fields', '["legal_name","street","postal_code","city","country_code","contact_email"]'::jsonb, 10),
  ('IT', 'legal_notice'::legal.document_kind, 'required_provider_fields', '["legal_name","street","postal_code","city","country_code","contact_email","rea_or_register_data_if_applicable","vat_id_if_applicable"]'::jsonb, 10),
  ('IT', 'privacy_notice'::legal.document_kind, 'required_provider_fields', '["legal_name","street","postal_code","city","country_code","contact_email"]'::jsonb, 10),
  ('NL', 'legal_notice'::legal.document_kind, 'required_provider_fields', '["legal_name","street","postal_code","city","country_code","contact_email","kvk_number_if_applicable","vat_id_if_applicable"]'::jsonb, 10),
  ('NL', 'privacy_notice'::legal.document_kind, 'required_provider_fields', '["legal_name","street","postal_code","city","country_code","contact_email"]'::jsonb, 10),
  ('PL', 'legal_notice'::legal.document_kind, 'required_provider_fields', '["legal_name","street","postal_code","city","country_code","contact_email","register_data_if_applicable","tax_id_if_applicable"]'::jsonb, 10),
  ('PL', 'privacy_notice'::legal.document_kind, 'required_provider_fields', '["legal_name","street","postal_code","city","country_code","contact_email"]'::jsonb, 10),
  ('RU', 'legal_notice'::legal.document_kind, 'required_provider_fields', '["legal_name","street","postal_code","city","country_code","contact_email"]'::jsonb, 10),
  ('RU', 'privacy_notice'::legal.document_kind, 'required_provider_fields', '["legal_name","street","postal_code","city","country_code","contact_email"]'::jsonb, 10)
ON CONFLICT (jurisdiction_code, document_kind, requirement_key) DO UPDATE SET requirement_value = EXCLUDED.requirement_value;
