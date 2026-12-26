/**
 * Legal Publish Validation
 * Spec: easy_erp_p1_1_jurisdiction_publish_validation_admin_exposure_cursor_spec.json
 * Spec: easy_erp_p1_2_legal_authoring_acceptance_release_readiness_cursor_spec.json
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type PublishCheckSeverity = "error" | "warning" | "info";

export type PublishCheckItem = {
  key: string;
  severity: PublishCheckSeverity;
  message: string;
  field: string | null;
};

export type PublishCheckResult = {
  isPublishable: boolean;
  jurisdictionCode: string;
  documentKind: string;
  versionId: string;
  checkedFields: string[];
  errors: string[];
  warnings: string[];
  items: PublishCheckItem[];
  checkedAt: string;
  placeholderFindings?: PlaceholderFinding[];
};

export type PlaceholderFinding = {
  marker: string;
  severity: "error" | "warning";
  field: string | null;
  excerpt?: string;
};

/** Kritische Marker blockieren Publish als error */
const CRITICAL_PLACEHOLDER_MARKERS = [
  "TODO",
  "FIXME",
  "[COMPANY]",
  "[ADDRESS]",
  "[PHONE]",
  "[EMAIL]",
  "{{TODO}}",
  "XXX",
];

/** Weitere Marker erzeugen mindestens warning */
const WARNING_PLACEHOLDER_MARKERS = [
  "lorem ipsum",
  "placeholder",
  "tbd",
  "coming soon",
];

/**
 * Erkennt Placeholder-Marker im Text.
 * Spec: placeholder_blocker_rules
 */
export function detectPlaceholderContent(text: string | null | undefined): PlaceholderFinding[] {
  const findings: PlaceholderFinding[] = [];
  if (!text || typeof text !== "string") return findings;

  const content = text;
  const contentLower = content.toLowerCase();

  for (const marker of CRITICAL_PLACEHOLDER_MARKERS) {
    const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(escaped, "gi");
    const match = content.match(re);
    if (match) {
      const excerpt = content.slice(
        Math.max(0, content.toLowerCase().indexOf(marker.toLowerCase()) - 20),
        content.toLowerCase().indexOf(marker.toLowerCase()) + marker.length + 40
      );
      findings.push({
        marker,
        severity: "error",
        field: null,
        excerpt: excerpt.length > 80 ? excerpt.slice(0, 80) + "…" : excerpt,
      });
    }
  }

  for (const marker of WARNING_PLACEHOLDER_MARKERS) {
    const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(escaped, "gi");
    const match = content.match(re);
    if (match) {
      const idx = contentLower.indexOf(marker.toLowerCase());
      const excerpt =
        idx >= 0
          ? content.slice(Math.max(0, idx - 20), idx + marker.length + 40)
          : undefined;
      findings.push({
        marker,
        severity: "warning",
        field: null,
        excerpt: excerpt && excerpt.length > 80 ? excerpt.slice(0, 80) + "…" : excerpt,
      });
    }
  }

  return findings;
}

const SUPPORTED_JURISDICTIONS = ["DE", "AT", "CH", "GB", "ES", "FR", "IT", "NL", "PL", "RU"];
const DOCUMENT_KINDS = [
  "about",
  "legal_notice",
  "privacy_notice",
  "terms",
  "licenses",
  "accessibility",
  "security",
];

const ALLOWED_LOCALES_BY_JURISDICTION: Record<string, string[]> = {
  DE: ["de", "en"],
  AT: ["de", "en"],
  CH: ["de", "fr", "it", "en"],
  GB: ["en"],
  ES: ["es", "en"],
  FR: ["fr", "en"],
  IT: ["it", "en"],
  NL: ["nl", "en"],
  PL: ["pl", "en"],
  RU: ["ru", "en"],
};

export const PUBLISHER_REQUIRED_FIELDS_BY_JURISDICTION: Record<string, string[]> = {
  DE: [
    "legal_name",
    "legal_form",
    "street",
    "postal_code",
    "city",
    "country_code",
    "contact_email",
    "representatives",
  ],
  AT: [
    "legal_name",
    "legal_form",
    "street",
    "postal_code",
    "city",
    "country_code",
    "contact_email",
    "representatives",
  ],
  CH: ["legal_name", "street", "postal_code", "city", "country_code", "contact_email"],
  GB: ["registered_name", "registered_office_address", "contact_email"],
  ES: ["legal_name", "street", "postal_code", "city", "country_code", "contact_email"],
  FR: ["legal_name", "street", "postal_code", "city", "country_code", "contact_email"],
  IT: ["legal_name", "street", "postal_code", "city", "country_code", "contact_email"],
  NL: ["legal_name", "street", "postal_code", "city", "country_code", "contact_email"],
  PL: ["legal_name", "street", "postal_code", "city", "country_code", "contact_email"],
  RU: ["legal_name", "street", "postal_code", "city", "country_code", "contact_email"],
};

