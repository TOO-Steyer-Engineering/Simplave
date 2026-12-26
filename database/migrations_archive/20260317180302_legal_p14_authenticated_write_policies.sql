-- =====================================================
-- LEGAL P1.4: Authenticated write policies for admin UI
-- Module: legal_p14_country_specific_authoring_source_traceability
-- Purpose: Allow authenticated users to INSERT/UPDATE on section/source/terminology tables
-- =====================================================

-- legal_document_sections
CREATE POLICY legal_document_sections_authenticated_insert ON legal.legal_document_sections
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_document_sections_authenticated_update ON legal.legal_document_sections
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
GRANT INSERT, UPDATE ON legal.legal_document_sections TO authenticated;

-- legal_source_references
CREATE POLICY legal_source_references_authenticated_insert ON legal.legal_source_references
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_source_references_authenticated_update ON legal.legal_source_references
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
GRANT INSERT, UPDATE ON legal.legal_source_references TO authenticated;

-- legal_section_sources
CREATE POLICY legal_section_sources_authenticated_insert ON legal.legal_section_sources
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_section_sources_authenticated_update ON legal.legal_section_sources
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
GRANT INSERT, UPDATE ON legal.legal_section_sources TO authenticated;

-- legal_glossary_sources
CREATE POLICY legal_glossary_sources_authenticated_insert ON legal.legal_glossary_sources
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_glossary_sources_authenticated_update ON legal.legal_glossary_sources
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
GRANT INSERT, UPDATE ON legal.legal_glossary_sources TO authenticated;

-- legal_terminology_review_items
CREATE POLICY legal_terminology_review_items_authenticated_insert ON legal.legal_terminology_review_items
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY legal_terminology_review_items_authenticated_update ON legal.legal_terminology_review_items
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
GRANT INSERT, UPDATE ON legal.legal_terminology_review_items TO authenticated;
