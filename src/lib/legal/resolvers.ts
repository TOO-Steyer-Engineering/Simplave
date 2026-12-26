/**
 * Legal Compliance – Resolver functions
 * Spec: easy_erp_legal_compliance_initial_cursor_spec.json
 * Spec: easy_erp_p1_multijurisdiction_legal_profiles_cursor_spec.json
 * Spec: easy_erp_p1_2_legal_authoring_acceptance_release_readiness_cursor_spec.json
 * Spec: easy_erp_p1_3_jurisdiction_content_pack_completion_legal_ops_cursor_spec.json
 * Spec: easy_erp_p1_4_country_specific_legal_text_authoring_source_traceability_cursor_spec.json
 * Spec: easy_erp_p1_5_jurisdiction_drafting_execution_review_staging_cursor_spec.json
 * Spec: easy_erp_p1_6_jurisdiction_text_production_internal_qa_pre_legal_freeze_cursor_spec.json
 * Spec: easy_erp_p1_7_final_jurisdiction_content_assembly_signoff_handover_cursor_spec.json
 * Spec: easy_erp_p1_8_external_legal_review_workflow_counsel_feedback_post_review_resolution_cursor_spec.json
 * Spec: easy_erp_p1_9_legal_review_closure_decision_logging_production_release_control_cursor_spec.json
 * Spec: easy_erp_p2_0_legal_runtime_activation_tenant_rollout_operations_cursor_spec.json
 * Spec: easy_erp_p2_1_user_facing_legal_enforcement_tenant_self_service_runtime_ux_cursor_spec.json
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { validateJurisdictionDocumentForPublish as validatePublish } from "./validate-publish";
import { computeEscalationSeverity } from "./escalation";
import { getEffectiveTenantLegalRuntimePolicy } from "./policy-resolution";

export type { PublishCheckResult, PublishCheckItem, PublishCheckSeverity } from "./validate-publish";

export type LegalDocumentContent = {
  id: string;
  locale: string;
  title: string;
  summary: string | null;
  content_markdown: string;
  status: string;
  version_id: string;
  jurisdiction_code?: string;
  document_kind?: string;
};

export type FooterLink = {
  slug: string;
  document_type: string;
  document_kind?: string;
  label_key: string;
  label?: string;
  sort_order: number;
};

export type MustAcceptResult = {
  must_accept: boolean;
  version_id: string | null;
  document_type: string;
  acceptance_requirement_mode?: string;
};

export type ResolvedJurisdictionInfo = {
  jurisdictionCode: string;
  locale: string;
  resolutionSource:
    | "tenant_override"
    | "company_country"
    | "locale_default"
    | "hard_fallback";
  defaultJurisdictionForLocale: string;
  companyCountryCode: string | null;
};

export type JurisdictionDocumentAdminItem = {
  id: string;
  jurisdictionCode: string;
  documentKind: string;
  documentType: string;
  slug: string;
  currentVersionLabel: string | null;
  status: string | null;
  availableLocales: string[];
  publishedAt: string | null;
  effectiveFrom: string | null;
  publishCheckSummary: "passed" | "failed" | "warnings" | "not-run" | null;
};

export type AcceptanceStatusItem = {
  documentKind: string;
  jurisdictionCode: string;
  currentVersionId: string | null;
  currentVersionLabel: string | null;
  accepted: boolean;
  acceptedAt: string | null;
  acceptedVersionId: string | null;
};

export type AcceptanceHistoryItem = {
  documentKind: string;
  jurisdictionCode: string;
  versionId: string;
  versionLabel: string;
  effectiveFrom: string | null;
  publishedAt: string | null;
  isCurrent: boolean;
  acceptedAt: string | null;
};

export type JurisdictionReleaseChecklistItem = {
  key: string;
  label: string;
  status: "pass" | "warning" | "fail";
  message: string;
};

export type JurisdictionReleaseStatus = {
  jurisdictionCode: string;
  status: "not_ready" | "partially_ready" | "ready_for_legal_review";
  score: number;
  items: JurisdictionReleaseChecklistItem[];
  checkedAt: string;
};

export type ThirdPartyNoticesPublicState = {
  notices: Array<{
    id: string;
    packageName: string;
    packageVersion: string | null;
    licenseName: string;
    copyrightNotice: string | null;
    sourceUrl: string | null;
    noticeText: string | null;
  }>;
  publicFallbackRequired: boolean;
};

export type ContentPackCompletenessItem = {
  jurisdictionCode: string;
  documentKind: string;
  status: "missing" | "partial" | "complete";
  requiredSectionsTotal: number;
  requiredSectionsPresent: number;
  missingSectionKeys: string[];
  hasPublishedCurrentVersion: boolean;
  hasPlaceholderRisk: boolean;
};

export type GlossaryCompletenessItem = {
  jurisdictionCode: string;
  status: "missing" | "partial" | "complete";
  requiredEntriesTotal: number;
  requiredEntriesPresent: number;
  missingGlossaryKeys: string[];
};

export type LegalOpsDashboardItem = {
  jurisdictionCode: string;
  packStatus: "draft" | "in_progress" | "review" | "ready_for_legal_review";
  documentCompleteness: ContentPackCompletenessItem[];
  glossaryCompleteness: GlossaryCompletenessItem;
  publisherProfileComplete: boolean;
  releaseReadinessStatus: "not_ready" | "partially_ready" | "ready_for_legal_review";
  usesLicenseFallback: boolean;
  missingDocumentKinds: string[];
};

export type LegalSectionItem = {
  id?: string;
  sectionKey: string;
  sectionLabel: string;
  locale: string;
  status: "draft" | "review" | "published";
  isRequired: boolean;
  hasPlaceholderRisk: boolean;
  hasSources: boolean;
  missingSource: boolean;
  /** P1.6 */
  productionStatus?: string;
  qaStatus?: string;
  ownerUserId?: string | null;
  qaNote?: string | null;
  qaCheckedAt?: string | null;
};

export type SourceTraceabilityItem = {
  sourceId: string;
  sourceType: string;
  sourceTitle: string;
  sourceUrl: string | null;
  isPrimarySource: boolean;
  checkedAt: string | null;
  sourceRole: string;
  needsLegalReview: boolean;
};

export type TerminologyReviewItem = {
  jurisdictionCode: string;
  termKey: string;
  preferredLabel: string;
  alternateLabels: string[];
  status: "draft" | "review" | "approved";
  sourceConfidence: "low" | "medium" | "high" | null;
};

export type LegalReviewPackage = {
  jurisdictionCode: string;
  publisherProfileComplete: boolean;
  releaseReadinessStatus: "not_ready" | "partially_ready" | "ready_for_legal_review";
  documents: Array<{
    documentKind: string;
    sectionCompleteness: LegalSectionItem[];
    changeSummaries: string[];
  }>;
  glossary: Array<{ key: string; label: string; status: string }>;
  sources: SourceTraceabilityItem[];
  openIssues: string[];
};

/** P1.5 – Drafting Progress & Review Staging */
export type DraftingProgressItem = {
  jurisdictionCode: string;
  documentKind: string;
  locale: string | null;
  draftingStatus:
    | "not_started"
    | "in_progress"
    | "content_complete"
    | "internally_reviewed"
    | "ready_for_legal_review";
  progressPercent: number;
  ownerUserId: string | null;
  lastWorkedAt: string | null;
};

export type SourceCoverageItem = {
  jurisdictionCode: string;
  documentKind: string;
  locale: string | null;
  requiredSectionsTotal: number;
  requiredSectionsWithAnySource: number;
  requiredSectionsWithPrimarySource: number;
  requiredGlossaryTermsTotal: number;
  requiredGlossaryTermsWithSource: number;
  uncheckedSourcesCount: number;
  sourceGapIssuesCount: number;
  coveragePercent: number;
};

export type LegalOpenIssueItem = {
  id: string;
  jurisdictionCode: string;
  documentKind: string | null;
  locale: string | null;
  sectionKey: string | null;
  glossaryTermKey: string | null;
  issueCategory: string;
  priority: "low" | "medium" | "high" | "critical";
  status: "open" | "in_progress" | "blocked" | "resolved" | "wont_fix";
  title: string;
  blockingForReview: boolean;
  sourceGap: boolean;
  ownerUserId: string | null;
};

export type LegalReviewStagingItem = {
  jurisdictionCode: string;
  stageStatus:
    | "not_ready"
    | "drafting_in_progress"
    | "ready_for_internal_review"
    | "internally_reviewed"
    | "ready_for_legal_review"
    | "frozen_for_legal_review";
  latestSnapshotId: string | null;
  openBlockingIssuesCount: number;
  coveragePercent: number;
  progressPercent: number;
};

/** P1.6 – Internal QA & Pre-Legal Freeze */
export type InternalQACheckResult = {
  jurisdictionCode: string;
  documentKind: string;
  checkKey: string;
  severity: "info" | "warning" | "fail";
  status: "pass" | "warning" | "fail";
  message: string;
};

export type ConsistencyFindingItem = {
  id: string;
  jurisdictionCode: string;
  findingKey: string;
  severity: "warning" | "fail";
  status: "open" | "resolved";
  message: string;
  relatedDocumentKinds: string[];
  relatedSectionKeys: string[];
};

export type PreLegalFreezeStatusItem = {
  jurisdictionCode: string;
  preLegalFreezeStatus:
    | "not_ready"
    | "needs_qa"
    | "qa_passed_pending_freeze"
    | "pre_legal_frozen";
  coveragePercent: number;
  blockingIssuesCount: number;
  failConsistencyFindingsCount: number;
  requiredDocsQAPassed: boolean;
  latestFreezeSnapshotId: string | null;
};

export type JurisdictionDocumentAdminDetail = {
  document: {
    id: string;
    jurisdictionCode: string;
    documentKind: string;
    documentType: string;
    slug: string;
  };
  versions: Array<{
    id: string;
    versionLabel: string;
    status: string;
    effectiveFrom: string | null;
    publishedAt: string | null;
    publishedBy: string | null;
    archivedBy: string | null;
    publishCheckResult: unknown;
    changeSummary: string | null;
    reviewedBy: string | null;
    reviewedAt: string | null;
    containsPlaceholderContent: boolean;
    authoringStatusNote: string | null;
    internalQaStatus?: string;
  }>;
  locales: Array<{
    versionId: string;
    locale: string;
    title: string;
    status: string;
  }>;
  publisherRequirements: string[];
  previewContent: { locale: string; title: string; contentMarkdown: string } | null;
};

/** resolveEffectiveJurisdiction – Reihenfolge: tenant_legal_profiles → company_country_code → default_locale_to_jurisdiction → Fallback GB/DE */
export async function resolveEffectiveJurisdiction(
  supabase: SupabaseClient,
  tenantId: string | null,
  companyCountryCode: string | null,
  locale: string
): Promise<string> {
  const { data, error } = await supabase.rpc("resolve_effective_jurisdiction", {
    p_tenant_id: tenantId,
    p_company_country_code: companyCountryCode,
    p_locale: locale,
  });
  if (error) throw new Error(error.message);
  return (data as string) ?? "DE";
}

async function getCurrentLegalDocumentFallback(
  supabase: SupabaseClient,
  jurisdictionCode: string,
  documentKind: string,
  locale: string
): Promise<LegalDocumentContent | null> {
  const [{ data: jurisdiction, error: jurisdictionError }, { data: document, error: documentError }] =
    await Promise.all([
      supabase
        .schema("legal")
        .from("legal_jurisdictions")
        .select("default_locale")
        .eq("code", jurisdictionCode)
        .maybeSingle(),
      supabase
        .schema("legal")
        .from("legal_documents")
        .select("id")
        .eq("jurisdiction_code", jurisdictionCode)
        .eq("document_kind", documentKind)
        .eq("is_active", true)
        .limit(1)
        .maybeSingle(),
    ]);

  if (jurisdictionError) throw new Error(jurisdictionError.message);
  if (documentError) throw new Error(documentError.message);
  if (!document?.id) return null;

  const { data: version, error: versionError } = await supabase
    .schema("legal")
    .from("legal_document_versions")
    .select("id")
    .eq("legal_document_id", document.id)
    .eq("is_current", true)
    .eq("status", "published")
    .limit(1)
    .maybeSingle();

  if (versionError) throw new Error(versionError.message);
  if (!version?.id) return null;

  const localePreference = Array.from(
    new Set(
      [locale, jurisdiction?.default_locale ?? null, "en", "de"].filter(
        (value): value is string => typeof value === "string" && value.trim().length > 0
      )
    )
  );

  const { data: localeRows, error: localeError } = await supabase
    .schema("legal")
    .from("legal_document_locales")
    .select("id, locale, title, summary, content_markdown, status")
    .eq("legal_document_version_id", version.id)
    .eq("status", "published")
    .in("locale", localePreference);

  if (localeError) throw new Error(localeError.message);
  if (!localeRows?.length) return null;

  const localePriority = new Map(localePreference.map((value, index) => [value, index]));
  const selectedLocale = [...localeRows].sort(
    (left, right) =>
      (localePriority.get(left.locale) ?? Number.MAX_SAFE_INTEGER) -
      (localePriority.get(right.locale) ?? Number.MAX_SAFE_INTEGER)
  )[0];

  if (!selectedLocale) return null;

  return {
    id: selectedLocale.id,
    locale: selectedLocale.locale,
    title: selectedLocale.title,
    summary: selectedLocale.summary,
    content_markdown: selectedLocale.content_markdown ?? "",
    status: selectedLocale.status,
    version_id: version.id,
    jurisdiction_code: jurisdictionCode,
    document_kind: documentKind,
  };
}

/** getCurrentLegalDocument – jurisdiction + documentKind + locale */
export async function getCurrentLegalDocument(
  supabase: SupabaseClient,
  jurisdictionCode: string,
  documentKind: string,
  locale: string
): Promise<LegalDocumentContent | null> {
  const { data, error } = await supabase.rpc("get_current_legal_document", {
    p_jurisdiction_code: jurisdictionCode,
    p_document_kind: documentKind,
    p_locale: locale,
  });
  if (error) {
    return getCurrentLegalDocumentFallback(
      supabase,
      jurisdictionCode,
      documentKind,
      locale
    );
  }
  return data as LegalDocumentContent | null;
}

/** getCurrentLegalDocumentByType – aktuelle veröffentlichte Sprachversion (backward compat, resolves jurisdiction from locale) */
export async function getCurrentLegalDocumentByType(
  supabase: SupabaseClient,
  documentType: string,
  locale: string,
  _surface?: string
): Promise<LegalDocumentContent | null> {
  const { data, error } = await supabase.rpc("get_current_legal_document_by_type", {
    p_document_type: documentType,
    p_locale: locale,
    p_surface: _surface ?? "settings",
  });
  if (error) throw new Error(error.message);
  return data as LegalDocumentContent | null;
}

