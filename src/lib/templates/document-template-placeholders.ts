/** UI + docs for {{variable}} placeholders in letterhead / document templates. */

export type DocumentTemplatePlaceholderDoc = {
  /** Variable key without braces, e.g. `company.name` */
  key: string;
  i18nKey: string;
};

export type DocumentTemplatePlaceholderGroup = {
  groupI18nKey: string;
  docs: DocumentTemplatePlaceholderDoc[];
};

function doc(key: string, i18nSuffix: string): DocumentTemplatePlaceholderDoc {
  return { key, i18nKey: `templates.variables.placeholders.${i18nSuffix}` };
}

/** Keep in sync with interpolateTokens + resolveCompanyVariable + DOCUMENT_VARIABLE_REGISTRY. */
export const DOCUMENT_TEMPLATE_PLACEHOLDER_GROUPS: DocumentTemplatePlaceholderGroup[] = [
  {
    groupI18nKey: "templates.variables.placeholderGroups.document",
    docs: [
      doc("document.body", "document_body"),
      doc("document.id", "document_id"),
      doc("document.number", "document_number"),
      doc("document.subject", "document_subject"),
      doc("document.type", "document_type"),
      doc("document.date", "document_date"),
      doc("document.dueDate", "document_due_date"),
      doc("document.validUntil", "document_valid_until"),
      doc("document.customerOrderNumber", "document_customer_order_number"),
      doc("document.customerOrderDate", "document_customer_order_date"),
      doc("document.status", "document_status"),
    ],
  },
  {
    groupI18nKey: "templates.variables.placeholderGroups.company",
    docs: [
      doc("company.name", "company_name"),
      doc("company.displayName", "company_display_name"),
      doc("company.display_name", "company_display_name_legacy"),
      doc("company.email", "company_email"),
      doc("company.phone", "company_phone"),
      doc("company.website", "company_website"),
      doc("company.defaultLocale", "company_default_locale"),
      doc("company.address", "company_address"),
      doc("company.taxId", "company_tax_id"),
      doc("company.hq.street", "company_hq_street"),
      doc("company.hq.houseNo", "company_hq_house_no"),
      doc("company.address_line1", "company_address_line1_legacy"),
      doc("company.hq.postalCode", "company_hq_postal_code"),
      doc("company.postal_code", "company_postal_code_legacy"),
      doc("company.hq.city", "company_hq_city"),
      doc("company.city", "company_city_legacy"),
      doc("company.hq.countryCode", "company_hq_country_code"),
      doc("company.hq.locationCode", "company_hq_location_code"),
      doc("company.street", "company_street"),
      doc("company.zip", "company_zip"),
      doc("company.country", "company_country"),
      doc("company.legalForm", "company_legal_form"),
      doc("company.register", "company_register"),
      doc("company.registrationNo", "company_registration_no"),
      doc("company.vatId", "company_vat_id"),
      doc("company.businessId", "company_business_id"),
    ],
  },
  {
    groupI18nKey: "templates.variables.placeholderGroups.legalEntity",
    docs: [
      doc("company.legalEntity.name", "company_legal_entity_name"),
      doc("company.legalEntity.legalFormCode", "company_legal_entity_legal_form_code"),
      doc("company.legalEntity.legalFormOther", "company_legal_entity_legal_form_other"),
      doc("company.legalEntity.commercialRegister", "company_legal_entity_commercial_register"),
      doc("company.legalEntity.vatId", "company_legal_entity_vat_id"),
      doc("company.legalEntity.taxNumber", "company_legal_entity_tax_number"),
      doc("company.legalEntity.eori", "company_legal_entity_eori"),
      doc("company.legalEntity.businessId", "company_legal_entity_business_id"),
      doc("company.legalEntity.otherTaxId", "company_legal_entity_other_tax_id"),
    ],
  },
  {
    groupI18nKey: "templates.variables.placeholderGroups.bank",
    docs: [
      doc("company.bank.accountHolder", "company_bank_account_holder"),
      doc("company.bank.iban", "company_bank_iban"),
      doc("company.bank.bic", "company_bank_bic"),
      doc("company.bank.bankName", "company_bank_bank_name"),
      doc("company.bank.currencyCode", "company_bank_currency_code"),
      doc("company.bank.accountLabel", "company_bank_account_label"),
      doc("company.bank.correspondentBankName", "company_bank_correspondent_bank_name"),
      doc("company.bank.correspondentSwift", "company_bank_correspondent_swift"),
      doc("company.bank.correspondentAccount", "company_bank_correspondent_account"),
      doc("company.bank.correspondentCurrency", "company_bank_correspondent_currency"),
    ],
  },
  {
    groupI18nKey: "templates.variables.placeholderGroups.branding",
    docs: [
      doc("company.branding.display_name", "company_branding_display_name"),
      doc("company.branding.primary_color", "company_branding_primary_color"),
      doc("company.branding.secondary_color", "company_branding_secondary_color"),
      doc("company.branding.accent_color", "company_branding_accent_color"),
      doc("company.branding.logoUrl", "company_branding_logo_url"),
      doc("company.branding.use_letterhead_pdf", "company_branding_use_letterhead_pdf"),
      doc("company.branding.documentHeader", "company_branding_document_header"),
      doc("company.branding.documentFooter", "company_branding_document_footer"),
      doc("brand.primaryColor", "brand_primary_color"),
    ],
  },
  {
    groupI18nKey: "templates.variables.placeholderGroups.template",
    docs: [doc("template.name", "template_name")],
  },
  {
    groupI18nKey: "templates.variables.placeholderGroups.customer",
    docs: [
      doc("customer.name", "customer_name"),
      doc("customer.legalName", "customer_legal_name"),
      doc("customer.vatId", "customer_vat_id"),
      doc("customer.taxNumber", "customer_tax_number"),
      doc("customer.tax.vat", "customer_tax_vat"),
      doc("customer.tax.tax_number", "customer_tax_tax_number"),
      doc("customer.tax.business_id", "customer_tax_business_id"),
      doc("customer.partyNumber", "customer_party_number"),
      doc("customer.number", "customer_party_number"),
      doc("customer.paymentTerms", "customer_payment_terms"),
      doc("customer.custom.bezeichnung", "customer_custom_field"),
      doc("customer.street", "customer_street"),
      doc("customer.zip", "customer_zip"),
      doc("customer.city", "customer_city"),
      doc("customer.country", "customer_country"),
      doc("customer.contact", "customer_contact"),
    ],
  },
  {
    groupI18nKey: "templates.variables.placeholderGroups.vendor",
    docs: [
      doc("vendor.name", "vendor_name"),
      doc("vendor.legalName", "vendor_legal_name"),
      doc("vendor.vatId", "vendor_vat_id"),
      doc("vendor.taxNumber", "vendor_tax_number"),
      doc("vendor.tax.vat", "vendor_tax_vat"),
      doc("vendor.tax.tax_number", "vendor_tax_tax_number"),
      doc("vendor.tax.business_id", "vendor_tax_business_id"),
      doc("vendor.partyNumber", "vendor_party_number"),
      doc("vendor.paymentTerms", "vendor_payment_terms"),
      doc("vendor.custom.bezeichnung", "vendor_custom_field"),
    ],
  },
  // Mail-Modul (Phase 6): Werte kommen aus den Entity-Links des Compose-Dialogs
  {
    groupI18nKey: "templates.variables.placeholderGroups.project",
    docs: [
      doc("project.name", "project_name"),
      doc("project.number", "project_number"),
    ],
  },
  {
    groupI18nKey: "templates.variables.placeholderGroups.recipient",
    docs: [
      doc("recipient.name", "recipient_name"),
      doc("recipient.firstname", "recipient_firstname"),
      doc("recipient.email", "recipient_email"),
    ],
  },
  {
    groupI18nKey: "templates.variables.placeholderGroups.contact",
    docs: [
      doc("user.name", "user_name"),
      doc("user.email", "user_email"),
      doc("user.phone", "user_phone"),
      doc("user.jobTitle", "user_job_title"),
      doc("user.department", "user_department"),
      doc("personal.block", "personal_block"),
    ],
  },
  {
    groupI18nKey: "templates.variables.placeholderGroups.employee",
    docs: [doc("employee.name", "employee_name")],
  },
  {
    groupI18nKey: "templates.variables.placeholderGroups.timesheet",
    docs: [
      doc("timesheet.month", "timesheet_month"),
      doc("timesheet.year", "timesheet_year"),
      doc("timesheet.version", "timesheet_version"),
    ],
  },
];

