-- =====================================================
-- LEGAL CORE: Seed – Dokumenttypen, Default-Routing, Placeholder
-- Module: legal_compliance
-- Spec: easy_erp_legal_compliance_initial_cursor_spec.json
-- =====================================================

-- Seed legal_documents
INSERT INTO legal.legal_documents (
  document_type, slug, visibility_mode, acceptance_requirement_mode, sort_order
) VALUES
  ('about', 'about', 'both', 'none', 10),
  ('imprint', 'impressum', 'both', 'none', 20),
  ('privacy', 'privacy', 'both', 'required_once_per_version', 30),
  ('terms', 'terms', 'both', 'required_once_per_version', 40),
  ('licenses', 'licenses', 'both', 'none', 50),
  ('accessibility', 'accessibility', 'both', 'none', 60),
  ('security', 'security', 'both', 'none', 70)
ON CONFLICT (document_type) DO NOTHING;

-- Default system publisher (placeholder)
INSERT INTO legal.system_publishers (
  code, legal_name, brand_name, street, postal_code, city, country_code, contact_email
) VALUES (
  'easy_erp',
  'Easy_ERP GmbH',
  'Easy_ERP',
  'Musterstraße 1',
  '10115',
  'Berlin',
  'DE',
  'legal@easy-erp.example'
)
ON CONFLICT (code) DO NOTHING;
