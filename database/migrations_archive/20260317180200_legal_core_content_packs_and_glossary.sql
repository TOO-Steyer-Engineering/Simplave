-- =====================================================
-- LEGAL CORE: Content Packs, Template Packs, Glossary
-- Module: legal_p13_jurisdiction_content_pack_completion_legal_ops
-- Spec: easy_erp_p1_3_jurisdiction_content_pack_completion_legal_ops_cursor_spec.json
-- =====================================================

-- ─────────────────────────────────────────────────────
-- 1) legal_content_packs – Master pro Jurisdiction
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS legal.legal_content_packs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL UNIQUE,
  pack_status text NOT NULL DEFAULT 'draft',
  pack_version_label text,
  owner_user_id uuid,
  last_reviewed_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_content_packs_jurisdiction ON legal.legal_content_packs(jurisdiction_code);

ALTER TABLE legal.legal_content_packs ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_content_packs_authenticated_select ON legal.legal_content_packs
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_content_packs_service_role_all ON legal.legal_content_packs
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT ON legal.legal_content_packs TO authenticated;
GRANT ALL ON legal.legal_content_packs TO service_role;

-- ─────────────────────────────────────────────────────
-- 2) legal_content_pack_requirements – Pflichtsektionen je Jurisdiction/DocumentKind
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS legal.legal_content_pack_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  document_kind text NOT NULL,
  section_key text NOT NULL,
  requirement_level text NOT NULL DEFAULT 'required',
  label jsonb NOT NULL,
  description jsonb,
  sort_order integer NOT NULL DEFAULT 100,
  CONSTRAINT uq_legal_content_pack_requirements UNIQUE (jurisdiction_code, document_kind, section_key)
);

CREATE INDEX IF NOT EXISTS idx_legal_content_pack_req_jur ON legal.legal_content_pack_requirements(jurisdiction_code);
CREATE INDEX IF NOT EXISTS idx_legal_content_pack_req_kind ON legal.legal_content_pack_requirements(document_kind);

ALTER TABLE legal.legal_content_pack_requirements ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_content_pack_req_authenticated_select ON legal.legal_content_pack_requirements
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_content_pack_req_service_role_all ON legal.legal_content_pack_requirements
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT ON legal.legal_content_pack_requirements TO authenticated;
GRANT ALL ON legal.legal_content_pack_requirements TO service_role;

-- ─────────────────────────────────────────────────────
-- 3) legal_template_packs – Standardvorlagen pro Jurisdiction/DocumentKind/Locale
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS legal.legal_template_packs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  document_kind text NOT NULL,
  locale text NOT NULL,
  template_name text NOT NULL,
  template_content_markdown text NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  is_placeholder boolean NOT NULL DEFAULT false,
  source_type text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_legal_template_packs UNIQUE (jurisdiction_code, document_kind, locale, template_name)
);

CREATE INDEX IF NOT EXISTS idx_legal_template_packs_jur ON legal.legal_template_packs(jurisdiction_code);
CREATE INDEX IF NOT EXISTS idx_legal_template_packs_kind ON legal.legal_template_packs(document_kind);

ALTER TABLE legal.legal_template_packs ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_template_packs_authenticated_select ON legal.legal_template_packs
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_template_packs_service_role_all ON legal.legal_template_packs
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT ON legal.legal_template_packs TO authenticated;
GRANT ALL ON legal.legal_template_packs TO service_role;

-- ─────────────────────────────────────────────────────
-- 4) legal_glossary_groups – Glossargruppen je Jurisdiction
-- ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS legal.legal_glossary_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_code text NOT NULL,
  group_key text NOT NULL,
  sort_order integer NOT NULL DEFAULT 100,
  CONSTRAINT uq_legal_glossary_groups UNIQUE (jurisdiction_code, group_key)
);

CREATE INDEX IF NOT EXISTS idx_legal_glossary_groups_jur ON legal.legal_glossary_groups(jurisdiction_code);

ALTER TABLE legal.legal_glossary_groups ENABLE ROW LEVEL SECURITY;
CREATE POLICY legal_glossary_groups_authenticated_select ON legal.legal_glossary_groups
  FOR SELECT TO authenticated USING (true);
CREATE POLICY legal_glossary_groups_service_role_all ON legal.legal_glossary_groups
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT SELECT ON legal.legal_glossary_groups TO authenticated;
GRANT ALL ON legal.legal_glossary_groups TO service_role;

-- ─────────────────────────────────────────────────────
-- 5) legal_glossary_entries – Erweiterungen (group_key, is_required, status, source_note)
-- ─────────────────────────────────────────────────────
ALTER TABLE legal.legal_glossary_entries
  ADD COLUMN IF NOT EXISTS group_key text,
  ADD COLUMN IF NOT EXISTS is_required boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS source_note text;

