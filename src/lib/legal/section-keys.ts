/**
 * Section keys by document kind – P1.4
 * Spec: easy_erp_p1_4_country_specific_legal_text_authoring_source_traceability_cursor_spec.json
 */

export const SECTION_KEYS_BY_DOCUMENT_KIND: Record<string, string[]> = {
  legal_notice: [
    "provider_identity",
    "contact",
    "registration_or_company_info",
    "tax_or_vat_if_applicable",
    "software_manufacturer_note",
  ],
  privacy_notice: [
    "controller_or_operator",
    "processing_purposes",
    "data_categories",
    "legal_bases_or_equivalent",
    "recipients_or_transfers",
    "retention",
    "rights",
    "complaints_or_supervisory_authority_if_applicable",
  ],
  terms: [
    "scope",
    "permitted_use",
    "restrictions",
    "liability",
    "term_and_termination",
    "support_or_maintenance",
    "changes_to_service",
  ],
  about: [
    "product_identity",
    "provider_identity",
    "copyright",
    "contact_or_support",
  ],
  licenses: ["third_party_notice_list_or_fallback"],
  accessibility: [
    "accessibility_status",
    "known_limitations",
    "feedback_contact",
  ],
  security: [
    "security_contact",
    "reporting_channel",
    "supported_versions_or_scope",
  ],
};

export function isAllowedSectionKey(documentKind: string, sectionKey: string): boolean {
  const allowed = SECTION_KEYS_BY_DOCUMENT_KIND[documentKind];
  return allowed != null && allowed.includes(sectionKey);
}