export const DOCUMENT_TEMPLATE_PLACEHOLDER_DOCS: DocumentTemplatePlaceholderDoc[] =
  DOCUMENT_TEMPLATE_PLACEHOLDER_GROUPS.flatMap((g) => g.docs);

export function documentTemplatePlaceholderToken(key: string): string {
  return `{{${key}}}`;
}

/** Variablen, die im HTML-Briefpapier vorkommen. In den Einstellungen sichtbar, nicht nur in der Hilfe. */
export const LETTERHEAD_HTML_VARIABLE_GROUPS: DocumentTemplatePlaceholderGroup[] = [
  {
    groupI18nKey: "templates.variables.placeholderGroups.document",
    docs: [
      doc("document.body", "document_body"),
      doc("document.number", "document_number"),
      doc("document.subject", "document_subject"),
      doc("document.type", "document_type"),
      doc("document.date", "document_date"),
      doc("document.dueDate", "document_due_date"),
      doc("document.validUntil", "document_valid_until"),
      doc("document.customerOrderNumber", "document_customer_order_number"),
      doc("document.customerOrderDate", "document_customer_order_date"),
      doc("document.status", "document_status"),
    ],
  },
  {
    groupI18nKey: "templates.variables.placeholderGroups.company",
    docs: [
      doc("company.name", "company_name"),
      doc("company.legalForm", "company_legal_form"),
      doc("company.street", "company_street"),
      doc("company.zip", "company_zip"),
      doc("company.city", "company_city_legacy"),
      doc("company.country", "company_country"),
      doc("company.email", "company_email"),
      doc("company.phone", "company_phone"),
      doc("company.vatId", "company_vat_id"),
      doc("company.businessId", "company_business_id"),
      doc("company.register", "company_register"),
      doc("company.registrationNo", "company_registration_no"),
    ],
  },
  {
    groupI18nKey: "templates.variables.placeholderGroups.bank",
    docs: [
      doc("company.bank.accountHolder", "company_bank_account_holder"),
      doc("company.bank.iban", "company_bank_iban"),
      doc("company.bank.bic", "company_bank_bic"),
      doc("company.bank.bankName", "company_bank_bank_name"),
      doc("company.bank.currencyCode", "company_bank_currency_code"),
      doc("company.bank.correspondentBankName", "company_bank_correspondent_bank_name"),
      doc("company.bank.correspondentSwift", "company_bank_correspondent_swift"),
      doc("company.bank.correspondentAccount", "company_bank_correspondent_account"),
      doc("company.bank.correspondentCurrency", "company_bank_correspondent_currency"),
    ],
  },
  {
    groupI18nKey: "templates.variables.placeholderGroups.branding",
    docs: [
      doc("company.branding.logoUrl", "company_branding_logo_url"),
      doc("brand.primaryColor", "brand_primary_color"),
    ],
  },
  {
    groupI18nKey: "templates.variables.placeholderGroups.customer",
    docs: [
      doc("customer.name", "customer_name"),
      doc("customer.number", "customer_party_number"),
      doc("customer.legalName", "customer_legal_name"),
      doc("customer.vatId", "customer_vat_id"),
      doc("customer.street", "customer_street"),
      doc("customer.zip", "customer_zip"),
      doc("customer.city", "customer_city"),
      doc("customer.country", "customer_country"),
      doc("customer.contact", "customer_contact"),
    ],
  },
  {
    groupI18nKey: "templates.variables.placeholderGroups.contact",
    docs: [
      doc("user.name", "user_name"),
      doc("user.email", "user_email"),
      doc("user.phone", "user_phone"),
      doc("user.jobTitle", "user_job_title"),
      doc("user.department", "user_department"),
      doc("personal.block", "personal_block"),
    ],
  },
];
