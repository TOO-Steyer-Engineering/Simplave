-- =====================================================
-- LEGAL CORE: Internal QA Checks Seed
-- Module: legal_p16_text_production_internal_qa_pre_legal_freeze
-- =====================================================

INSERT INTO legal.legal_internal_qa_checks (jurisdiction_code, document_kind, check_key, label, severity, sort_order)
SELECT j.code, r.document_kind, ck.key, ck.label::jsonb, ck.severity, ck.sort_order
FROM legal.legal_jurisdictions j
CROSS JOIN (VALUES ('legal_notice'), ('privacy_notice'), ('terms'), ('about'), ('licenses'), ('accessibility'), ('security')) AS r(document_kind)
CROSS JOIN (
  VALUES
    ('required_sections_present', '{"en": "Required sections present"}', 'fail', 10),
    ('no_placeholder_content', '{"en": "No placeholder content"}', 'fail', 20),
    ('sources_present', '{"en": "Sources present"}', 'fail', 30),
    ('terminology_consistent', '{"en": "Terminology consistent"}', 'warning', 40),
    ('publisher_fields_match_text', '{"en": "Publisher fields match text"}', 'warning', 50),
    ('jurisdiction_locale_alignment', '{"en": "Jurisdiction locale alignment"}', 'warning', 60),
    ('no_unintended_fallback_text', '{"en": "No unintended fallback text"}', 'warning', 70),
    ('document_internal_consistency', '{"en": "Document internal consistency"}', 'warning', 80)
) AS ck(key, label, severity, sort_order)
WHERE j.is_active = true
ON CONFLICT (jurisdiction_code, document_kind, check_key) DO NOTHING;