const PRIVACY_SECTIONS_BY_FAMILY: Record<string, string[]> = {
  EU_GDPR_FAMILY: [
    "Verantwortlicher",
    "Administrator",
    "Zwecke",
    "Finalités",
    "Doeleinden",
    "Finalità",
    "Cele",
    "Rechtsgrundlagen",
    "Bases juridiques",
    "Rechtsgronden",
    "Basi giuridiche",
    "Podstawy prawne",
    "Empfänger",
    "Destinataires",
    "Ontvangers",
    "Destinatari",
    "Odbiorcy",
    "Speicherdauer",
    "Conservation",
    "Bewaartermijn",
    "Conservazione",
    "Okres przechowywania",
    "Rechte",
    "Droits",
    "Rechten",
    "Diritti",
    "Prawa",
    "Beschwerde",
    "Reklamation",
    "Complaint",
  ],
  GB: [
    "Who we are",
    "What personal data we use",
    "Why we use personal data",
    "Our lawful bases",
    "Who we share data with",
    "How long we keep data",
    "Your rights",
  ],
  CH: [
    "Verantwortliches Unternehmen",
    "Fournisseur responsabile",
    "Titolare responsabile",
    "Zweck der Bearbeitung",
    "Kategorien von Personendaten",
    "Weitergabe",
    "Aufbewahrung",
    "Rechte",
  ],
  RU: [
    "Общие положения",
    "Оператор персональных данных",
    "Цели обработки персональных данных",
    "Категории персональных данных",
    "Условия и способы обработки",
    "Передача третьим лицам",
    "Права субъекта персональных данных",
  ],
};

const EU_GDPR_JURISDICTIONS = ["DE", "AT", "ES", "FR", "IT", "NL", "PL"];

function getPublisherValue(
  pub: Record<string, unknown> | null,
  field: string
): string | null | undefined {
  if (!pub) return undefined;
  const v = pub[field];
  if (v == null) return null;
  return String(v).trim() || null;
}

function getPublisherValueOrFormatted(
  pub: Record<string, unknown> | null,
  field: string
): string | null | undefined {
  if (!pub) return undefined;
  if (field === "registered_name") return getPublisherValue(pub, "legal_name");
  if (field === "registered_office_address") {
    const street = getPublisherValue(pub, "street");
    const postal = getPublisherValue(pub, "postal_code");
    const city = getPublisherValue(pub, "city");
    const country = getPublisherValue(pub, "country_code");
    if (!street && !postal && !city && !country) return null;
    return [street, `${postal ?? ""} ${city ?? ""}`.trim(), country]
      .filter(Boolean)
      .join(", ");
  }
  return getPublisherValue(pub, field);
}

function addItem(
  items: PublishCheckItem[],
  errors: string[],
  warnings: string[],
  key: string,
  severity: PublishCheckSeverity,
  message: string,
  field: string | null
) {
  items.push({ key, severity, message, field });
  if (severity === "error") errors.push(message);
  else if (severity === "warning") warnings.push(message);
}