-- ─────────────────────────────────────────────────────
-- 6) Seed: legal_content_packs für alle 10 Jurisdiktionen
-- ─────────────────────────────────────────────────────
INSERT INTO legal.legal_content_packs (jurisdiction_code, pack_status, pack_version_label)
SELECT code, 'draft', '0.1'
FROM legal.legal_jurisdictions
ON CONFLICT (jurisdiction_code) DO UPDATE SET
  updated_at = now();

-- ─────────────────────────────────────────────────────
-- 7) Seed: legal_content_pack_requirements für alle 10 Jurisdiktionen
-- Spec: content_pack_requirements_seed.minimum_groups_by_document_kind
-- ─────────────────────────────────────────────────────
INSERT INTO legal.legal_content_pack_requirements (jurisdiction_code, document_kind, section_key, requirement_level, label, sort_order)
SELECT j.code, s.kind, s.key, 'required', jsonb_build_object('en', s.label_en), s.ord
FROM legal.legal_jurisdictions j
CROSS JOIN (VALUES
  ('legal_notice', 'provider_identity', 'Provider identity', 10),
  ('legal_notice', 'contact', 'Contact', 20),
  ('legal_notice', 'registration_or_company_info', 'Registration / company info', 30),
  ('legal_notice', 'tax_or_vat_if_applicable', 'Tax / VAT if applicable', 40),
  ('legal_notice', 'software_manufacturer_note', 'Software manufacturer note', 50),
  ('privacy_notice', 'controller_or_operator', 'Controller / operator', 10),
  ('privacy_notice', 'processing_purposes', 'Processing purposes', 20),
  ('privacy_notice', 'data_categories', 'Data categories', 30),
  ('privacy_notice', 'legal_bases_or_equivalent', 'Legal bases or equivalent', 40),
  ('privacy_notice', 'recipients_or_transfers', 'Recipients / transfers', 50),
  ('privacy_notice', 'retention', 'Retention', 60),
  ('privacy_notice', 'rights', 'Rights', 70),
  ('privacy_notice', 'complaints_or_supervisory_authority_if_applicable', 'Complaints / supervisory authority', 80),
  ('terms', 'scope', 'Scope', 10),
  ('terms', 'permitted_use', 'Permitted use', 20),
  ('terms', 'restrictions', 'Restrictions', 30),
  ('terms', 'liability', 'Liability', 40),
  ('terms', 'term_and_termination', 'Term and termination', 50),
  ('terms', 'support_or_maintenance', 'Support / maintenance', 60),
  ('terms', 'changes_to_service', 'Changes to service', 70),
  ('about', 'product_identity', 'Product identity', 10),
  ('about', 'provider_identity', 'Provider identity', 20),
  ('about', 'copyright', 'Copyright', 30),
  ('about', 'contact_or_support', 'Contact / support', 40),
  ('licenses', 'third_party_notice_list_or_fallback', 'Third-party notice list or fallback', 10),
  ('accessibility', 'accessibility_status', 'Accessibility status', 10),
  ('accessibility', 'known_limitations', 'Known limitations', 20),
  ('accessibility', 'feedback_contact', 'Feedback contact', 30),
  ('security', 'security_contact', 'Security contact', 10),
  ('security', 'reporting_channel', 'Reporting channel', 20),
  ('security', 'supported_versions_or_scope', 'Supported versions / scope', 30)
) AS s(kind, key, label_en, ord)
ON CONFLICT (jurisdiction_code, document_kind, section_key) DO UPDATE SET label = EXCLUDED.label;

-- ─────────────────────────────────────────────────────
-- 8) Seed: legal_glossary_groups für alle 10 Jurisdiktionen
-- Spec: glossary_design.required_groups
-- ─────────────────────────────────────────────────────
INSERT INTO legal.legal_glossary_groups (jurisdiction_code, group_key, sort_order)
SELECT j.code, g.key, g.ord
FROM legal.legal_jurisdictions j
CROSS JOIN (VALUES
  ('provider_identity_terms', 10),
  ('privacy_roles_terms', 20),
  ('registration_terms', 30),
  ('authority_terms', 40),
  ('document_labels', 50),
  ('acceptance_terms', 60)
) AS g(key, ord)
ON CONFLICT (jurisdiction_code, group_key) DO NOTHING;

-- ─────────────────────────────────────────────────────
-- 9) Mark document_labels glossary entries as required
-- ─────────────────────────────────────────────────────
UPDATE legal.legal_glossary_entries
SET group_key = 'document_labels', is_required = true, status = 'published'
WHERE glossary_key IN ('legal_notice', 'privacy_notice', 'terms', 'about', 'licenses', 'accessibility', 'security');
