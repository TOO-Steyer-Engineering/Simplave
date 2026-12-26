-- =====================================================
-- LEGAL CORE: Refactor – legal_documents jurisdiction-aware
-- Module: legal_multijurisdiction_hardening
-- Spec: easy_erp_p1_multijurisdiction_legal_profiles_cursor_spec.json
-- =====================================================

-- Add jurisdiction_code and document_kind to legal_documents
ALTER TABLE legal.legal_documents
  ADD COLUMN IF NOT EXISTS jurisdiction_code text,
  ADD COLUMN IF NOT EXISTS document_kind legal.document_kind;

-- Migrate existing rows: default jurisdiction DE, map document_type to document_kind
UPDATE legal.legal_documents
SET
  jurisdiction_code = COALESCE(jurisdiction_code, 'DE'),
  document_kind = CASE
    WHEN document_type::text = 'imprint' THEN 'legal_notice'::legal.document_kind
    WHEN document_type::text = 'privacy' THEN 'privacy_notice'::legal.document_kind
    WHEN document_type::text = 'about' THEN 'about'::legal.document_kind
    WHEN document_type::text = 'terms' THEN 'terms'::legal.document_kind
    WHEN document_type::text = 'licenses' THEN 'licenses'::legal.document_kind
    WHEN document_type::text = 'accessibility' THEN 'accessibility'::legal.document_kind
    WHEN document_type::text = 'security' THEN 'security'::legal.document_kind
    ELSE 'about'::legal.document_kind
  END
WHERE jurisdiction_code IS NULL OR document_kind IS NULL;

-- Drop old unique constraints (type, slug)
ALTER TABLE legal.legal_documents DROP CONSTRAINT IF EXISTS uq_legal_documents_type;
ALTER TABLE legal.legal_documents DROP CONSTRAINT IF EXISTS legal_documents_slug_key;
ALTER TABLE legal.legal_documents
  ALTER COLUMN jurisdiction_code SET NOT NULL,
  ALTER COLUMN document_kind SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_legal_documents_jurisdiction_kind
  ON legal.legal_documents(jurisdiction_code, document_kind);

CREATE INDEX IF NOT EXISTS idx_legal_documents_jurisdiction ON legal.legal_documents(jurisdiction_code);

-- Add columns to legal_document_versions
ALTER TABLE legal.legal_document_versions
  ADD COLUMN IF NOT EXISTS jurisdiction_code text,
  ADD COLUMN IF NOT EXISTS published_by uuid,
  ADD COLUMN IF NOT EXISTS archived_by uuid,
  ADD COLUMN IF NOT EXISTS publish_check_result jsonb;

-- Populate jurisdiction_code from parent
UPDATE legal.legal_document_versions ldv
SET jurisdiction_code = ld.jurisdiction_code
FROM legal.legal_documents ld
WHERE ldv.legal_document_id = ld.id AND ldv.jurisdiction_code IS NULL;

ALTER TABLE legal.legal_document_versions
  ALTER COLUMN jurisdiction_code SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_legal_document_versions_jurisdiction ON legal.legal_document_versions(jurisdiction_code);