export async function validateJurisdictionDocumentForPublish(
  supabase: SupabaseClient,
  versionId: string,
  jurisdictionCode: string,
  documentKind: string
): Promise<PublishCheckResult> {
  const items: PublishCheckItem[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];
  const checkedFields: string[] = [];
  const now = new Date().toISOString();

  if (!SUPPORTED_JURISDICTIONS.includes(jurisdictionCode)) {
    addItem(
      items,
      errors,
      warnings,
      "jurisdiction_supported",
      "error",
      `Jurisdiction ${jurisdictionCode} is not supported`,
      null
    );
    return {
      isPublishable: false,
      jurisdictionCode,
      documentKind,
      versionId,
      checkedFields,
      errors,
      warnings,
      items,
      checkedAt: now,
    };
  }

  if (!DOCUMENT_KINDS.includes(documentKind)) {
    addItem(
      items,
      errors,
      warnings,
      "document_kind_supported",
      "error",
      `Document kind ${documentKind} is not supported`,
      null
    );
    return {
      isPublishable: false,
      jurisdictionCode,
      documentKind,
      versionId,
      checkedFields,
      errors,
      warnings,
      items,
      checkedAt: now,
    };
  }

  const { data: version, error: verErr } = await supabase
    .schema("legal")
    .from("legal_document_versions")
    .select(
      "id, legal_document_id, jurisdiction_code, status, effective_from, change_summary, contains_placeholder_content"
    )
    .eq("id", versionId)
    .single();

  if (verErr || !version) {
    addItem(
      items,
      errors,
      warnings,
      "version_exists",
      "error",
      "Version not found",
      null
    );
    return {
      isPublishable: false,
      jurisdictionCode,
      documentKind,
      versionId,
      checkedFields,
      errors,
      warnings,
      items,
      checkedAt: now,
    };
  }

  if (version.jurisdiction_code !== jurisdictionCode) {
    addItem(
      items,
      errors,
      warnings,
      "version_matches_document",
      "error",
      `Version jurisdiction ${version.jurisdiction_code} does not match ${jurisdictionCode}`,
      null
    );
  }

  // P1.2: change_summary required for publish
  checkedFields.push("change_summary");
  if (!version.change_summary || !String(version.change_summary).trim()) {
    addItem(
      items,
      errors,
      warnings,
      "change_summary_present",
      "error",
      "change_summary must not be empty for publish",
      "change_summary"
    );
  }

  // P1.2: contains_placeholder_content on version blocks publish
  checkedFields.push("contains_placeholder_content");
  if (version.contains_placeholder_content === true) {
    addItem(
      items,
      errors,
      warnings,
      "no_placeholder_content_version",
      "error",
      "Version has contains_placeholder_content=true; publish blocked",
      "contains_placeholder_content"
    );
  }

  const { data: doc } = await supabase
    .schema("legal")
    .from("legal_documents")
    .select("id, jurisdiction_code, document_kind")
    .eq("id", version.legal_document_id)
    .single();

  if (!doc || doc.jurisdiction_code !== jurisdictionCode || doc.document_kind !== documentKind) {
    addItem(
      items,
      errors,
      warnings,
      "version_matches_document",
      "error",
      "Version does not belong to the specified document",
      null
    );
  }

  const allowedLocales = ALLOWED_LOCALES_BY_JURISDICTION[jurisdictionCode] ?? [];
  const { data: locales } = await supabase
    .schema("legal")
    .from("legal_document_locales")
    .select("id, locale, title, content_markdown, status, contains_placeholder_content")
    .eq("legal_document_version_id", versionId)
    .eq("status", "published");

  const publishableLocales = (locales ?? []).filter(
    (l) => allowedLocales.includes(l.locale) && l.status === "published"
  );

  // P1.2: locale contains_placeholder_content blocks publish
  for (const loc of publishableLocales) {
    if (loc.contains_placeholder_content === true) {
      addItem(
        items,
        errors,
        warnings,
        "no_placeholder_content_locale",
        "error",
        `Locale ${loc.locale} has contains_placeholder_content=true; publish blocked`,
        `locale.${loc.locale}.contains_placeholder_content`
      );
    }
  }

  // P1.2: detect placeholder markers in content
  const placeholderFindings: PlaceholderFinding[] = [];
  for (const loc of publishableLocales) {
    const findings = detectPlaceholderContent(loc.content_markdown);
    for (const f of findings) {
      placeholderFindings.push({
        ...f,
        field: f.field ?? `locale.${loc.locale}.content_markdown`,
      });
      if (f.severity === "error") {
        addItem(
          items,
          errors,
          warnings,
          "placeholder_marker_critical",
          "error",
          `Critical placeholder marker "${f.marker}" found in locale ${loc.locale}`,
          `locale.${loc.locale}.content_markdown`
        );
      } else {
        addItem(
          items,
          errors,
          warnings,
          "placeholder_marker_warning",
          "warning",
          `Placeholder marker "${f.marker}" found in locale ${loc.locale}`,
          `locale.${loc.locale}.content_markdown`
        );
      }
    }
  }

  // P1.2: empty or heading-only content blocks publish
  for (const loc of publishableLocales) {
    const md = (loc.content_markdown ?? "").trim();
    if (!md) {
      addItem(
        items,
        errors,
        warnings,
        "content_present",
        "error",
        `Content is empty for locale ${loc.locale}`,
        `locale.${loc.locale}.content_markdown`
      );
    } else {
      const withoutHeadings = md.replace(/^#+\s+.*$/gm, "").replace(/^[-*]\s*$/gm, "").trim();
      if (!withoutHeadings || withoutHeadings.length < 20) {
        addItem(
          items,
          errors,
          warnings,
          "content_substantial",
          "error",
          `Content for locale ${loc.locale} appears to be empty or heading-only`,
          `locale.${loc.locale}.content_markdown`
        );
      }
    }
  }

  if (publishableLocales.length === 0) {
    addItem(
      items,
      errors,
      warnings,
      "allowed_locale_present",
      "error",
      `At least one publishable locale for ${jurisdictionCode} (${allowedLocales.join(", ")}) must be present`,
      null
    );
  }

  const checkedLocaleFields: string[] = [];
  for (const loc of publishableLocales) {
    if (!loc.title || !String(loc.title).trim()) {
      addItem(
        items,
        errors,
        warnings,
        "title_present",
        "error",
        `Title is empty for locale ${loc.locale}`,
        `locale.${loc.locale}.title`
      );
    }
    checkedLocaleFields.push(`locale.${loc.locale}.title`);

    if (!loc.content_markdown || !String(loc.content_markdown).trim()) {
      addItem(
        items,
        errors,
        warnings,
        "content_present",
        "error",
        `Content is empty for locale ${loc.locale}`,
        `locale.${loc.locale}.content_markdown`
      );
    }
    checkedLocaleFields.push(`locale.${loc.locale}.content_markdown`);
  }
  checkedFields.push(...checkedLocaleFields);

  const { data: publisher } = await supabase
    .schema("legal")
    .from("system_publishers")
    .select("*")
    .eq("code", "easy_erp")
    .single();

  if (!publisher) {
    addItem(
      items,
      errors,
      warnings,
      "publisher_profile_present",
      "error",
      "System publisher profile not found",
      null
    );
  } else {
    const requiredFields =
      PUBLISHER_REQUIRED_FIELDS_BY_JURISDICTION[jurisdictionCode] ?? [];
    for (const field of requiredFields) {
      const val = getPublisherValueOrFormatted(
        publisher as Record<string, unknown>,
        field
      );
      checkedFields.push(`publisher.${field}`);
      if (val == null || val === "") {
        addItem(
          items,
          errors,
          warnings,
          "provider_fields_complete",
          "error",
          `Required publisher field missing: ${field}`,
          `publisher.${field}`
        );
      }
    }
  }

  if (["privacy_notice", "terms"].includes(documentKind)) {
    checkedFields.push("effective_from");
    if (!version.effective_from) {
      addItem(
        items,
        errors,
        warnings,
        "effective_from_present",
        "error",
        "effective_from must be set for privacy_notice and terms",
        "effective_from"
      );
    }
  }

  if (documentKind === "privacy_notice" && publishableLocales.length > 0) {
    const family =
      jurisdictionCode === "GB"
        ? "GB"
        : jurisdictionCode === "CH"
          ? "CH"
          : jurisdictionCode === "RU"
            ? "RU"
            : "EU_GDPR_FAMILY";
    const sections = PRIVACY_SECTIONS_BY_FAMILY[family] ?? PRIVACY_SECTIONS_BY_FAMILY.EU_GDPR_FAMILY;
    const content = publishableLocales.map((l) => l.content_markdown ?? "").join("\n");
    const contentLower = content.toLowerCase();
    const found = sections.filter((s) =>
      contentLower.includes(s.toLowerCase().split("/")[0])
    );
    if (found.length < Math.min(3, sections.length)) {
      addItem(
        items,
        errors,
        warnings,
        "privacy_sections_present",
        "error",
        `Privacy notice must contain minimum required sections for ${jurisdictionCode}`,
        null
      );
    }
    checkedFields.push("privacy_sections");
  }

  // P1.2: licenses – wenn keine aktiven notices, warning
  if (documentKind === "licenses") {
    const { count } = await supabase
      .schema("legal")
      .from("third_party_notices")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true);
    if (!count || count === 0) {
      addItem(
        items,
        errors,
        warnings,
        "licenses_notices_state",
        "warning",
        "No active third-party notices; public fallback will be shown",
        null
      );
    }
    checkedFields.push("licenses_notices");
  }

  if (documentKind === "security" && publisher) {
    const pub = publisher as Record<string, unknown>;
    const securityEmail = getPublisherValue(pub, "security_email");
    if (!securityEmail && publishableLocales.length > 0) {
      const hasInContent = publishableLocales.some((l) =>
        /security|sicherheit|contact|kontakt/i.test(l.content_markdown ?? "")
      );
      if (!hasInContent) {
        addItem(
          items,
          errors,
          warnings,
          "security_contact_present",
          "warning",
          "Security contact (security_email or in content) recommended",
          "publisher.security_email"
        );
      }
    }
    checkedFields.push("security_contact");
  }

  return {
    isPublishable: errors.length === 0,
    jurisdictionCode,
    documentKind,
    versionId,
    checkedFields: [...new Set(checkedFields)],
    errors,
    warnings,
    items,
    checkedAt: now,
    placeholderFindings: placeholderFindings.length > 0 ? placeholderFindings : undefined,
  };
}