/** listLegalDocumentsForFooter – Footer-Linkliste mit jurisdiction-spezifischen Labels */
export async function listLegalDocumentsForFooter(
  supabase: SupabaseClient,
  locale: string,
  _surface?: string,
  jurisdictionCode?: string | null
): Promise<FooterLink[]> {
  const { data, error } = await supabase.rpc("list_legal_documents_for_footer", {
    p_locale: locale,
    p_surface: _surface ?? "settings",
    p_jurisdiction_code: jurisdictionCode ?? null,
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as FooterLink[];
}

/** mustAcceptCurrentVersion – true wenn keine Acceptance für aktuelle Version existiert */
export async function mustAcceptCurrentVersion(
  supabase: SupabaseClient,
  userId: string,
  documentType: string
): Promise<MustAcceptResult | null> {
  const { data, error } = await supabase.rpc("must_accept_current_version", {
    p_user_id: userId,
    p_document_type: documentType,
  });
  if (error) throw new Error(error.message);
  return data as MustAcceptResult | null;
}

/** recordLegalAcceptance – idempotent, kein Duplikat bei erneutem Aufruf */
export async function recordLegalAcceptance(
  supabase: SupabaseClient,
  userId: string,
  tenantId: string | null,
  documentVersionId: string,
  locale: string,
  surface: string
): Promise<string> {
  const { data, error } = await supabase.rpc("record_legal_acceptance", {
    p_user_id: userId,
    p_tenant_id: tenantId,
    p_document_version_id: documentVersionId,
    p_locale: locale,
    p_surface: surface,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

/** validateJurisdictionDocumentForPublish – serverseitige Publish-Validierung */
export async function validateJurisdictionDocumentForPublish(
  supabase: SupabaseClient,
  versionId: string,
  jurisdictionCode: string,
  documentKind: string
) {
  return validatePublish(supabase, versionId, jurisdictionCode, documentKind);
}

/** getResolvedJurisdictionInfo – Auflösung mit resolutionSource */
export async function getResolvedJurisdictionInfo(
  supabase: SupabaseClient,
  tenantId: string | null,
  companyCountryCode: string | null,
  locale: string
): Promise<ResolvedJurisdictionInfo> {
  const supported = ["DE", "AT", "CH", "GB", "ES", "FR", "IT", "NL", "PL", "RU"];
  const localeToDefault: Record<string, string> = {
    de: "DE",
    en: "GB",
    es: "ES",
    fr: "FR",
    it: "IT",
    nl: "NL",
    pl: "PL",
    ru: "RU",
  };
  const loc = locale?.toLowerCase()?.trim() ?? "en";
  const defaultForLocale = localeToDefault[loc] ?? (loc === "en" ? "GB" : "DE");
  const hardFallback = loc === "en" ? "GB" : "DE";

  if (tenantId) {
    const { data: profile } = await supabase
      .schema("legal")
      .from("tenant_legal_profiles")
      .select("jurisdiction_code")
      .eq("tenant_id", tenantId)
      .single();
    if (profile?.jurisdiction_code) {
      return {
        jurisdictionCode: profile.jurisdiction_code,
        locale,
        resolutionSource: "tenant_override",
        defaultJurisdictionForLocale: defaultForLocale,
        companyCountryCode: companyCountryCode ?? null,
      };
    }
  }

  const cc = companyCountryCode?.trim().toUpperCase();
  if (cc && supported.includes(cc)) {
    return {
      jurisdictionCode: cc,
      locale,
      resolutionSource: "company_country",
      defaultJurisdictionForLocale: defaultForLocale,
      companyCountryCode: companyCountryCode ?? null,
    };
  }

  return {
    jurisdictionCode: defaultForLocale ?? hardFallback,
    locale,
    resolutionSource: "locale_default",
    defaultJurisdictionForLocale: defaultForLocale,
    companyCountryCode: companyCountryCode ?? null,
  };
}

/** getJurisdictionDocumentAdminList – gruppiert nach jurisdiction_code */
export async function getJurisdictionDocumentAdminList(
  supabase: SupabaseClient
): Promise<JurisdictionDocumentAdminItem[]> {
  const { data: docs } = await supabase
    .schema("legal")
    .from("legal_documents")
    .select(
      "id, jurisdiction_code, document_kind, document_type, slug, sort_order"
    )
    .eq("is_active", true)
    .order("jurisdiction_code", { ascending: true })
    .order("sort_order", { ascending: true });

  if (!docs?.length) return [];

  const result: JurisdictionDocumentAdminItem[] = [];
  for (const d of docs) {
    const { data: versions } = await supabase
      .schema("legal")
      .from("legal_document_versions")
      .select("id, version_label, status, published_at, effective_from, publish_check_result, is_current")
      .eq("legal_document_id", d.id)
      .order("created_at", { ascending: false });

    const current = versions?.find((v) => v.is_current) ?? versions?.[0];
    const { data: locales } = current
      ? await supabase
          .schema("legal")
          .from("legal_document_locales")
          .select("locale")
          .eq("legal_document_version_id", current.id)
          .eq("status", "published")
      : { data: [] };

    const pcr = current?.publish_check_result as
      | { isPublishable?: boolean; errors?: string[]; warnings?: string[] }
      | null;
    let publishCheckSummary: JurisdictionDocumentAdminItem["publishCheckSummary"] =
      "not-run";
    if (pcr) {
      if (pcr.errors?.length) publishCheckSummary = "failed";
      else if (pcr.warnings?.length) publishCheckSummary = "warnings";
      else if (pcr.isPublishable) publishCheckSummary = "passed";
    }

    result.push({
      id: d.id,
      jurisdictionCode: d.jurisdiction_code,
      documentKind: d.document_kind,
      documentType: d.document_type,
      slug: d.slug,
      currentVersionLabel: current?.version_label ?? null,
      status: current?.status ?? null,
      availableLocales: (locales ?? []).map((l: { locale: string }) => l.locale),
      publishedAt: current?.published_at ?? null,
      effectiveFrom: current?.effective_from ?? null,
      publishCheckSummary,
    });
  }
  return result;
}

/** getJurisdictionDocumentAdminDetail – Detail mit Versionen, Locales, Publish-Check */
export async function getJurisdictionDocumentAdminDetail(
  supabase: SupabaseClient,
  documentId: string,
  previewLocale: string | null
): Promise<JurisdictionDocumentAdminDetail | null> {
  const { data: doc, error: docErr } = await supabase
    .schema("legal")
    .from("legal_documents")
    .select("id, jurisdiction_code, document_kind, document_type, slug")
    .eq("id", documentId)
    .single();

  if (docErr || !doc) return null;

  const { data: versions } = await supabase
    .schema("legal")
    .from("legal_document_versions")
    .select("id, version_label, status, effective_from, published_at, published_by, archived_by, publish_check_result, change_summary, reviewed_by, reviewed_at, contains_placeholder_content, authoring_status_note, internal_qa_status")
    .eq("legal_document_id", documentId)
    .order("created_at", { ascending: false });

  const allLocales: Array<{ versionId: string; locale: string; title: string; status: string }> = [];
  for (const v of versions ?? []) {
    const { data: locs } = await supabase
      .schema("legal")
      .from("legal_document_locales")
      .select("locale, title, status")
      .eq("legal_document_version_id", v.id);
    for (const l of locs ?? []) {
      allLocales.push({
        versionId: v.id,
        locale: l.locale,
        title: l.title,
        status: l.status,
      });
    }
  }

  const { PUBLISHER_REQUIRED_FIELDS_BY_JURISDICTION: reqMap } = await import(
    "./validate-publish"
  );
  const reqFields = reqMap[doc.jurisdiction_code] ?? [];
  const publisherRequirements = Array.isArray(reqFields) ? reqFields : [];

  let previewContent: JurisdictionDocumentAdminDetail["previewContent"] = null;
  const versionForPreview =
    versions?.find((v) => v.status === "published") ?? versions?.[0];
  if (versionForPreview && previewLocale) {
    const { data: loc } = await supabase
      .schema("legal")
      .from("legal_document_locales")
      .select("locale, title, content_markdown")
      .eq("legal_document_version_id", versionForPreview.id)
      .eq("locale", previewLocale)
      .eq("status", "published")
      .single();
    if (loc) {
      previewContent = {
        locale: loc.locale,
        title: loc.title,
        contentMarkdown: loc.content_markdown ?? "",
      };
    } else {
      const { data: fallback } = await supabase
        .schema("legal")
        .from("legal_document_locales")
        .select("locale, title, content_markdown")
        .eq("legal_document_version_id", versionForPreview.id)
        .eq("status", "published")
        .limit(1)
        .single();
      if (fallback) {
        previewContent = {
          locale: fallback.locale,
          title: fallback.title,
          contentMarkdown: fallback.content_markdown ?? "",
        };
      }
    }
  }

  return {
    document: {
      id: doc.id,
      jurisdictionCode: doc.jurisdiction_code,
      documentKind: doc.document_kind,
      documentType: doc.document_type,
      slug: doc.slug,
    },
    versions: (versions ?? []).map((v) => ({
      id: v.id,
      versionLabel: v.version_label,
      status: v.status,
      effectiveFrom: v.effective_from,
      publishedAt: v.published_at,
      publishedBy: v.published_by,
      archivedBy: v.archived_by,
      publishCheckResult: v.publish_check_result,
      changeSummary: v.change_summary ?? null,
      reviewedBy: v.reviewed_by ?? null,
      reviewedAt: v.reviewed_at ?? null,
      containsPlaceholderContent: v.contains_placeholder_content ?? false,
      authoringStatusNote: v.authoring_status_note ?? null,
      internalQaStatus: v.internal_qa_status ?? undefined,
    })),
    locales: allLocales,
    publisherRequirements,
    previewContent,
  };
}

const ACCEPTANCE_DOCUMENT_KINDS = ["privacy_notice", "terms"];
const JURISDICTION_ORDER = ["DE", "AT", "CH", "GB", "ES", "FR", "IT", "NL", "PL", "RU"];

/** getUserCurrentLegalAcceptanceStatus – Status für privacy_notice und terms pro Jurisdiktion */
export async function getUserCurrentLegalAcceptanceStatus(
  supabase: SupabaseClient,
  userId: string,
  _tenantId: string | null,
  jurisdictionCode: string
): Promise<AcceptanceStatusItem[]> {
  const { data: docs } = await supabase
    .schema("legal")
    .from("legal_documents")
    .select("id, document_kind")
    .eq("jurisdiction_code", jurisdictionCode)
    .in("document_kind", ACCEPTANCE_DOCUMENT_KINDS)
    .neq("acceptance_requirement_mode", "none")
    .eq("is_active", true);

  if (!docs?.length) return [];

  const result: AcceptanceStatusItem[] = [];
  for (const d of docs) {
    const { data: version } = await supabase
      .schema("legal")
      .from("legal_document_versions")
      .select("id, version_label")
      .eq("legal_document_id", d.id)
      .eq("is_current", true)
      .eq("status", "published")
      .single();

    const docKind = String(d.document_kind);
    if (!version) {
      result.push({
        documentKind: docKind,
        jurisdictionCode,
        currentVersionId: null,
        currentVersionLabel: null,
        accepted: false,
        acceptedAt: null,
        acceptedVersionId: null,
      });
      continue;
    }

    const { data: acceptance } = await supabase
      .schema("legal")
      .from("legal_acceptance_events")
      .select("accepted_at, legal_document_version_id")
      .eq("user_id", userId)
      .eq("legal_document_version_id", version.id)
      .maybeSingle();

    result.push({
      documentKind: docKind,
      jurisdictionCode,
      currentVersionId: version.id,
      currentVersionLabel: version.version_label,
      accepted: !!acceptance,
      acceptedAt: acceptance?.accepted_at ?? null,
      acceptedVersionId: acceptance ? version.id : null,
    });
  }
  return result;
}

/** getUserLegalAcceptanceHistory – History sortiert nach documentKind, publishedAt desc */
export async function getUserLegalAcceptanceHistory(
  supabase: SupabaseClient,
  userId: string,
  jurisdictionCode: string | null
): Promise<AcceptanceHistoryItem[]> {
  const { data: events } = await supabase
    .schema("legal")
    .from("legal_acceptance_events")
    .select("legal_document_version_id, accepted_at")
    .eq("user_id", userId);

  if (!events?.length) return [];

  const items: AcceptanceHistoryItem[] = [];
  for (const e of events) {
    const { data: version } = await supabase
      .schema("legal")
      .from("legal_document_versions")
      .select("id, version_label, effective_from, published_at, is_current, legal_document_id")
      .eq("id", e.legal_document_version_id)
      .single();

    if (!version) continue;

    const { data: doc } = await supabase
      .schema("legal")
      .from("legal_documents")
      .select("document_kind, jurisdiction_code")
      .eq("id", version.legal_document_id)
      .single();

    if (!doc) continue;
    if (jurisdictionCode && doc.jurisdiction_code !== jurisdictionCode) continue;

    items.push({
      documentKind: String(doc.document_kind),
      jurisdictionCode: doc.jurisdiction_code,
      versionId: version.id,
      versionLabel: version.version_label,
      effectiveFrom: version.effective_from,
      publishedAt: version.published_at,
      isCurrent: version.is_current,
      acceptedAt: e.accepted_at,
    });
  }

  items.sort((a, b) => {
    const cmpKind = a.documentKind.localeCompare(b.documentKind);
    if (cmpKind !== 0) return cmpKind;
    const aDate = a.publishedAt ?? "";
    const bDate = b.publishedAt ?? "";
    return bDate.localeCompare(aDate);
  });
  return items;
}

/** getJurisdictionReleaseStatus – Readiness pro Jurisdiktion */
export async function getJurisdictionReleaseStatus(
  supabase: SupabaseClient,
  jurisdictionCode: string
): Promise<JurisdictionReleaseStatus> {
  const { PUBLISHER_REQUIRED_FIELDS_BY_JURISDICTION } = await import("./validate-publish");
  const { detectPlaceholderContent } = await import("./validate-publish");
  const now = new Date().toISOString();
  const items: JurisdictionReleaseChecklistItem[] = [];
  let passCount = 0;
  let failCount = 0;
  let warnCount = 0;

  const { data: docs } = await supabase
    .schema("legal")
    .from("legal_documents")
    .select("id, document_kind, acceptance_requirement_mode")
    .eq("jurisdiction_code", jurisdictionCode)
    .eq("is_active", true);

  const docByKind = new Map<string, { id: string; acceptance_requirement_mode: string }>();
  for (const d of docs ?? []) {
    docByKind.set(String(d.document_kind), {
      id: d.id,
      acceptance_requirement_mode: String(d.acceptance_requirement_mode ?? "none"),
    });
  }

  const getCurrentVersion = async (docId: string) => {
    const { data } = await supabase
      .schema("legal")
      .from("legal_document_versions")
      .select("id, status, reviewed_at, contains_placeholder_content, change_summary")
      .eq("legal_document_id", docId)
      .eq("is_current", true)
      .single();
    return data;
  };

  const legalNotice = docByKind.get("legal_notice");
  if (legalNotice) {
    const v = await getCurrentVersion(legalNotice.id);
    const ok = v?.status === "published";
    items.push({
      key: "legal_notice_published",
      label: "Legal notice published",
      status: ok ? "pass" : "fail",
      message: ok ? "Published" : "Not published",
    });
    if (ok) passCount++;
    else failCount++;
  } else {
    items.push({
      key: "legal_notice_published",
      label: "Legal notice published",
      status: "fail",
      message: "Document missing",
    });
    failCount++;
  }

  const privacyNotice = docByKind.get("privacy_notice");
  if (privacyNotice) {
    const v = await getCurrentVersion(privacyNotice.id);
    const ok = v?.status === "published";
    items.push({
      key: "privacy_notice_published",
      label: "Privacy notice published",
      status: ok ? "pass" : "fail",
      message: ok ? "Published" : "Not published",
    });
    if (ok) passCount++;
    else failCount++;
  } else {
    items.push({
      key: "privacy_notice_published",
      label: "Privacy notice published",
      status: "fail",
      message: "Document missing",
    });
    failCount++;
  }

  const terms = docByKind.get("terms");
  if (terms) {
    const v = await getCurrentVersion(terms.id);
    const ok = v?.status === "published";
    items.push({
      key: "terms_published",
      label: "Terms published",
      status: ok ? "pass" : "warning",
      message: ok ? "Published" : "Not published",
    });
    if (ok) passCount++;
    else warnCount++;
  } else {
    items.push({
      key: "terms_published",
      label: "Terms published",
      status: "warning",
      message: "Document missing",
    });
    warnCount++;
  }

  const { data: publisher } = await supabase
    .schema("legal")
    .from("system_publishers")
    .select("*")
    .eq("code", "easy_erp")
    .single();

  const requiredFields = PUBLISHER_REQUIRED_FIELDS_BY_JURISDICTION[jurisdictionCode] ?? [];
  let publisherOk = true;
  if (publisher) {
    for (const f of requiredFields) {
      const v = (publisher as Record<string, unknown>)[f];
      if (v == null || String(v).trim() === "") {
        publisherOk = false;
        break;
      }
    }
  } else {
    publisherOk = false;
  }
  items.push({
    key: "publisher_profile_complete",
    label: "Publisher profile complete",
    status: publisherOk ? "pass" : "fail",
    message: publisherOk ? "Complete" : "Missing required fields",
  });
  if (publisherOk) passCount++;
  else failCount++;

  const legalV = legalNotice ? await getCurrentVersion(legalNotice.id) : null;
  const privacyV = privacyNotice ? await getCurrentVersion(privacyNotice.id) : null;
  const legalReviewed = legalV?.reviewed_at != null;
  const privacyReviewed = privacyV?.reviewed_at != null;
  const bothReviewed = legalReviewed && privacyReviewed;
  items.push({
    key: "documents_reviewed",
    label: "Required documents reviewed",
    status: bothReviewed ? "pass" : "warning",
    message: bothReviewed ? "Reviewed" : "Not all reviewed",
  });
  if (bothReviewed) passCount++;
  else warnCount++;

  let noPlaceholder = true;
  for (const [, meta] of docByKind) {
    const v = await getCurrentVersion(meta.id);
    if (v?.contains_placeholder_content) {
      noPlaceholder = false;
      break;
    }
    if (v?.status === "published") {
      const { data: locs } = await supabase
        .schema("legal")
        .from("legal_document_locales")
        .select("content_markdown")
        .eq("legal_document_version_id", v.id)
        .eq("status", "published");
      for (const loc of locs ?? []) {
        const findings = detectPlaceholderContent(loc.content_markdown);
        if (findings.some((f) => f.severity === "error")) {
          noPlaceholder = false;
          break;
        }
      }
    }
  }
  items.push({
    key: "no_placeholder_content",
    label: "No placeholder content",
    status: noPlaceholder ? "pass" : "fail",
    message: noPlaceholder ? "No placeholders" : "Placeholder content found",
  });
  if (noPlaceholder) passCount++;
  else failCount++;

  const privacyReq = privacyNotice?.acceptance_requirement_mode !== "none";
  const termsReq = terms?.acceptance_requirement_mode !== "none";
  const acceptanceOk = (privacyReq || termsReq) && (privacyNotice || terms);
  items.push({
    key: "acceptance_docs_configured",
    label: "Acceptance-relevant docs configured",
    status: acceptanceOk ? "pass" : "warning",
    message: acceptanceOk ? "Configured" : "Not configured",
  });
  if (acceptanceOk) passCount++;
  else warnCount++;

  const { count: noticesCount } = await supabase
    .schema("legal")
    .from("third_party_notices")
    .select("id", { count: "exact", head: true })
    .eq("is_active", true);
  const noticesOk = (noticesCount ?? 0) > 0;
  items.push({
    key: "third_party_notices_state",
    label: "Third-party notices state",
    status: noticesOk ? "pass" : "warning",
    message: noticesOk ? "Active notices" : "No active notices",
  });
  if (noticesOk) passCount++;
  else warnCount++;

  const accessibility = docByKind.get("accessibility");
  const accessibilityV = accessibility ? await getCurrentVersion(accessibility.id) : null;
  const accessibilityOk = accessibilityV?.status === "published";
  items.push({
    key: "accessibility_state",
    label: "Accessibility state",
    status: accessibilityOk ? "pass" : "warning",
    message: accessibilityOk ? "Published" : "Not published",
  });
  if (accessibilityOk) passCount++;
  else warnCount++;

  const security = docByKind.get("security");
  const securityV = security ? await getCurrentVersion(security.id) : null;
  const securityOk = securityV?.status === "published";
  items.push({
    key: "security_state",
    label: "Security state",
    status: securityOk ? "pass" : "warning",
    message: securityOk ? "Published" : "Not published",
  });
  if (securityOk) passCount++;
  else warnCount++;

  let status: JurisdictionReleaseStatus["status"] = "not_ready";
  if (failCount === 0 && passCount >= 5) {
    status = "ready_for_legal_review";
  } else if (passCount > 0 || warnCount > 0) {
    status = "partially_ready";
  }

  const score = Math.round((passCount / items.length) * 100);

  return {
    jurisdictionCode,
    status,
    score,
    items,
    checkedAt: now,
  };
}

/** getAllJurisdictionReleaseStatuses – alle 10 Jurisdiktionen */
export async function getAllJurisdictionReleaseStatuses(
  supabase: SupabaseClient
): Promise<JurisdictionReleaseStatus[]> {
  const results: JurisdictionReleaseStatus[] = [];
  for (const code of JURISDICTION_ORDER) {
    results.push(await getJurisdictionReleaseStatus(supabase, code));
  }
  return results;
}

/** getThirdPartyNoticesPublicState – aktive Notices, publicFallbackRequired wenn keine */
export async function getThirdPartyNoticesPublicState(
  supabase: SupabaseClient
): Promise<ThirdPartyNoticesPublicState> {
  const { data: notices } = await supabase
    .schema("legal")
    .from("third_party_notices")
    .select("id, package_name, package_version, license_name, copyright_notice, source_url, notice_text")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  return {
    notices: (notices ?? []).map((n) => ({
      id: n.id,
      packageName: n.package_name,
      packageVersion: n.package_version,
      licenseName: n.license_name,
      copyrightNotice: n.copyright_notice,
      sourceUrl: n.source_url,
      noticeText: n.notice_text,
    })),
    publicFallbackRequired: !notices || notices.length === 0,
  };
}

const REQUIRED_DOCUMENT_KINDS = [
  "legal_notice",
  "privacy_notice",
  "terms",
  "about",
  "licenses",
  "accessibility",
  "security",
];

/** Heuristic: section present if content contains key terms from section_key or label */
function sectionLikelyPresent(content: string, sectionKey: string, labelEn?: string): boolean {
  const c = (content ?? "").toLowerCase();
  const keyParts = sectionKey.replace(/_/g, " ").toLowerCase().split(" ");
  const labelParts = (labelEn ?? "").toLowerCase().split(/\s+/).filter((w) => w.length > 3);
  const terms = [...keyParts, ...labelParts].filter((t) => t.length > 2);
  return terms.some((t) => c.includes(t));
}

/** getJurisdictionContentPackCompleteness – P1.3 */
export async function getJurisdictionContentPackCompleteness(
  supabase: SupabaseClient,
  jurisdictionCode: string
): Promise<ContentPackCompletenessItem[]> {
  const { detectPlaceholderContent } = await import("./validate-publish");
  const result: ContentPackCompletenessItem[] = [];

  const { data: requirements } = await supabase
    .schema("legal")
    .from("legal_content_pack_requirements")
    .select("document_kind, section_key, requirement_level, label")
    .eq("jurisdiction_code", jurisdictionCode)
    .eq("requirement_level", "required");

  const reqByKind = new Map<string, Array<{ section_key: string; label: Record<string, string> }>>();
  for (const r of requirements ?? []) {
    const list = reqByKind.get(r.document_kind) ?? [];
    list.push({
      section_key: r.section_key,
      label: (r.label as Record<string, string>) ?? {},
    });
    reqByKind.set(r.document_kind, list);
  }

  const { data: docs } = await supabase
    .schema("legal")
    .from("legal_documents")
    .select("id, document_kind")
    .eq("jurisdiction_code", jurisdictionCode)
    .eq("is_active", true);

  const { data: templates } = await supabase
    .schema("legal")
    .from("legal_template_packs")
    .select("document_kind, locale, template_content_markdown, is_placeholder")
    .eq("jurisdiction_code", jurisdictionCode)
    .eq("is_default", true);

  for (const kind of REQUIRED_DOCUMENT_KINDS) {
    const reqs = reqByKind.get(kind) ?? [];
    const total = reqs.length;
    const doc = docs?.find((d) => d.document_kind === kind);

    let content = "";
    let hasPublished = false;
    let hasPlaceholderRisk = false;

    if (doc) {
      const { data: version } = await supabase
        .schema("legal")
        .from("legal_document_versions")
        .select("id, status, contains_placeholder_content")
        .eq("legal_document_id", doc.id)
        .eq("is_current", true)
        .single();

      if (version?.status === "published") {
        hasPublished = true;
        const { data: locales } = await supabase
          .schema("legal")
          .from("legal_document_locales")
          .select("content_markdown")
          .eq("legal_document_version_id", version.id)
          .eq("status", "published");
        content = (locales ?? []).map((l) => l.content_markdown ?? "").join("\n");
        if (version.contains_placeholder_content) hasPlaceholderRisk = true;
        const findings = detectPlaceholderContent(content);
        if (findings.some((f) => f.severity === "error")) hasPlaceholderRisk = true;
      }
    }

    if (!content && templates?.length) {
      const nonPlaceholder = templates.filter(
        (t) => t.document_kind === kind && !t.is_placeholder
      );
      content = nonPlaceholder.map((t) => t.template_content_markdown ?? "").join("\n");
      if (templates.some((t) => t.document_kind === kind && t.is_placeholder)) {
        hasPlaceholderRisk = true;
      }
    }

    let present = 0;
    const missing: string[] = [];
    for (const r of reqs) {
      const labelEn = r.label?.en ?? r.section_key;
      if (sectionLikelyPresent(content, r.section_key, labelEn)) {
        present++;
      } else {
        missing.push(r.section_key);
      }
    }

    let status: ContentPackCompletenessItem["status"] = "missing";
    if (total === 0) {
      status = hasPublished && !hasPlaceholderRisk ? "complete" : "partial";
    } else if (present === total && !hasPlaceholderRisk) {
      status = "complete";
    } else if (present > 0 || content.length > 100) {
      status = "partial";
    }

    result.push({
      jurisdictionCode,
      documentKind: kind,
      status,
      requiredSectionsTotal: total,
      requiredSectionsPresent: present,
      missingSectionKeys: missing,
      hasPublishedCurrentVersion: hasPublished,
      hasPlaceholderRisk,
    });
  }
  return result;
}

/** getGlossaryCompleteness – P1.3 */
export async function getGlossaryCompleteness(
  supabase: SupabaseClient,
  jurisdictionCode: string
): Promise<GlossaryCompletenessItem> {
  const { data: requiredEntries } = await supabase
    .schema("legal")
    .from("legal_glossary_entries")
    .select("glossary_key")
    .eq("jurisdiction_code", jurisdictionCode)
    .eq("is_required", true);

  const { data: publishedEntries } = await supabase
    .schema("legal")
    .from("legal_glossary_entries")
    .select("glossary_key")
    .eq("jurisdiction_code", jurisdictionCode)
    .eq("is_required", true)
    .eq("status", "published");

  const requiredKeys = new Set((requiredEntries ?? []).map((e) => e.glossary_key));
  const publishedKeys = new Set((publishedEntries ?? []).map((e) => e.glossary_key));
  const total = requiredKeys.size;
  const present = [...requiredKeys].filter((k) => publishedKeys.has(k)).length;
  const missing = [...requiredKeys].filter((k) => !publishedKeys.has(k));

  let status: GlossaryCompletenessItem["status"] = "missing";
  if (total === 0) status = "complete";
  else if (present === total) status = "complete";
  else if (present > 0) status = "partial";

  return {
    jurisdictionCode,
    status,
    requiredEntriesTotal: total,
    requiredEntriesPresent: present,
    missingGlossaryKeys: missing,
  };
}

/** getLegalOpsDashboard – P1.3 */
export async function getLegalOpsDashboard(
  supabase: SupabaseClient
): Promise<LegalOpsDashboardItem[]> {
  const results: LegalOpsDashboardItem[] = [];
  const noticesState = await getThirdPartyNoticesPublicState(supabase);
  const usesLicenseFallback = noticesState.publicFallbackRequired;

  for (const code of JURISDICTION_ORDER) {
    const [docCompleteness, glossaryCompleteness, releaseStatus, pack] = await Promise.all([
      getJurisdictionContentPackCompleteness(supabase, code),
      getGlossaryCompleteness(supabase, code),
      getJurisdictionReleaseStatus(supabase, code),
      supabase
        .schema("legal")
        .from("legal_content_packs")
        .select("pack_status")
        .eq("jurisdiction_code", code)
        .single(),
    ]);

    const { data: docs } = await supabase
      .schema("legal")
      .from("legal_documents")
      .select("document_kind")
      .eq("jurisdiction_code", code)
      .eq("is_active", true);

    const existingKinds = new Set((docs ?? []).map((d) => String(d.document_kind)));
    const missingDocumentKinds = REQUIRED_DOCUMENT_KINDS.filter((k) => !existingKinds.has(k));

    const { PUBLISHER_REQUIRED_FIELDS_BY_JURISDICTION } = await import("./validate-publish");
    const { data: publisher } = await supabase
      .schema("legal")
      .from("system_publishers")
      .select("*")
      .eq("code", "easy_erp")
      .single();

    const requiredFields = PUBLISHER_REQUIRED_FIELDS_BY_JURISDICTION[code] ?? [];
    let publisherProfileComplete = true;
    if (publisher) {
      for (const f of requiredFields) {
        const v = (publisher as Record<string, unknown>)[f];
        if (v == null || String(v).trim() === "") {
          publisherProfileComplete = false;
          break;
        }
      }
    } else {
      publisherProfileComplete = false;
    }

    const packStatus = (pack?.data?.pack_status ?? "draft") as LegalOpsDashboardItem["packStatus"];

    results.push({
      jurisdictionCode: code,
      packStatus,
      documentCompleteness: docCompleteness,
      glossaryCompleteness,
      publisherProfileComplete,
      releaseReadinessStatus: releaseStatus.status,
      usesLicenseFallback,
      missingDocumentKinds,
    });
  }
  return results;
}

/** getLegalDocumentSections – P1.4 */
export async function getLegalDocumentSections(
  supabase: SupabaseClient,
  versionId: string,
  locale: string
): Promise<LegalSectionItem[]> {
  const { data: sections } = await supabase
    .schema("legal")
    .from("legal_document_sections")
    .select("id, section_key, section_label, is_required, status, contains_placeholder_content, production_status, qa_status, owner_user_id, qa_checked_at, qa_note")
    .eq("legal_document_version_id", versionId)
    .eq("locale", locale)
    .order("sort_order", { ascending: true });

  const result: LegalSectionItem[] = [];
  for (const s of sections ?? []) {
    const { count } = await supabase
      .schema("legal")
      .from("legal_section_sources")
      .select("id", { count: "exact", head: true })
      .eq("legal_document_section_id", s.id);
    const hasSources = (count ?? 0) > 0;
    const missingSource = s.is_required && !hasSources;

    result.push({
      id: s.id,
      sectionKey: s.section_key,
      sectionLabel: s.section_label,
      locale,
      status: (s.status as LegalSectionItem["status"]) ?? "draft",
      isRequired: s.is_required ?? true,
      hasPlaceholderRisk: s.contains_placeholder_content ?? false,
      hasSources,
      missingSource,
      productionStatus: s.production_status ?? undefined,
      qaStatus: s.qa_status ?? undefined,
      ownerUserId: s.owner_user_id ?? undefined,
      qaNote: s.qa_note ?? undefined,
      qaCheckedAt: s.qa_checked_at ?? undefined,
    });
  }
  return result;
}

/** getLegalSourceTraceability – P1.4 */
export async function getLegalSourceTraceability(
  supabase: SupabaseClient,
  jurisdictionCode: string,
  documentKind: string | null
): Promise<SourceTraceabilityItem[]> {
  const { data: sources } = await supabase
    .schema("legal")
    .from("legal_source_references")
    .select("id, source_type, source_title, source_url, is_primary_source, checked_at")
    .eq("jurisdiction_code", jurisdictionCode)
    .order("source_type")
    .order("source_title");

  const result: SourceTraceabilityItem[] = [];
  for (const src of sources ?? []) {
    let sourceRole = "supporting";
    let needsLegalReview = true;

    const { data: anyLink } = await supabase
      .schema("legal")
      .from("legal_section_sources")
      .select("source_role, needs_legal_review")
      .eq("legal_source_reference_id", src.id)
      .limit(1)
      .maybeSingle();
    if (anyLink) {
      sourceRole = anyLink.source_role ?? "supporting";
      needsLegalReview = anyLink.needs_legal_review ?? true;
    }

    result.push({
      sourceId: src.id,
      sourceType: src.source_type,
      sourceTitle: src.source_title,
      sourceUrl: src.source_url ?? null,
      isPrimarySource: src.is_primary_source ?? false,
      checkedAt: src.checked_at ?? null,
      sourceRole,
      needsLegalReview,
    });
  }
  return result;
}

/** getTerminologyReviewMatrix – P1.4 */
export async function getTerminologyReviewMatrix(
  supabase: SupabaseClient,
  jurisdictionCode: string
): Promise<TerminologyReviewItem[]> {
  const { data: items } = await supabase
    .schema("legal")
    .from("legal_terminology_review_items")
    .select("term_key, preferred_label, alternate_labels, status, source_confidence")
    .eq("jurisdiction_code", jurisdictionCode)
    .order("term_key");

  return (items ?? []).map((i) => ({
    jurisdictionCode,
    termKey: i.term_key,
    preferredLabel: i.preferred_label,
    alternateLabels: Array.isArray(i.alternate_labels) ? (i.alternate_labels as string[]) : [],
    status: (i.status as TerminologyReviewItem["status"]) ?? "draft",
    sourceConfidence: (i.source_confidence as TerminologyReviewItem["sourceConfidence"]) ?? null,
  }));
}

/** getLegalReviewPackage – P1.4 */
export async function getLegalReviewPackage(
  supabase: SupabaseClient,
  jurisdictionCode: string
): Promise<LegalReviewPackage> {
  const releaseStatus = await getJurisdictionReleaseStatus(supabase, jurisdictionCode);
  const { PUBLISHER_REQUIRED_FIELDS_BY_JURISDICTION } = await import("./validate-publish");
  const { data: publisher } = await supabase
    .schema("legal")
    .from("system_publishers")
    .select("*")
    .eq("code", "easy_erp")
    .single();

  const requiredFields = PUBLISHER_REQUIRED_FIELDS_BY_JURISDICTION[jurisdictionCode] ?? [];
  let publisherProfileComplete = true;
  if (publisher) {
    for (const f of requiredFields) {
      const v = (publisher as Record<string, unknown>)[f];
      if (v == null || String(v).trim() === "") {
        publisherProfileComplete = false;
        break;
      }
    }
  } else {
    publisherProfileComplete = false;
  }

  const sources = await getLegalSourceTraceability(supabase, jurisdictionCode, null);

  const { data: glossaryEntries } = await supabase
    .schema("legal")
    .from("legal_glossary_entries")
    .select("glossary_key, label, status")
    .eq("jurisdiction_code", jurisdictionCode)
    .order("glossary_key");

  const { data: docs } = await supabase
    .schema("legal")
    .from("legal_documents")
    .select("id, document_kind")
    .eq("jurisdiction_code", jurisdictionCode)
    .eq("is_active", true);

  const documents: LegalReviewPackage["documents"] = [];
  const openIssues: string[] = [];

  for (const doc of docs ?? []) {
    const { data: version } = await supabase
      .schema("legal")
      .from("legal_document_versions")
      .select("id, change_summary, contains_placeholder_content")
      .eq("legal_document_id", doc.id)
      .eq("is_current", true)
      .single();

    const sectionItems: LegalSectionItem[] = [];
    const changeSummaries: string[] = [];

    if (version) {
      if (version.change_summary) changeSummaries.push(version.change_summary);
      if (version.contains_placeholder_content) {
        openIssues.push(`${doc.document_kind}: Placeholder content risk`);
      }

      const { data: jurisdiction } = await supabase
        .schema("legal")
        .from("legal_jurisdictions")
        .select("available_locales")
        .eq("code", jurisdictionCode)
        .single();
      const locales = (jurisdiction?.available_locales as string[]) ?? ["de", "en"];

      for (const loc of locales) {
        const sections = await getLegalDocumentSections(supabase, version.id, loc);
        for (const s of sections) {
          sectionItems.push(s);
          if (s.missingSource) {
            openIssues.push(`${doc.document_kind} ${loc} section "${s.sectionKey}" missing source`);
          }
          if (s.hasPlaceholderRisk) {
            openIssues.push(`${doc.document_kind} ${loc} section "${s.sectionKey}" has placeholder risk`);
          }
        }
      }
    }

    documents.push({
      documentKind: doc.document_kind,
      sectionCompleteness: sectionItems,
      changeSummaries,
    });
  }

  if (!publisherProfileComplete) {
    openIssues.push("Publisher profile incomplete");
  }

  return {
    jurisdictionCode,
    publisherProfileComplete,
    releaseReadinessStatus: releaseStatus.status,
    documents,
    glossary: (glossaryEntries ?? []).map((g) => ({
      key: g.glossary_key,
      label: g.label,
      status: g.status,
    })),
    sources,
    openIssues,
  };
}

/** getAllLegalReviewPackages – P1.4 */
export async function getAllLegalReviewPackages(
  supabase: SupabaseClient
): Promise<LegalReviewPackage[]> {
  const results: LegalReviewPackage[] = [];
  for (const code of JURISDICTION_ORDER) {
    results.push(await getLegalReviewPackage(supabase, code));
  }
  return results;
}

/** getLegalDraftingProgressMatrix – P1.5 */
export async function getLegalDraftingProgressMatrix(
  supabase: SupabaseClient
): Promise<DraftingProgressItem[]> {
  const { data: statusRows } = await supabase
    .schema("legal")
    .from("legal_drafting_status")
    .select("jurisdiction_code, document_kind, locale, drafting_status, progress_percent, owner_user_id, last_worked_at")
    .order("jurisdiction_code")
    .order("document_kind");

  type StatusRow = NonNullable<typeof statusRows>[number];
  const byKey = new Map<string, StatusRow>();
  for (const r of statusRows ?? []) {
    const key = `${r.jurisdiction_code}:${r.document_kind}:${r.locale ?? ""}`;
    if (!byKey.has(key)) byKey.set(key, r);
  }

  const result: DraftingProgressItem[] = [];
  for (const code of JURISDICTION_ORDER) {
    for (const kind of REQUIRED_DOCUMENT_KINDS) {
      const row = byKey.get(`${code}:${kind}:`) ?? byKey.get(`${code}:${kind}:null`);
      result.push({
        jurisdictionCode: code,
        documentKind: kind,
        locale: row?.locale ?? null,
        draftingStatus: (row?.drafting_status as DraftingProgressItem["draftingStatus"]) ?? "not_started",
        progressPercent: row?.progress_percent ?? 0,
        ownerUserId: row?.owner_user_id ?? null,
        lastWorkedAt: row?.last_worked_at ?? null,
      });
    }
  }
  return result;
}

/** getLegalSourceCoverage – P1.5 */
export async function getLegalSourceCoverage(
  supabase: SupabaseClient,
  jurisdictionCode: string | null,
  documentKind: string | null
): Promise<SourceCoverageItem[]> {
  const jurisdictions = jurisdictionCode ? [jurisdictionCode] : JURISDICTION_ORDER;
  const result: SourceCoverageItem[] = [];

  for (const jur of jurisdictions) {
    const kinds = documentKind ? [documentKind] : REQUIRED_DOCUMENT_KINDS;
    for (const kind of kinds) {
      const { data: reqSections } = await supabase
        .schema("legal")
        .from("legal_content_pack_requirements")
        .select("section_key")
        .eq("jurisdiction_code", jur)
        .eq("document_kind", kind)
        .eq("requirement_level", "required");
      const requiredSectionsTotal = reqSections?.length ?? 0;

      const { data: reqGlossary } = await supabase
        .schema("legal")
        .from("legal_glossary_entries")
        .select("id")
        .eq("jurisdiction_code", jur)
        .eq("is_required", true);
      const requiredGlossaryTermsTotal = reqGlossary?.length ?? 0;

      let requiredSectionsWithAnySource = 0;
      let requiredSectionsWithPrimarySource = 0;
      const { data: docs } = await supabase
        .schema("legal")
        .from("legal_documents")
        .select("id")
        .eq("jurisdiction_code", jur)
        .eq("document_kind", kind)
        .eq("is_active", true)
        .limit(1);
      if (docs?.length) {
        const { data: version } = await supabase
          .schema("legal")
          .from("legal_document_versions")
          .select("id")
          .eq("legal_document_id", docs[0].id)
          .eq("is_current", true)
          .single();
        if (version) {
          const { data: sections } = await supabase
            .schema("legal")
            .from("legal_document_sections")
            .select("id, section_key, is_required")
            .eq("legal_document_version_id", version.id);
          for (const s of sections ?? []) {
            if (!s.is_required) continue;
            const { data: links } = await supabase
              .schema("legal")
              .from("legal_section_sources")
              .select("legal_source_reference_id")
              .eq("legal_document_section_id", s.id);
            const hasAny = (links?.length ?? 0) > 0;
            if (hasAny) requiredSectionsWithAnySource++;
            if (hasAny) {
              for (const link of links ?? []) {
                const { data: src } = await supabase
                  .schema("legal")
                  .from("legal_source_references")
                  .select("is_primary_source")
                  .eq("id", link.legal_source_reference_id)
                  .single();
                if (src?.is_primary_source) {
                  requiredSectionsWithPrimarySource++;
                  break;
                }
              }
            }
          }
        }
      }

      let requiredGlossaryTermsWithSource = 0;
      for (const g of reqGlossary ?? []) {
        const { count } = await supabase
          .schema("legal")
          .from("legal_glossary_sources")
          .select("id", { count: "exact", head: true })
          .eq("legal_glossary_entry_id", g.id);
        if ((count ?? 0) > 0) requiredGlossaryTermsWithSource++;
      }

      const { count: uncheckedCount } = await supabase
        .schema("legal")
        .from("legal_source_references")
        .select("id", { count: "exact", head: true })
        .eq("jurisdiction_code", jur)
        .is("checked_at", null);

      const { count: sourceGapCount } = await supabase
        .schema("legal")
        .from("legal_open_issues")
        .select("id", { count: "exact", head: true })
        .eq("jurisdiction_code", jur)
        .eq("source_gap", true)
        .in("status", ["open", "in_progress", "blocked"]);

      const totalRelevant = requiredSectionsTotal + requiredGlossaryTermsTotal || 1;
      const withSource = requiredSectionsWithAnySource + requiredGlossaryTermsWithSource;
      const coveragePercent = Math.round((withSource / totalRelevant) * 100);

      result.push({
        jurisdictionCode: jur,
        documentKind: kind,
        locale: null,
        requiredSectionsTotal,
        requiredSectionsWithAnySource,
        requiredSectionsWithPrimarySource,
        requiredGlossaryTermsTotal,
        requiredGlossaryTermsWithSource,
        uncheckedSourcesCount: uncheckedCount ?? 0,
        sourceGapIssuesCount: sourceGapCount ?? 0,
        coveragePercent,
      });
    }
  }
  return result;
}

/** getLegalOpenIssues – P1.5 */
export async function getLegalOpenIssues(
  supabase: SupabaseClient,
  jurisdictionCode: string | null,
  status: string | null,
  priority: string | null
): Promise<LegalOpenIssueItem[]> {
  let q = supabase
    .schema("legal")
    .from("legal_open_issues")
    .select("id, jurisdiction_code, document_kind, locale, section_key, glossary_term_key, issue_category, priority, status, title, blocking_for_review, source_gap, owner_user_id");
  if (jurisdictionCode) q = q.eq("jurisdiction_code", jurisdictionCode);
  if (status) q = q.eq("status", status);
  if (priority) q = q.eq("priority", priority);
  const { data } = await q.order("jurisdiction_code").order("created_at", { ascending: false });

  return (data ?? []).map((r) => ({
    id: r.id,
    jurisdictionCode: r.jurisdiction_code,
    documentKind: r.document_kind ?? null,
    locale: r.locale ?? null,
    sectionKey: r.section_key ?? null,
    glossaryTermKey: r.glossary_term_key ?? null,
    issueCategory: r.issue_category,
    priority: (r.priority as LegalOpenIssueItem["priority"]) ?? "medium",
    status: (r.status as LegalOpenIssueItem["status"]) ?? "open",
    title: r.title ?? "",
    blockingForReview: r.blocking_for_review ?? false,
    sourceGap: r.source_gap ?? false,
    ownerUserId: r.owner_user_id ?? null,
  }));
}

/** getLegalReviewStagingDashboard – P1.5 */
export async function getLegalReviewStagingDashboard(
  supabase: SupabaseClient
): Promise<LegalReviewStagingItem[]> {
  const coverageByJur = new Map<string, number>();
  const progressByJur = new Map<string, number>();
  const blockingByJur = new Map<string, number>();

  const coverageItems = await getLegalSourceCoverage(supabase, null, null);
  for (const c of coverageItems) {
    const cur = coverageByJur.get(c.jurisdictionCode) ?? 100;
    coverageByJur.set(c.jurisdictionCode, Math.min(cur, c.coveragePercent));
  }

  const progressItems = await getLegalDraftingProgressMatrix(supabase);
  for (const p of progressItems) {
    const cur = progressByJur.get(p.jurisdictionCode) ?? 0;
    progressByJur.set(p.jurisdictionCode, Math.max(cur, p.progressPercent));
  }

  const { data: blocking } = await supabase
    .schema("legal")
    .from("legal_open_issues")
    .select("jurisdiction_code")
    .eq("blocking_for_review", true)
    .in("status", ["open", "in_progress", "blocked"]);
  for (const b of blocking ?? []) {
    blockingByJur.set(b.jurisdiction_code, (blockingByJur.get(b.jurisdiction_code) ?? 0) + 1);
  }

  const { data: stages } = await supabase
    .schema("legal")
    .from("legal_review_stages")
    .select("jurisdiction_code, stage_status, frozen_snapshot_id");

  const result: LegalReviewStagingItem[] = [];
  for (const code of JURISDICTION_ORDER) {
    const stage = (stages ?? []).find((s) => s.jurisdiction_code === code);
    result.push({
      jurisdictionCode: code,
      stageStatus: (stage?.stage_status as LegalReviewStagingItem["stageStatus"]) ?? "not_ready",
      latestSnapshotId: stage?.frozen_snapshot_id ?? null,
      openBlockingIssuesCount: blockingByJur.get(code) ?? 0,
      coveragePercent: coverageByJur.get(code) ?? 0,
      progressPercent: progressByJur.get(code) ?? 0,
    });
  }
  return result;
}

const PRE_LEGAL_FREEZE_REQUIRED_DOCS = ["legal_notice", "privacy_notice", "terms"];
const COVERAGE_PERCENT_MIN = 85;

/** runLegalInternalQAChecks – P1.6 */
export async function runLegalInternalQAChecks(
  supabase: SupabaseClient,
  jurisdictionCode: string,
  documentKind: string
): Promise<InternalQACheckResult[]> {
  const { data: checks } = await supabase
    .schema("legal")
    .from("legal_internal_qa_checks")
    .select("check_key, severity")
    .eq("jurisdiction_code", jurisdictionCode)
    .eq("document_kind", documentKind)
    .order("sort_order");

  const result: InternalQACheckResult[] = [];
  const { data: doc } = await supabase
    .schema("legal")
    .from("legal_documents")
    .select("id")
    .eq("jurisdiction_code", jurisdictionCode)
    .eq("document_kind", documentKind)
    .eq("is_active", true)
    .single();

  if (!doc) {
    for (const c of checks ?? []) {
      result.push({
        jurisdictionCode,
        documentKind,
        checkKey: c.check_key,
        severity: (c.severity as InternalQACheckResult["severity"]) ?? "warning",
        status: "fail",
        message: "Document not found",
      });
    }
    return result;
  }

  const { data: version } = await supabase
    .schema("legal")
    .from("legal_document_versions")
    .select("id, contains_placeholder_content, internal_qa_status")
    .eq("legal_document_id", doc.id)
    .eq("is_current", true)
    .single();

  const { data: reqSections } = await supabase
    .schema("legal")
    .from("legal_content_pack_requirements")
    .select("section_key")
    .eq("jurisdiction_code", jurisdictionCode)
    .eq("document_kind", documentKind)
    .eq("requirement_level", "required");

  const requiredKeys = new Set((reqSections ?? []).map((r) => r.section_key));
  let sectionsWithSource = 0;
  let sectionsTotal = 0;
  let hasPlaceholder = version?.contains_placeholder_content ?? false;

  if (version) {
    const { data: sections } = await supabase
      .schema("legal")
      .from("legal_document_sections")
      .select("id, section_key, is_required, contains_placeholder_content")
      .eq("legal_document_version_id", version.id);
    for (const s of sections ?? []) {
      if (!s.is_required) continue;
      sectionsTotal++;
      const { count } = await supabase
        .schema("legal")
        .from("legal_section_sources")
        .select("id", { count: "exact", head: true })
        .eq("legal_document_section_id", s.id);
      if ((count ?? 0) > 0) sectionsWithSource++;
      if (s.contains_placeholder_content) hasPlaceholder = true;
    }
  }

  const requiredPresent = sectionsTotal >= requiredKeys.size;
  const allHaveSources = sectionsTotal === 0 || sectionsWithSource >= sectionsTotal;

  for (const c of checks ?? []) {
    let status: InternalQACheckResult["status"] = "pass";
    let message = "OK";
    const sev = (c.severity as InternalQACheckResult["severity"]) ?? "warning";

    switch (c.check_key) {
      case "required_sections_present":
        status = requiredPresent ? "pass" : "fail";
        message = requiredPresent ? "All required sections present" : `Missing required sections (${requiredKeys.size - sectionsTotal} of ${requiredKeys.size})`;
        break;
      case "no_placeholder_content":
        status = !hasPlaceholder ? "pass" : "fail";
        message = hasPlaceholder ? "Placeholder content detected" : "No placeholder content";
        break;
      case "sources_present":
        status = allHaveSources ? "pass" : "fail";
        message = allHaveSources ? "All required sections have sources" : `${sectionsWithSource}/${sectionsTotal} sections have sources`;
        break;
      default:
        status = "pass";
        message = "Check passed";
    }
    result.push({
      jurisdictionCode,
      documentKind,
      checkKey: c.check_key,
      severity: sev,
      status,
      message,
    });
  }
  return result;
}

/** getLegalInternalQADashboard – P1.6 */
export async function getLegalInternalQADashboard(
  supabase: SupabaseClient,
  jurisdictionCode?: string | null
): Promise<InternalQACheckResult[]> {
  const jurs = jurisdictionCode ? [jurisdictionCode] : JURISDICTION_ORDER;
  const results: InternalQACheckResult[] = [];
  for (const jur of jurs) {
    for (const kind of REQUIRED_DOCUMENT_KINDS) {
      const items = await runLegalInternalQAChecks(supabase, jur, kind);
      results.push(...items);
    }
  }
  return results;
}

/** getLegalConsistencyDashboard – P1.6 */
export async function getLegalConsistencyDashboard(
  supabase: SupabaseClient,
  jurisdictionCode: string | null
): Promise<ConsistencyFindingItem[]> {
  let q = supabase
    .schema("legal")
    .from("legal_consistency_findings")
    .select("id, jurisdiction_code, finding_key, severity, status, message, related_document_kinds, related_section_keys");
  if (jurisdictionCode) q = q.eq("jurisdiction_code", jurisdictionCode);
  const { data } = await q.order("jurisdiction_code").order("created_at", { ascending: false });

  return (data ?? []).map((r) => ({
    id: r.id,
    jurisdictionCode: r.jurisdiction_code,
    findingKey: r.finding_key,
    severity: (r.severity as ConsistencyFindingItem["severity"]) ?? "warning",
    status: (r.status as ConsistencyFindingItem["status"]) ?? "open",
    message: r.message,
    relatedDocumentKinds: Array.isArray(r.related_document_kinds) ? (r.related_document_kinds as string[]) : [],
    relatedSectionKeys: Array.isArray(r.related_section_keys) ? (r.related_section_keys as string[]) : [],
  }));
}

/** evaluatePreLegalFreezeStatus – P1.6 */
export async function evaluatePreLegalFreezeStatus(
  supabase: SupabaseClient,
  jurisdictionCode: string
): Promise<PreLegalFreezeStatusItem> {
  const coverageItems = await getLegalSourceCoverage(supabase, jurisdictionCode, null);
  const coveragePercent = coverageItems.length
    ? Math.min(...coverageItems.map((c) => c.coveragePercent))
    : 0;

  const { count: blockingCount } = await supabase
    .schema("legal")
    .from("legal_open_issues")
    .select("id", { count: "exact", head: true })
    .eq("jurisdiction_code", jurisdictionCode)
    .eq("blocking_for_review", true)
    .in("status", ["open", "in_progress", "blocked"]);

  const { count: failFindingsCount } = await supabase
    .schema("legal")
    .from("legal_consistency_findings")
    .select("id", { count: "exact", head: true })
    .eq("jurisdiction_code", jurisdictionCode)
    .eq("severity", "fail")
    .eq("status", "open");

  let requiredDocsQAPassed = true;
  for (const kind of PRE_LEGAL_FREEZE_REQUIRED_DOCS) {
    const checks = await runLegalInternalQAChecks(supabase, jurisdictionCode, kind);
    const hasFail = checks.some((c) => c.status === "fail");
    if (hasFail) requiredDocsQAPassed = false;
  }

  const { data: stage } = await supabase
    .schema("legal")
    .from("legal_review_stages")
    .select("pre_legal_freeze_status, pre_legal_freeze_snapshot_id")
    .eq("jurisdiction_code", jurisdictionCode)
    .maybeSingle();

  const blocking = blockingCount ?? 0;
  const failFindings = failFindingsCount ?? 0;

  let preLegalFreezeStatus: PreLegalFreezeStatusItem["preLegalFreezeStatus"] = "not_ready";
  if (stage?.pre_legal_freeze_status === "pre_legal_frozen") {
    preLegalFreezeStatus = "pre_legal_frozen";
  } else if (blocking > 0 || failFindings > 0 || !requiredDocsQAPassed) {
    preLegalFreezeStatus = !requiredDocsQAPassed ? "needs_qa" : "not_ready";
  } else if (coveragePercent < COVERAGE_PERCENT_MIN) {
    preLegalFreezeStatus = "needs_qa";
  } else {
    preLegalFreezeStatus = "qa_passed_pending_freeze";
  }

  return {
    jurisdictionCode,
    preLegalFreezeStatus,
    coveragePercent,
    blockingIssuesCount: blocking,
    failConsistencyFindingsCount: failFindings,
    requiredDocsQAPassed,
    latestFreezeSnapshotId: stage?.pre_legal_freeze_snapshot_id ?? null,
  };
}

/** getPreLegalFreezeDashboard – P1.6 */
export async function getPreLegalFreezeDashboard(
  supabase: SupabaseClient
): Promise<PreLegalFreezeStatusItem[]> {
  const results: PreLegalFreezeStatusItem[] = [];
  for (const code of JURISDICTION_ORDER) {
    results.push(await evaluatePreLegalFreezeStatus(supabase, code));
  }
  return results;
}

// ─── P1.7 Sign-off, Residual Risks, Handover ───

export type JurisdictionSignoffItem = {
  jurisdictionCode: string;
  signoffRole: "content_owner" | "qa_owner" | "legal_ops" | "management_optional";
  signoffStatus: "pending" | "approved" | "rejected";
  signedOffBy: string | null;
  signedOffAt: string | null;
  signoffNote: string | null;
  freezeSnapshotId: string | null;
};

export type ResidualRiskItem = {
  id: string;
  jurisdictionCode: string;
  documentKind: string | null;
  locale: string | null;
  sectionKey: string | null;
  glossaryTermKey: string | null;
  riskCategory: string;
  severity: "low" | "medium" | "high" | "critical";
  status: "open" | "mitigated" | "accepted" | "resolved";
  title: string;
  description: string | null;
  mitigationNote: string | null;
  needsExternalLegalReview: boolean;
  ownerUserId?: string | null;
};

export type HandoverStatusItem = {
  jurisdictionCode: string;
  handoverStatus: "not_ready" | "in_signoff" | "ready_for_handover" | "handed_over_for_legal_review";
  requiredSignoffsApproved: boolean;
  openBlockingIssuesCount: number;
  openBlockingResidualRisksCount: number;
  preLegalFreezeSnapshotPresent: boolean;
  latestHandoverSnapshotId: string | null;
};

export type LegalHandoverPackage = {
  jurisdictionCode: string;
  publisherProfileSnapshot: Record<string, unknown>;
  documents: Array<Record<string, unknown>>;
  glossary: Array<Record<string, unknown>>;
  sources: Array<Record<string, unknown>>;
  issues: Array<Record<string, unknown>>;
  residualRisks: Array<Record<string, unknown>>;
  internalQA: Array<Record<string, unknown>>;
  consistencyFindings: Array<Record<string, unknown>>;
  signoffs: Array<Record<string, unknown>>;
  preLegalFreeze: Record<string, unknown> | null;
  openUncertainties: string[];
};

const REQUIRED_SIGNOFF_ROLES = ["content_owner", "qa_owner", "legal_ops"];

/** getJurisdictionSignoffs – P1.7 */
export async function getJurisdictionSignoffs(
  supabase: SupabaseClient,
  jurisdictionCode: string | null
): Promise<JurisdictionSignoffItem[]> {
  let q = supabase
    .schema("legal")
    .from("legal_jurisdiction_signoffs")
    .select("jurisdiction_code, signoff_role, signoff_status, signed_off_by, signed_off_at, signoff_note, freeze_snapshot_id");
  if (jurisdictionCode) q = q.eq("jurisdiction_code", jurisdictionCode);
  const { data } = await q.order("jurisdiction_code").order("signoff_role");

  return (data ?? []).map((r) => ({
    jurisdictionCode: r.jurisdiction_code,
    signoffRole: r.signoff_role as JurisdictionSignoffItem["signoffRole"],
    signoffStatus: r.signoff_status as JurisdictionSignoffItem["signoffStatus"],
    signedOffBy: r.signed_off_by ?? null,
    signedOffAt: r.signed_off_at ?? null,
    signoffNote: r.signoff_note ?? null,
    freezeSnapshotId: r.freeze_snapshot_id ?? null,
  }));
}

/** getResidualRiskRegister – P1.7 */
export async function getResidualRiskRegister(
  supabase: SupabaseClient,
  jurisdictionCode: string | null,
  status: string | null,
  severity: string | null
): Promise<ResidualRiskItem[]> {
  let q = supabase
    .schema("legal")
    .from("legal_residual_risks")
    .select("id, jurisdiction_code, document_kind, locale, section_key, glossary_term_key, risk_category, severity, status, title, description, mitigation_note, needs_external_legal_review, owner_user_id");
  if (jurisdictionCode) q = q.eq("jurisdiction_code", jurisdictionCode);
  if (status) q = q.eq("status", status);
  if (severity) q = q.eq("severity", severity);
  const { data } = await q.order("jurisdiction_code").order("created_at", { ascending: false });

  return (data ?? []).map((r) => ({
    id: r.id,
    jurisdictionCode: r.jurisdiction_code,
    documentKind: r.document_kind ?? null,
    locale: r.locale ?? null,
    sectionKey: r.section_key ?? null,
    glossaryTermKey: r.glossary_term_key ?? null,
    riskCategory: r.risk_category,
    severity: (r.severity as ResidualRiskItem["severity"]) ?? "medium",
    status: (r.status as ResidualRiskItem["status"]) ?? "open",
    title: r.title,
    description: r.description ?? null,
    mitigationNote: r.mitigation_note ?? null,
    needsExternalLegalReview: r.needs_external_legal_review ?? true,
    ownerUserId: r.owner_user_id ?? null,
  }));
}

/** evaluateJurisdictionHandoverStatus – P1.7 */
export async function evaluateJurisdictionHandoverStatus(
  supabase: SupabaseClient,
  jurisdictionCode: string
): Promise<HandoverStatusItem> {
  const [signoffs, preLegalStage, blockingIssues, residualRisks, qaResults] = await Promise.all([
    getJurisdictionSignoffs(supabase, jurisdictionCode),
    supabase.schema("legal").from("legal_review_stages").select("pre_legal_freeze_status, pre_legal_freeze_snapshot_id").eq("jurisdiction_code", jurisdictionCode).maybeSingle(),
    supabase.schema("legal").from("legal_open_issues").select("id", { count: "exact", head: true }).eq("jurisdiction_code", jurisdictionCode).eq("blocking_for_review", true).in("status", ["open", "in_progress", "blocked"]),
    getResidualRiskRegister(supabase, jurisdictionCode, null, null),
    runLegalInternalQAChecks(supabase, jurisdictionCode, "legal_notice"),
  ]);

  const preLegalFreezeSnapshotPresent = preLegalStage.data?.pre_legal_freeze_status === "pre_legal_frozen";
  const preLegalSnapshotId = preLegalStage.data?.pre_legal_freeze_snapshot_id ?? null;

  const requiredApproved = REQUIRED_SIGNOFF_ROLES.every((role) => {
    const s = signoffs.find((x) => x.signoffRole === role);
    return s?.signoffStatus === "approved";
  });

  const openBlockingIssuesCount = blockingIssues.count ?? 0;
  const openBlockingResidualRisksCount = residualRisks.filter((r) => r.status === "open" && (r.severity === "high" || r.severity === "critical")).length;

  let requiredDocsQAPassed = !qaResults.some((c) => c.status === "fail");
  for (const kind of ["privacy_notice", "terms"]) {
    const checks = await runLegalInternalQAChecks(supabase, jurisdictionCode, kind);
    if (checks.some((c) => c.status === "fail")) {
      requiredDocsQAPassed = false;
      break;
    }
  }

  const { data: handoverRow } = await supabase
    .schema("legal")
    .from("legal_jurisdiction_handover")
    .select("handover_status, latest_handover_snapshot_id")
    .eq("jurisdiction_code", jurisdictionCode)
    .maybeSingle();

  const storedStatus = handoverRow?.handover_status;
  const latestHandoverSnapshotId = handoverRow?.latest_handover_snapshot_id ?? null;

  if (storedStatus === "handed_over_for_legal_review") {
    return {
      jurisdictionCode,
      handoverStatus: "handed_over_for_legal_review",
      requiredSignoffsApproved: requiredApproved,
      openBlockingIssuesCount,
      openBlockingResidualRisksCount,
      preLegalFreezeSnapshotPresent,
      latestHandoverSnapshotId,
    };
  }

  const gateSatisfied =
    requiredApproved &&
    preLegalFreezeSnapshotPresent &&
    openBlockingIssuesCount === 0 &&
    openBlockingResidualRisksCount === 0 &&
    requiredDocsQAPassed;

  let handoverStatus: HandoverStatusItem["handoverStatus"] = "not_ready";
  if (gateSatisfied) {
    handoverStatus = "ready_for_handover";
  } else if (preLegalFreezeSnapshotPresent && !requiredApproved) {
    handoverStatus = "in_signoff";
  } else if (openBlockingIssuesCount > 0 || openBlockingResidualRisksCount > 0 || !requiredDocsQAPassed) {
    handoverStatus = "not_ready";
  }

  return {
    jurisdictionCode,
    handoverStatus,
    requiredSignoffsApproved: requiredApproved,
    openBlockingIssuesCount,
    openBlockingResidualRisksCount,
    preLegalFreezeSnapshotPresent,
    latestHandoverSnapshotId,
  };
}

/** getLegalHandoverPackage – P1.7 */
export async function getLegalHandoverPackage(
  supabase: SupabaseClient,
  jurisdictionCode: string
): Promise<LegalHandoverPackage> {
  const [
    publisher,
    reviewPackage,
    sourceTraceability,
    openIssues,
    residualRisks,
    internalQA,
    consistencyFindings,
    signoffs,
    preLegalStage,
    preLegalSnapshot,
  ] = await Promise.all([
    supabase.schema("legal").from("system_publishers").select("*").eq("code", "easy_erp").maybeSingle(),
    getLegalReviewPackage(supabase, jurisdictionCode),
    getLegalSourceTraceability(supabase, jurisdictionCode, null),
    getLegalOpenIssues(supabase, jurisdictionCode, null, null),
    getResidualRiskRegister(supabase, jurisdictionCode, null, null),
    getLegalInternalQADashboard(supabase, jurisdictionCode),
    getLegalConsistencyDashboard(supabase, jurisdictionCode),
    getJurisdictionSignoffs(supabase, jurisdictionCode),
    supabase.schema("legal").from("legal_review_stages").select("pre_legal_freeze_status, pre_legal_freeze_snapshot_id").eq("jurisdiction_code", jurisdictionCode).maybeSingle(),
    supabase.schema("legal").from("legal_review_freeze_snapshots").select("snapshot_payload").eq("jurisdiction_code", jurisdictionCode).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);

  const openUncertainties: string[] = [];
  for (const r of residualRisks.filter((rr) => rr.status === "open")) {
    openUncertainties.push(`Residual risk: ${r.title} (${r.riskCategory})`);
  }
  for (const i of openIssues.filter((x) => x.sourceGap)) {
    openUncertainties.push(`Source gap: ${i.title}`);
  }

  const preLegalFreeze = preLegalStage.data?.pre_legal_freeze_status === "pre_legal_frozen" && preLegalSnapshot.data?.snapshot_payload
    ? (preLegalSnapshot.data.snapshot_payload as Record<string, unknown>)
    : null;

  return {
    jurisdictionCode,
    publisherProfileSnapshot: (publisher.data as Record<string, unknown>) ?? {},
    documents: reviewPackage.documents.map((d) => ({
      documentKind: d.documentKind,
      sectionCompleteness: d.sectionCompleteness,
      changeSummaries: d.changeSummaries,
    })),
    glossary: reviewPackage.glossary.map((g) => ({ key: g.key, label: g.label, status: g.status })),
    sources: sourceTraceability.map((s) => ({
      sourceType: s.sourceType,
      sourceTitle: s.sourceTitle,
      sourceUrl: s.sourceUrl,
      isPrimarySource: s.isPrimarySource,
    })),
    issues: openIssues.map((i) => ({
      id: i.id,
      title: i.title,
      status: i.status,
      blockingForReview: i.blockingForReview,
    })),
    residualRisks: residualRisks.map((r) => ({
      id: r.id,
      riskCategory: r.riskCategory,
      severity: r.severity,
      status: r.status,
      title: r.title,
      needsExternalLegalReview: r.needsExternalLegalReview,
    })),
    internalQA: internalQA.map((q) => ({
      documentKind: q.documentKind,
      checkKey: q.checkKey,
      status: q.status,
      message: q.message,
    })),
    consistencyFindings: consistencyFindings.map((c) => ({
      findingKey: c.findingKey,
      severity: c.severity,
      status: c.status,
      message: c.message,
    })),
    signoffs: signoffs.map((s) => ({
      signoffRole: s.signoffRole,
      signoffStatus: s.signoffStatus,
      signedOffAt: s.signedOffAt,
    })),
    preLegalFreeze,
    openUncertainties,
  };
}

/** getHandoverDashboard – P1.7 */
export async function getHandoverDashboard(
  supabase: SupabaseClient
): Promise<HandoverStatusItem[]> {
  const results: HandoverStatusItem[] = [];
  for (const code of JURISDICTION_ORDER) {
    results.push(await evaluateJurisdictionHandoverStatus(supabase, code));
  }
  return results;
}

// ─── P1.8 External Review, Counsel Feedback, Post-Review Revisions ───

export type ExternalReviewCycleItem = {
  id: string;
  jurisdictionCode: string;
  cycleLabel: string;
  cycleStatus: "draft" | "sent_for_review" | "feedback_received" | "resolution_in_progress" | "resolved" | "closed";
  externalCounselName: string | null;
  externalCounselFirm: string | null;
  handoverSnapshotId: string | null;
};

export type CounselFeedbackItem = {
  id: string;
  jurisdictionCode: string;
  reviewCycleId: string;
  documentKind: string | null;
  locale: string | null;
  sectionKey: string | null;
  glossaryTermKey: string | null;
  feedbackType: string;
  priority: "low" | "medium" | "high" | "critical";
  severity: "info" | "warning" | "fail";
  title: string;
  recommendation: string | null;
  requiresChange: boolean;
  status: "open" | "accepted_for_change" | "implemented" | "rejected_with_reason" | "deferred";
  resolutionNote: string | null;
  linkedOpenIssueId: string | null;
  linkedResidualRiskId: string | null;
};

export type PostReviewRevisionItem = {
  id: string;
  jurisdictionCode: string;
  reviewCycleId: string;
  revisionLabel: string;
  revisionStatus: "drafting" | "qa_required" | "re_frozen" | "re_handover_ready" | "re_handed_over";
  freezeSnapshotId: string | null;
  handoverSnapshotId: string | null;
};

/** getExternalReviewCycles – P1.8 */
export async function getExternalReviewCycles(
  supabase: SupabaseClient,
  jurisdictionCode: string | null
): Promise<ExternalReviewCycleItem[]> {
  let q = supabase
    .schema("legal")
    .from("legal_external_review_cycles")
    .select("id, jurisdiction_code, cycle_label, cycle_status, external_counsel_name, external_counsel_firm, handover_snapshot_id");
  if (jurisdictionCode) q = q.eq("jurisdiction_code", jurisdictionCode);
  const { data } = await q.order("created_at", { ascending: false });

  return (data ?? []).map((r) => ({
    id: r.id,
    jurisdictionCode: r.jurisdiction_code,
    cycleLabel: r.cycle_label,
    cycleStatus: r.cycle_status as ExternalReviewCycleItem["cycleStatus"],
    externalCounselName: r.external_counsel_name ?? null,
    externalCounselFirm: r.external_counsel_firm ?? null,
    handoverSnapshotId: r.handover_snapshot_id ?? null,
  }));
}

/** getCounselFeedbackRegister – P1.8 */
export async function getCounselFeedbackRegister(
  supabase: SupabaseClient,
  jurisdictionCode: string | null,
  reviewCycleId: string | null,
  status: string | null,
  priority: string | null
): Promise<CounselFeedbackItem[]> {
  let q = supabase
    .schema("legal")
    .from("legal_counsel_feedback")
    .select("id, jurisdiction_code, review_cycle_id, document_kind, locale, section_key, glossary_term_key, feedback_type, priority, severity, title, recommendation, requires_change, status, resolution_note, linked_open_issue_id, linked_residual_risk_id");
  if (jurisdictionCode) q = q.eq("jurisdiction_code", jurisdictionCode);
  if (reviewCycleId) q = q.eq("review_cycle_id", reviewCycleId);
  if (status) q = q.eq("status", status);
  if (priority) q = q.eq("priority", priority);
  const { data } = await q.order("created_at", { ascending: false });

  return (data ?? []).map((r) => ({
    id: r.id,
    jurisdictionCode: r.jurisdiction_code,
    reviewCycleId: r.review_cycle_id,
    documentKind: r.document_kind ?? null,
    locale: r.locale ?? null,
    sectionKey: r.section_key ?? null,
    glossaryTermKey: r.glossary_term_key ?? null,
    feedbackType: r.feedback_type,
    priority: (r.priority as CounselFeedbackItem["priority"]) ?? "medium",
    severity: (r.severity as CounselFeedbackItem["severity"]) ?? "warning",
    title: r.title,
    recommendation: r.recommendation ?? null,
    requiresChange: r.requires_change ?? true,
    status: (r.status as CounselFeedbackItem["status"]) ?? "open",
    resolutionNote: r.resolution_note ?? null,
    linkedOpenIssueId: r.linked_open_issue_id ?? null,
    linkedResidualRiskId: r.linked_residual_risk_id ?? null,
  }));
}

/** evaluateExternalReviewCycleStatus – P1.8 */
export async function evaluateExternalReviewCycleStatus(
  supabase: SupabaseClient,
  reviewCycleId: string
): Promise<{ cycleStatus: ExternalReviewCycleItem["cycleStatus"]; openCount: number; acceptedCount: number; finalCount: number }> {
  const { data: cycle } = await supabase
    .schema("legal")
    .from("legal_external_review_cycles")
    .select("cycle_status")
    .eq("id", reviewCycleId)
    .single();

  const { data: feedback } = await supabase
    .schema("legal")
    .from("legal_counsel_feedback")
    .select("status")
    .eq("review_cycle_id", reviewCycleId);

  const items = feedback ?? [];
  const openCount = items.filter((f) => f.status === "open").length;
  const acceptedCount = items.filter((f) => f.status === "accepted_for_change").length;
  const finalStates = ["implemented", "rejected_with_reason", "deferred"];
  const finalCount = items.filter((f) => finalStates.includes(f.status)).length;

  let cycleStatus: ExternalReviewCycleItem["cycleStatus"] = (cycle?.cycle_status as ExternalReviewCycleItem["cycleStatus"]) ?? "draft";
  if (cycleStatus === "draft" || cycleStatus === "sent_for_review") {
    if (openCount > 0) cycleStatus = "feedback_received";
  }
  if (cycleStatus === "feedback_received" && acceptedCount > 0) cycleStatus = "resolution_in_progress";
  if (finalCount === items.length && items.length > 0) cycleStatus = "resolved";

  return { cycleStatus, openCount, acceptedCount, finalCount };
}

/** getPostReviewRevisionDashboard – P1.8 */
export async function getPostReviewRevisionDashboard(
  supabase: SupabaseClient,
  jurisdictionCode: string | null
): Promise<PostReviewRevisionItem[]> {
  let q = supabase
    .schema("legal")
    .from("legal_post_review_revisions")
    .select("id, jurisdiction_code, review_cycle_id, revision_label, revision_status, freeze_snapshot_id, handover_snapshot_id");
  if (jurisdictionCode) q = q.eq("jurisdiction_code", jurisdictionCode);
  const { data } = await q.order("created_at", { ascending: false });

  return (data ?? []).map((r) => ({
    id: r.id,
    jurisdictionCode: r.jurisdiction_code,
    reviewCycleId: r.review_cycle_id,
    revisionLabel: r.revision_label,
    revisionStatus: (r.revision_status as PostReviewRevisionItem["revisionStatus"]) ?? "drafting",
    freezeSnapshotId: r.freeze_snapshot_id ?? null,
    handoverSnapshotId: r.handover_snapshot_id ?? null,
  }));
}

// ─── P1.9 Decision Log, Counsel Closure, Release Control ───

export type DecisionLogItem = {
  id: string;
  jurisdictionCode: string;
  decisionType: string;
  decisionStatus: "draft" | "approved" | "rejected" | "recorded";
  linkedReviewCycleId: string | null;
  linkedFeedbackId: string | null;
  linkedResidualRiskId: string | null;
  linkedOpenIssueId: string | null;
  decisionTitle: string;
  decidedBy: string | null;
  decidedAt: string | null;
};

export type CounselClosureItem = {
  id: string;
  reviewCycleId: string;
  jurisdictionCode: string;
  closureStatus: "open" | "ready_for_closure" | "closed";
  closedBy: string | null;
  closedAt: string | null;
};

export type ReleaseRiskAcceptanceItem = {
  id: string;
  jurisdictionCode: string;
  residualRiskId: string;
  acceptanceStatus: "open" | "accepted_for_release" | "unresolved_blocking" | "resolved";
  blocksRelease: boolean;
  acceptedBy: string | null;
  acceptedAt: string | null;
  acceptanceNote: string | null;
};

export type LegalReleaseStatusItem = {
  jurisdictionCode: string;
  releaseStatus: "not_releasable" | "releasable_with_accepted_risks" | "releasable" | "released";
  requiredDocsPublished: boolean;
  internalQAPassed: boolean;
  counselClosureSatisfied: boolean;
  blockingResidualRisksCount: number;
  acceptedResidualRisksCount: number;
  latestReleaseSnapshotId: string | null;
};

/** getLegalDecisionLog – P1.9 */
export async function getLegalDecisionLog(
  supabase: SupabaseClient,
  jurisdictionCode: string | null,
  decisionType: string | null,
  decisionStatus: string | null
): Promise<DecisionLogItem[]> {
  let q = supabase
    .schema("legal")
    .from("legal_decision_log")
    .select("id, jurisdiction_code, decision_type, decision_status, linked_review_cycle_id, linked_feedback_id, linked_residual_risk_id, linked_open_issue_id, decision_title, decided_by, decided_at");
  if (jurisdictionCode) q = q.eq("jurisdiction_code", jurisdictionCode);
  if (decisionType) q = q.eq("decision_type", decisionType);
  if (decisionStatus) q = q.eq("decision_status", decisionStatus);
  const { data } = await q.order("created_at", { ascending: false });
  return (data ?? []).map((r) => ({
    id: r.id,
    jurisdictionCode: r.jurisdiction_code,
    decisionType: r.decision_type,
    decisionStatus: (r.decision_status as DecisionLogItem["decisionStatus"]) ?? "draft",
    linkedReviewCycleId: r.linked_review_cycle_id ?? null,
    linkedFeedbackId: r.linked_feedback_id ?? null,
    linkedResidualRiskId: r.linked_residual_risk_id ?? null,
    linkedOpenIssueId: r.linked_open_issue_id ?? null,
    decisionTitle: r.decision_title,
    decidedBy: r.decided_by ?? null,
    decidedAt: r.decided_at ?? null,
  }));
}

/** getCounselReviewClosureDashboard – P1.9 */
export async function getCounselReviewClosureDashboard(
  supabase: SupabaseClient,
  jurisdictionCode: string | null
): Promise<CounselClosureItem[]> {
  let q = supabase
    .schema("legal")
    .from("legal_counsel_review_closure")
    .select("id, jurisdiction_code, review_cycle_id, closure_status, closed_by, closed_at");
  if (jurisdictionCode) q = q.eq("jurisdiction_code", jurisdictionCode);
  const { data } = await q.order("created_at", { ascending: false });
  return (data ?? []).map((r) => ({
    id: r.id,
    reviewCycleId: r.review_cycle_id,
    jurisdictionCode: r.jurisdiction_code,
    closureStatus: (r.closure_status as CounselClosureItem["closureStatus"]) ?? "open",
    closedBy: r.closed_by ?? null,
    closedAt: r.closed_at ?? null,
  }));
}

/** getReleaseRiskAcceptanceRegister – P1.9 */
export async function getReleaseRiskAcceptanceRegister(
  supabase: SupabaseClient,
  jurisdictionCode: string | null,
  acceptanceStatus: string | null
): Promise<ReleaseRiskAcceptanceItem[]> {
  let q = supabase
    .schema("legal")
    .from("legal_release_risk_acceptance")
    .select("id, jurisdiction_code, residual_risk_id, acceptance_status, blocks_release, accepted_by, accepted_at, acceptance_note");
  if (jurisdictionCode) q = q.eq("jurisdiction_code", jurisdictionCode);
  if (acceptanceStatus) q = q.eq("acceptance_status", acceptanceStatus);
  const { data } = await q.order("created_at", { ascending: false });
  return (data ?? []).map((r) => ({
    id: r.id,
    jurisdictionCode: r.jurisdiction_code,
    residualRiskId: r.residual_risk_id,
    acceptanceStatus: (r.acceptance_status as ReleaseRiskAcceptanceItem["acceptanceStatus"]) ?? "open",
    blocksRelease: r.blocks_release ?? true,
    acceptedBy: r.accepted_by ?? null,
    acceptedAt: r.accepted_at ?? null,
    acceptanceNote: r.acceptance_note ?? null,
  }));
}

/** evaluateLegalReleaseStatus – P1.9 */
export async function evaluateLegalReleaseStatus(
  supabase: SupabaseClient,
  jurisdictionCode: string
): Promise<LegalReleaseStatusItem> {
  const [contentPack, qaResults, residualRisks, riskAcceptances, releaseControl, externalCycles, counselClosures] = await Promise.all([
    getJurisdictionContentPackCompleteness(supabase, jurisdictionCode),
    getLegalInternalQADashboard(supabase, jurisdictionCode),
    getResidualRiskRegister(supabase, jurisdictionCode, "open", null),
    getReleaseRiskAcceptanceRegister(supabase, jurisdictionCode, null),
    supabase.schema("legal").from("legal_jurisdiction_release_control").select("release_status, latest_release_snapshot_id").eq("jurisdiction_code", jurisdictionCode).maybeSingle(),
    getExternalReviewCycles(supabase, jurisdictionCode),
    getCounselReviewClosureDashboard(supabase, jurisdictionCode),
  ]);

  const requiredDocsPublished = contentPack.length > 0 && contentPack.every((c) => c.hasPublishedCurrentVersion && !c.hasPlaceholderRisk);
  const internalQAPassed = qaResults.filter((r) => r.jurisdictionCode === jurisdictionCode).every((r) => r.status !== "fail");
  const cyclesForJur = externalCycles.filter((c) => c.jurisdictionCode === jurisdictionCode);
  const closuresForJur = counselClosures.filter((c) => c.jurisdictionCode === jurisdictionCode);
  const allCyclesClosed = cyclesForJur.length === 0 || cyclesForJur.every((c) => {
    const closure = closuresForJur.find((cl) => cl.reviewCycleId === c.id);
    return closure?.closureStatus === "closed";
  });
  const counselClosureSatisfied = cyclesForJur.length === 0 || allCyclesClosed;

  const blockingRisks = residualRisks.filter((r) => r.status === "open" && (r.severity === "high" || r.severity === "critical"));
  const acceptedForRelease = riskAcceptances.filter((r) => r.acceptanceStatus === "accepted_for_release");
  const unresolvedBlocking = riskAcceptances.filter((r) => r.acceptanceStatus === "unresolved_blocking");
  const blockingResidualRisksCount = blockingRisks.filter((r) => {
    const acc = riskAcceptances.find((a) => a.residualRiskId === r.id);
    return !acc || acc.acceptanceStatus === "open" || acc.acceptanceStatus === "unresolved_blocking";
  }).length;
  const acceptedResidualRisksCount = acceptedForRelease.length;

  let releaseStatus: LegalReleaseStatusItem["releaseStatus"] = (releaseControl.data?.release_status as LegalReleaseStatusItem["releaseStatus"]) ?? "not_releasable";
  if (releaseStatus === "released") {
    return {
      jurisdictionCode,
      releaseStatus: "released",
      requiredDocsPublished,
      internalQAPassed,
      counselClosureSatisfied,
      blockingResidualRisksCount,
      acceptedResidualRisksCount,
      latestReleaseSnapshotId: releaseControl.data?.latest_release_snapshot_id ?? null,
    };
  }

  const hasHandoverOrPostReview = true;
  if (!requiredDocsPublished || !internalQAPassed || !counselClosureSatisfied || !hasHandoverOrPostReview) {
    releaseStatus = "not_releasable";
  } else if (blockingResidualRisksCount > 0 || unresolvedBlocking.length > 0) {
    releaseStatus = "not_releasable";
  } else if (acceptedResidualRisksCount > 0) {
    releaseStatus = "releasable_with_accepted_risks";
  } else {
    releaseStatus = "releasable";
  }

  return {
    jurisdictionCode,
    releaseStatus,
    requiredDocsPublished,
    internalQAPassed,
    counselClosureSatisfied,
    blockingResidualRisksCount,
    acceptedResidualRisksCount,
    latestReleaseSnapshotId: releaseControl.data?.latest_release_snapshot_id ?? null,
  };
}

/** getLegalReleaseControlDashboard – P1.9 */
export async function getLegalReleaseControlDashboard(
  supabase: SupabaseClient
): Promise<LegalReleaseStatusItem[]> {
  const results: LegalReleaseStatusItem[] = [];
  for (const code of JURISDICTION_ORDER) {
    results.push(await evaluateLegalReleaseStatus(supabase, code));
  }
  return results;
}

// ─── P2.0 Tenant Runtime Activation, Acceptance, Health ───

export type TenantLegalRuntimeStatusItem = {
  id: string;
  tenantId: string;
  jurisdictionCode: string;
  releaseStatus: "inactive" | "scheduled" | "active" | "rolled_back" | "superseded";
  activationMode: "manual" | "country_default" | "tenant_override" | "staged_rollout";
  effectiveFrom: string | null;
  effectiveTo: string | null;
  releaseSnapshotId: string | null;
  previousAssignmentId?: string | null;
  rollbackAllowed?: boolean;
};

export type TenantAcceptanceBacklogItem = {
  tenantId: string;
  jurisdictionCode: string;
  documentKind: string;
  enforcementMode: "notice_only" | "soft_block" | "hard_block";
  activeVersionId: string | null;
  usersPendingAcceptance: number;
};

export type LegalRuntimeHealthItem = {
  tenantId: string | null;
  jurisdictionCode: string | null;
  severity: "info" | "warning" | "critical";
  checkKey: string;
  message: string;
};

export type TenantRuntimeAcceptanceResult =
  | { action: "no_action" }
  | { action: "notice_only"; versionId: string }
  | { action: "soft_block"; versionId: string }
  | { action: "hard_block"; versionId: string };

/** getTenantLegalRuntimeStatus – P2.0 (tenantId null = all tenants for admin) */
export async function getTenantLegalRuntimeStatus(
  supabase: SupabaseClient,
  tenantId: string | null
): Promise<TenantLegalRuntimeStatusItem[]> {
  let q = supabase
    .schema("legal")
    .from("tenant_legal_runtime_assignments")
    .select("id, tenant_id, jurisdiction_code, release_status, activation_mode, effective_from, effective_to, release_snapshot_id, previous_assignment_id, rollback_allowed")
    .in("release_status", ["inactive", "scheduled", "active"])
    .order("jurisdiction_code");
  if (tenantId) q = q.eq("tenant_id", tenantId);
  const { data } = await q;
  return (data ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    jurisdictionCode: r.jurisdiction_code,
    releaseStatus: (r.release_status as TenantLegalRuntimeStatusItem["releaseStatus"]) ?? "inactive",
    activationMode: (r.activation_mode as TenantLegalRuntimeStatusItem["activationMode"]) ?? "manual",
    effectiveFrom: r.effective_from ?? null,
    effectiveTo: r.effective_to ?? null,
    releaseSnapshotId: r.release_snapshot_id ?? null,
    previousAssignmentId: r.previous_assignment_id ?? null,
    rollbackAllowed: r.rollback_allowed ?? true,
  }));
}

/** getActiveTenantJurisdiction – P2.0: Liefert aktive Jurisdiction für Tenant aus Runtime-Assignment */
export async function getActiveTenantJurisdiction(
  supabase: SupabaseClient,
  tenantId: string | null
): Promise<string | null> {
  if (!tenantId) return null;
  const { data } = await supabase
    .schema("legal")
    .from("tenant_legal_runtime_assignments")
    .select("jurisdiction_code, effective_from, effective_to")
    .eq("tenant_id", tenantId)
    .eq("release_status", "active")
    .order("effective_from", { ascending: false, nullsFirst: false });
  const now = new Date();
  const active = (data ?? []).find((r) => {
    const fromOk = !r.effective_from || new Date(r.effective_from) <= now;
    const toOk = !r.effective_to || new Date(r.effective_to) > now;
    return fromOk && toOk;
  });
  return active?.jurisdiction_code ?? null;
}

/** getTenantLegalAcceptanceBacklog – P2.0 */
export async function getTenantLegalAcceptanceBacklog(
  supabase: SupabaseClient,
  tenantId: string | null,
  jurisdictionCode: string | null
): Promise<TenantAcceptanceBacklogItem[]> {
  let q = supabase
    .schema("legal")
    .from("tenant_legal_acceptance_runtime")
    .select("tenant_id, jurisdiction_code, document_kind, enforcement_mode, active_version_id");
  if (tenantId) q = q.eq("tenant_id", tenantId);
  if (jurisdictionCode) q = q.eq("jurisdiction_code", jurisdictionCode);
  const { data: configs } = await q.not("active_version_id", "is", null);

  const result: TenantAcceptanceBacklogItem[] = [];
  for (const c of configs ?? []) {
    const versionId = c.active_version_id as string;
    const { count } = await supabase
      .schema("legal")
      .from("legal_acceptance_events")
      .select("id", { count: "exact", head: true })
      .eq("legal_document_version_id", versionId);
    const acceptedCount = count ?? 0;
    const { count: totalUsers } = await supabase
      .schema("public")
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", c.tenant_id);
    const usersPendingAcceptance = Math.max(0, (totalUsers ?? 0) - acceptedCount);
    result.push({
      tenantId: c.tenant_id,
      jurisdictionCode: c.jurisdiction_code,
      documentKind: c.document_kind,
      enforcementMode: (c.enforcement_mode as TenantAcceptanceBacklogItem["enforcementMode"]) ?? "soft_block",
      activeVersionId: versionId,
      usersPendingAcceptance,
    });
  }
  return result;
}

/** getLegalRuntimeHealthDashboard – P2.0 */
export async function getLegalRuntimeHealthDashboard(
  supabase: SupabaseClient,
  tenantId?: string | null
): Promise<LegalRuntimeHealthItem[]> {
  const items: LegalRuntimeHealthItem[] = [];
  let assignments: { tenant_id: string; jurisdiction_code: string; release_status: string; effective_to: string | null }[] = [];
  let q = supabase.schema("legal").from("tenant_legal_runtime_assignments").select("tenant_id, jurisdiction_code, release_status, effective_to").eq("release_status", "active");
  if (tenantId) q = q.eq("tenant_id", tenantId);
  const { data } = await q;
  assignments = data ?? [];

  for (const a of assignments) {
    if (a.effective_to && new Date(a.effective_to) < new Date()) {
      items.push({
        tenantId: a.tenant_id,
        jurisdictionCode: a.jurisdiction_code,
        severity: "warning",
        checkKey: "tenant_assignment_not_stale",
        message: "Assignment effective_to is in the past",
      });
    }
    const { data: runtime } = await supabase
      .schema("legal")
      .from("tenant_legal_acceptance_runtime")
      .select("document_kind, active_version_id")
      .eq("tenant_id", a.tenant_id)
      .eq("jurisdiction_code", a.jurisdiction_code);
    const hasPrivacy = (runtime ?? []).some((r) => r.document_kind === "privacy_notice" && r.active_version_id);
    const hasTerms = (runtime ?? []).some((r) => r.document_kind === "terms" && r.active_version_id);
    if (!hasPrivacy) {
      items.push({
        tenantId: a.tenant_id,
        jurisdictionCode: a.jurisdiction_code,
        severity: "critical",
        checkKey: "active_privacy_present",
        message: "Active privacy_notice missing for tenant runtime",
      });
    }
    if (!hasTerms) {
      items.push({
        tenantId: a.tenant_id,
        jurisdictionCode: a.jurisdiction_code,
        severity: "critical",
        checkKey: "active_terms_present",
        message: "Active terms missing for tenant runtime",
      });
    }
  }
  return items;
}

/** evaluateTenantRuntimeAcceptanceRequirement – P2.0 */
export async function evaluateTenantRuntimeAcceptanceRequirement(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  documentKind: string
): Promise<TenantRuntimeAcceptanceResult> {
  const jurisdiction = await getActiveTenantJurisdiction(supabase, tenantId);
  if (!jurisdiction) return { action: "no_action" };

  const { data: config } = await supabase
    .schema("legal")
    .from("tenant_legal_acceptance_runtime")
    .select("enforcement_mode, active_version_id, grace_period_until")
    .eq("tenant_id", tenantId)
    .eq("jurisdiction_code", jurisdiction)
    .eq("document_kind", documentKind)
    .maybeSingle();

  if (!config?.active_version_id) return { action: "no_action" };
  const versionId = config.active_version_id as string;
  const graceUntil = config.grace_period_until ? new Date(config.grace_period_until) : null;
  if (graceUntil && new Date() < graceUntil) return { action: "no_action" };

  const { data: accepted } = await supabase
    .schema("legal")
    .from("legal_acceptance_events")
    .select("id")
    .eq("user_id", userId)
    .eq("legal_document_version_id", versionId)
    .maybeSingle();

  if (accepted) return { action: "no_action" };

  const mode = (config.enforcement_mode as "notice_only" | "soft_block" | "hard_block") ?? "soft_block";
  if (mode === "notice_only") return { action: "notice_only", versionId };
  if (mode === "hard_block") return { action: "hard_block", versionId };
  return { action: "soft_block", versionId };
}

// ─── P2.1 User-Facing Enforcement, Legal Center, Tenant Overview ───

export type RuntimeEnforcementDecision = {
  tenantId: string | null;
  userId: string | null;
  jurisdictionCode: string | null;
  documentKind: string;
  enforcementMode: "notice_only" | "soft_block" | "hard_block" | "no_action";
  activeVersionId: string | null;
  versionLabel: string | null;
  effectiveFrom: string | null;
  gracePeriodUntil: string | null;
  accepted: boolean;
  acceptedAt: string | null;
  messageKey: string | null;
};

export type UserLegalCenterItem = {
  documentKind: string;
  jurisdictionCode: string;
  versionId: string | null;
  versionLabel: string | null;
  effectiveFrom: string | null;
  enforcementMode: "notice_only" | "soft_block" | "hard_block" | "no_action";
  accepted: boolean;
  acceptedAt: string | null;
  isActive: boolean;
};

export type TenantRuntimeOverviewItem = {
  tenantId: string;
  jurisdictionCode: string;
  releaseStatus: "inactive" | "scheduled" | "active" | "rolled_back" | "superseded";
  activationMode: "manual" | "country_default" | "tenant_override" | "staged_rollout";
  effectiveFrom: string | null;
  rollbackAllowed: boolean;
  pendingTermsAcceptances: number;
  pendingPrivacyAcceptances: number;
  healthWarningsCount: number;
  /** P2.2 Adoption Monitoring */
  eligibleUsers: number;
  acceptedTermsUsers: number;
  acceptedPrivacyUsers: number;
  blockedUsers: number;
  adoptionRateTerms: number;
  adoptionRatePrivacy: number;
  lastAcceptanceActivity: string | null;
  activeDocumentCoverage: number;
  /** P2.3 Operational Follow-up */
  remindedUsersCount: number;
  escalationSeverity: "healthy" | "watch" | "action_needed" | "critical";
  lastReminderRun: string | null;
  lastEscalationActivity: string | null;
  /** P2.4 Policy/Automation */
  policyReminderEnabled: boolean;
  policyAutomationEnabled: boolean;
  policyAutomationPaused: boolean;
  policyIsDefault: boolean;
};

export type LegalRuntimeReminderRunItem = {
  id: string;
  runType: string;
  runAt: string;
  remindersCreated: number;
  jurisdictionCode: string | null;
  documentKind: string | null;
  /** P2.5 */
  runStatus?: string | null;
  runTrigger?: string | null;
  errorMessage?: string | null;
};

export type LegalRunReportingMetrics = {
  totalRuns: number;
  successfulRuns: number;
  failedRuns: number;
  skippedRuns: number;
  lastSuccessfulRun: string | null;
  lastFailedRun: string | null;
  totalRemindersSent: number;
  consecutiveFailures: number;
};

/** getUserRuntimeEnforcementDecisions – P2.1 */
export async function getUserRuntimeEnforcementDecisions(
  supabase: SupabaseClient,
  tenantId: string | null,
  userId: string,
  _locale: string | null
): Promise<RuntimeEnforcementDecision[]> {
  const result: RuntimeEnforcementDecision[] = [];
  if (!tenantId) return result;

  const jurisdiction = await getActiveTenantJurisdiction(supabase, tenantId);
  if (!jurisdiction) return result;

  const kinds: ("privacy_notice" | "terms")[] = ["privacy_notice", "terms"];
  for (const documentKind of kinds) {
    const evalResult = await evaluateTenantRuntimeAcceptanceRequirement(supabase, tenantId, userId, documentKind);
    if (evalResult.action === "no_action") {
      const { data: config } = await supabase
        .schema("legal")
        .from("tenant_legal_acceptance_runtime")
        .select("active_version_id, enforcement_mode, grace_period_until")
        .eq("tenant_id", tenantId)
        .eq("jurisdiction_code", jurisdiction)
        .eq("document_kind", documentKind)
        .maybeSingle();
      const versionId = config?.active_version_id as string | null;
      let accepted = false;
      let acceptedAt: string | null = null;
      if (versionId) {
        const { data: ev } = await supabase
          .schema("legal")
          .from("legal_acceptance_events")
          .select("accepted_at")
          .eq("user_id", userId)
          .eq("legal_document_version_id", versionId)
          .maybeSingle();
        accepted = !!ev;
        acceptedAt = ev?.accepted_at ?? null;
      }
      result.push({
        tenantId,
        userId,
        jurisdictionCode: jurisdiction,
        documentKind,
        enforcementMode: "no_action",
        activeVersionId: versionId ?? null,
        versionLabel: null,
        effectiveFrom: null,
        gracePeriodUntil: null,
        accepted,
        acceptedAt,
        messageKey: null,
      });
      continue;
    }

    const versionId = evalResult.action === "notice_only" || evalResult.action === "soft_block" || evalResult.action === "hard_block" ? evalResult.versionId : null;
    const { data: config } = await supabase
      .schema("legal")
      .from("tenant_legal_acceptance_runtime")
      .select("enforcement_mode, grace_period_until")
      .eq("tenant_id", tenantId)
      .eq("jurisdiction_code", jurisdiction)
      .eq("document_kind", documentKind)
      .maybeSingle();

    const { data: version } = versionId
      ? await supabase.schema("legal").from("legal_document_versions").select("version_label, effective_from").eq("id", versionId).maybeSingle()
      : { data: null };

    const graceUntil = config?.grace_period_until ? new Date(config.grace_period_until) : null;
    const gracePeriodUntil = graceUntil && graceUntil > new Date() ? config!.grace_period_until : null;

    result.push({
      tenantId,
      userId,
      jurisdictionCode: jurisdiction,
      documentKind,
      enforcementMode: evalResult.action as "notice_only" | "soft_block" | "hard_block",
      activeVersionId: versionId ?? null,
      versionLabel: version?.version_label ?? null,
      effectiveFrom: version?.effective_from ?? null,
      gracePeriodUntil,
      accepted: false,
      acceptedAt: null,
      messageKey: `legal.runtime.${evalResult.action}`,
    });
  }
  return result;
}

/** getUserLegalCenter – P2.1 */
export async function getUserLegalCenter(
  supabase: SupabaseClient,
  tenantId: string | null,
  userId: string,
  _locale: string | null
): Promise<UserLegalCenterItem[]> {
  const result: UserLegalCenterItem[] = [];
  const jurisdiction = tenantId ? await getActiveTenantJurisdiction(supabase, tenantId) : null;
  const effectiveJurisdiction = jurisdiction ?? "DE";

  const kinds: ("privacy_notice" | "terms")[] = ["privacy_notice", "terms"];
  for (const documentKind of kinds) {
    const { data: doc } = await supabase
      .schema("legal")
      .from("legal_documents")
      .select("id")
      .eq("jurisdiction_code", effectiveJurisdiction)
      .eq("document_kind", documentKind)
      .eq("is_active", true)
      .maybeSingle();
    if (!doc) continue;

    const { data: versions } = await supabase
      .schema("legal")
      .from("legal_document_versions")
      .select("id, version_label, effective_from, is_current")
      .eq("legal_document_id", doc.id)
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(5);

    const { data: runtime } = tenantId
      ? await supabase
          .schema("legal")
          .from("tenant_legal_acceptance_runtime")
          .select("active_version_id, enforcement_mode")
          .eq("tenant_id", tenantId)
          .eq("jurisdiction_code", effectiveJurisdiction)
          .eq("document_kind", documentKind)
          .maybeSingle()
      : { data: null };

    const activeVersionId = (runtime?.active_version_id as string) ?? versions?.find((v) => v.is_current)?.id ?? versions?.[0]?.id ?? null;
    const enforcementMode = (runtime?.enforcement_mode as "notice_only" | "soft_block" | "hard_block") ?? "no_action";

    for (const v of versions ?? []) {
      const { data: ev } = await supabase
        .schema("legal")
        .from("legal_acceptance_events")
        .select("accepted_at")
        .eq("user_id", userId)
        .eq("legal_document_version_id", v.id)
        .maybeSingle();

      result.push({
        documentKind,
        jurisdictionCode: effectiveJurisdiction,
        versionId: v.id,
        versionLabel: v.version_label ?? null,
        effectiveFrom: v.effective_from ?? null,
        enforcementMode: v.id === activeVersionId ? enforcementMode : "no_action",
        accepted: !!ev,
        acceptedAt: ev?.accepted_at ?? null,
        isActive: v.id === activeVersionId,
      });
    }
    if ((versions ?? []).length === 0) {
      result.push({
        documentKind,
        jurisdictionCode: effectiveJurisdiction,
        versionId: null,
        versionLabel: null,
        effectiveFrom: null,
        enforcementMode: "no_action",
        accepted: false,
        acceptedAt: null,
        isActive: false,
      });
    }
  }
  return result;
}

/** getTenantLegalRuntimeOverview – P2.1 */
export async function getTenantLegalRuntimeOverview(
  supabase: SupabaseClient,
  tenantId: string
): Promise<TenantRuntimeOverviewItem | null> {
  const { data: assignment } = await supabase
    .schema("legal")
    .from("tenant_legal_runtime_assignments")
    .select("id, jurisdiction_code, release_status, activation_mode, effective_from, rollback_allowed")
    .eq("tenant_id", tenantId)
    .eq("release_status", "active")
    .order("effective_from", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();

  if (!assignment) {
    return {
      tenantId,
      jurisdictionCode: "",
      releaseStatus: "inactive",
      activationMode: "manual",
      effectiveFrom: null,
      rollbackAllowed: false,
      pendingTermsAcceptances: 0,
      pendingPrivacyAcceptances: 0,
      healthWarningsCount: 0,
      eligibleUsers: 0,
      acceptedTermsUsers: 0,
      acceptedPrivacyUsers: 0,
      blockedUsers: 0,
      adoptionRateTerms: 0,
      adoptionRatePrivacy: 0,
      lastAcceptanceActivity: null,
      activeDocumentCoverage: 0,
      remindedUsersCount: 0,
      escalationSeverity: "healthy",
      lastReminderRun: null,
      lastEscalationActivity: null,
      policyReminderEnabled: true,
      policyAutomationEnabled: false,
      policyAutomationPaused: false,
      policyIsDefault: true,
    };
  }

  const [backlog, health] = await Promise.all([
    getTenantLegalAcceptanceBacklog(supabase, tenantId, assignment.jurisdiction_code),
    getLegalRuntimeHealthDashboard(supabase, tenantId),
  ]);

  const termsBacklog = backlog.find((b) => b.documentKind === "terms");
  const privacyBacklog = backlog.find((b) => b.documentKind === "privacy_notice" || b.documentKind === "privacy");

  const pendingTerms = termsBacklog?.usersPendingAcceptance ?? 0;
  const pendingPrivacy = privacyBacklog?.usersPendingAcceptance ?? 0;

  const { count: eligibleCount } = await supabase
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId);
  const eligibleUsers = eligibleCount ?? 0;

  const acceptedTermsUsers = eligibleUsers > 0 ? Math.max(0, eligibleUsers - pendingTerms) : 0;
  const acceptedPrivacyUsers = eligibleUsers > 0 ? Math.max(0, eligibleUsers - pendingPrivacy) : 0;

  const adoptionRateTerms = eligibleUsers > 0 ? acceptedTermsUsers / eligibleUsers : 0;
  const adoptionRatePrivacy = eligibleUsers > 0 ? acceptedPrivacyUsers / eligibleUsers : 0;

  const activeDocs = [termsBacklog?.activeVersionId, privacyBacklog?.activeVersionId].filter(Boolean).length;
  const activeDocumentCoverage = activeDocs; // 0, 1, or 2 for terms+privacy

  const versionIds = [
    ...(termsBacklog?.activeVersionId ? [termsBacklog.activeVersionId] : []),
    ...(privacyBacklog?.activeVersionId ? [privacyBacklog.activeVersionId] : []),
  ].filter((id): id is string => !!id);
  let lastAcceptanceActivity: string | null = null;
  if (versionIds.length > 0) {
    const { data: lastEv } = await supabase
      .schema("legal")
      .from("legal_acceptance_events")
      .select("accepted_at")
      .in("legal_document_version_id", versionIds)
      .order("accepted_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    lastAcceptanceActivity = lastEv?.accepted_at ?? null;
  }

  const blockedUsers = 0; // hard_block count would require per-user evaluation; keep 0 for now

  const healthWarningsCount = health.filter((h) => h.severity === "warning" || h.severity === "critical").length;

  let remindedUsersCount = 0;
  if (versionIds.length > 0) {
    const { data: remindedRows } = await supabase
      .schema("legal")
      .from("legal_runtime_reminder_sent")
      .select("user_id")
      .eq("tenant_id", tenantId)
      .in("legal_document_version_id", versionIds);
    remindedUsersCount = new Set((remindedRows ?? []).map((r) => (r as { user_id: string }).user_id)).size;
  }

  const { data: lastRun } = await supabase
    .schema("legal")
    .from("legal_runtime_reminder_runs")
    .select("run_at")
    .eq("tenant_id", tenantId)
    .eq("run_type", "reminder")
    .order("run_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const lastReminderRun = lastRun?.run_at ?? null;

  const policy = await getEffectiveTenantLegalRuntimePolicy(supabase, tenantId);

  const escalationSeverity = computeEscalationSeverity({
    eligibleUsers,
    pendingTerms,
    pendingPrivacy,
    adoptionRateTerms,
    adoptionRatePrivacy,
    healthWarningsCount,
    remindedUsersCount,
    policy,
  });

  const lastEscalationActivity =
    escalationSeverity !== "healthy" ? (lastAcceptanceActivity ?? lastReminderRun ?? new Date().toISOString()) : null;

  return {
    tenantId,
    jurisdictionCode: assignment.jurisdiction_code,
    releaseStatus: (assignment.release_status as TenantRuntimeOverviewItem["releaseStatus"]) ?? "active",
    activationMode: (assignment.activation_mode as TenantRuntimeOverviewItem["activationMode"]) ?? "manual",
    effectiveFrom: assignment.effective_from ?? null,
    rollbackAllowed: assignment.rollback_allowed ?? false,
    pendingTermsAcceptances: pendingTerms,
    pendingPrivacyAcceptances: pendingPrivacy,
    healthWarningsCount,
    eligibleUsers,
    acceptedTermsUsers,
    acceptedPrivacyUsers,
    blockedUsers,
    adoptionRateTerms,
    adoptionRatePrivacy,
    lastAcceptanceActivity,
    activeDocumentCoverage,
    remindedUsersCount,
    escalationSeverity,
    lastReminderRun,
    lastEscalationActivity,
    policyReminderEnabled: policy.reminderEnabled,
    policyAutomationEnabled: policy.automationEnabled,
    policyAutomationPaused: policy.automationPaused,
    policyIsDefault: policy.isDefault,
  };
}

/** getTenantLegalReminderRuns – P2.3/P2.5: Run-Historie mit Status für Operational Follow-up */
export async function getTenantLegalReminderRuns(
  supabase: SupabaseClient,
  tenantId: string,
  limit = 10
): Promise<LegalRuntimeReminderRunItem[]> {
  const { data } = await supabase
    .schema("legal")
    .from("legal_runtime_reminder_runs")
    .select("id, run_type, run_at, reminders_created, jurisdiction_code, document_kind, run_status, run_trigger, error_message")
    .eq("tenant_id", tenantId)
    .order("run_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map((r) => ({
    id: r.id,
    runType: r.run_type,
    runAt: r.run_at,
    remindersCreated: r.reminders_created ?? 0,
    jurisdictionCode: r.jurisdiction_code ?? null,
    documentKind: r.document_kind ?? null,
    runStatus: r.run_status ?? null,
    runTrigger: r.run_trigger ?? null,
    errorMessage: r.error_message ?? null,
  }));
}

/** getLegalRunReportingMetrics – P2.5: Operative Reporting-Kennzahlen pro Tenant */
export async function getLegalRunReportingMetrics(
  supabase: SupabaseClient,
  tenantId: string
): Promise<LegalRunReportingMetrics> {
  const { data: runs } = await supabase
    .schema("legal")
    .from("legal_runtime_reminder_runs")
    .select("run_at, run_status, reminders_created")
    .eq("tenant_id", tenantId)
    .eq("run_type", "reminder")
    .order("run_at", { ascending: false })
    .limit(500);

  const list = runs ?? [];
  const totalRuns = list.length;
  const successfulRuns = list.filter((r) => r.run_status === "completed").length;
  const failedRuns = list.filter((r) => r.run_status === "failed").length;
  const skippedRuns = list.filter((r) => r.run_status === "skipped").length;

  const lastSuccessful = list.find((r) => r.run_status === "completed");
  const lastFailed = list.find((r) => r.run_status === "failed");

  let consecutiveFailures = 0;
  for (const r of list) {
    if (r.run_status === "failed") consecutiveFailures++;
    else break;
  }

  const totalRemindersSent = list
    .filter((r) => r.run_status === "completed")
    .reduce((sum, r) => sum + (r.reminders_created ?? 0), 0);

  return {
    totalRuns,
    successfulRuns,
    failedRuns,
    skippedRuns,
    lastSuccessfulRun: lastSuccessful?.run_at ?? null,
    lastFailedRun: lastFailed?.run_at ?? null,
    totalRemindersSent,
    consecutiveFailures,
  };
}

/** getEffectiveTenantLegalDocument – P2.0 */
export async function getEffectiveTenantLegalDocument(
  supabase: SupabaseClient,
  tenantId: string | null,
  documentKind: string,
  locale: string,
  companyCountryCode?: string | null
): Promise<LegalDocumentContent | null> {
  const jurisdiction = tenantId
    ? await getActiveTenantJurisdiction(supabase, tenantId)
    : null;
  const effectiveJurisdiction = jurisdiction ?? (await resolveEffectiveJurisdiction(supabase, tenantId, companyCountryCode ?? null, locale));
  return getCurrentLegalDocument(supabase, effectiveJurisdiction, documentKind, locale);
}
