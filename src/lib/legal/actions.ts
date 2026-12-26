"use server";

import { createClient } from "@/lib/database/server";
import { hasPermission } from "@/lib/permissions/requirePermission";
import {
  createLegalRuntimeNotifications,
  hasRecentLegalRuntimeNotification,
} from "@/lib/legal/notifications";
import {
  getCurrentLegalDocument,
  getCurrentLegalDocumentByType,
  getJurisdictionDocumentAdminDetail,
  getJurisdictionDocumentAdminList,
  getResolvedJurisdictionInfo,
  getAllJurisdictionReleaseStatuses,
  getJurisdictionReleaseStatus,
  getThirdPartyNoticesPublicState,
  getUserCurrentLegalAcceptanceStatus,
  getUserLegalAcceptanceHistory,
  getJurisdictionContentPackCompleteness,
  getGlossaryCompleteness,
  getLegalOpsDashboard,
  getLegalDocumentSections,
  getLegalSourceTraceability,
  getTerminologyReviewMatrix,
  getLegalReviewPackage,
  getAllLegalReviewPackages,
  getLegalDraftingProgressMatrix,
  getLegalSourceCoverage,
  getLegalOpenIssues,
  getLegalReviewStagingDashboard,
  runLegalInternalQAChecks,
  getLegalInternalQADashboard,
  getLegalConsistencyDashboard,
  getPreLegalFreezeDashboard,
  evaluatePreLegalFreezeStatus,
  getJurisdictionSignoffs,
  getResidualRiskRegister,
  getLegalHandoverPackage,
  evaluateJurisdictionHandoverStatus,
  getHandoverDashboard,
  getExternalReviewCycles,
  getCounselFeedbackRegister,
  getPostReviewRevisionDashboard,
  getLegalDecisionLog,
  getCounselReviewClosureDashboard,
  getReleaseRiskAcceptanceRegister,
  evaluateLegalReleaseStatus,
  getLegalReleaseControlDashboard,
  evaluateExternalReviewCycleStatus,
  listLegalDocumentsForFooter,
  mustAcceptCurrentVersion,
  recordLegalAcceptance,
  resolveEffectiveJurisdiction,
  validateJurisdictionDocumentForPublish,
  getTenantLegalRuntimeStatus,
  getTenantLegalAcceptanceBacklog,
  getLegalRuntimeHealthDashboard,
  getActiveTenantJurisdiction,
  getEffectiveTenantLegalDocument,
  getUserRuntimeEnforcementDecisions,
  getUserLegalCenter,
  getTenantLegalRuntimeOverview,
  getTenantLegalReminderRuns,
  getLegalRunReportingMetrics,
} from "./resolvers";
import type { LegalRuntimeReminderRunItem, LegalRunReportingMetrics } from "./resolvers";
import { processReminderRun } from "./reminder-engine";
import {
  getEffectiveTenantLegalRuntimePolicy,
  type EffectiveLegalRuntimePolicy,
} from "./policy-resolution";
import type { PublishCheckResult } from "./validate-publish";
import type { InternalQACheckResult, ConsistencyFindingItem, PreLegalFreezeStatusItem } from "./resolvers";

export type {
  LegalDocumentContent,
  FooterLink,
  MustAcceptResult,
  ResolvedJurisdictionInfo,
  JurisdictionDocumentAdminItem,
  JurisdictionDocumentAdminDetail,
  AcceptanceStatusItem,
  AcceptanceHistoryItem,
  JurisdictionReleaseStatus,
  JurisdictionReleaseChecklistItem,
  ThirdPartyNoticesPublicState,
  ContentPackCompletenessItem,
  GlossaryCompletenessItem,
  LegalOpsDashboardItem,
  LegalSectionItem,
  SourceTraceabilityItem,
  TerminologyReviewItem,
  LegalReviewPackage,
  DraftingProgressItem,
  SourceCoverageItem,
  LegalOpenIssueItem,
  LegalReviewStagingItem,
  InternalQACheckResult,
  ConsistencyFindingItem,
  PreLegalFreezeStatusItem,
  JurisdictionSignoffItem,
  ResidualRiskItem,
  HandoverStatusItem,
  ExternalReviewCycleItem,
  CounselFeedbackItem,
  PostReviewRevisionItem,
  DecisionLogItem,
  CounselClosureItem,
  ReleaseRiskAcceptanceItem,
  LegalReleaseStatusItem,
  TenantLegalRuntimeStatusItem,
  TenantAcceptanceBacklogItem,
  LegalRuntimeHealthItem,
  RuntimeEnforcementDecision,
  UserLegalCenterItem,
  TenantRuntimeOverviewItem,
  LegalRuntimeReminderRunItem,
  LegalRunReportingMetrics,
} from "./resolvers";
import { isAllowedSectionKey } from "./section-keys";
export type { PublishCheckResult } from "./validate-publish";

export type GetLegalDocumentOptions = {
  surface?: string;
  tenantId?: string | null;
  companyCountryCode?: string | null;
};

/** Get current published legal document by type and locale (jurisdiction-aware) */
export async function getLegalDocument(
  documentType: string,
  locale: string,
  surface?: string,
  options?: GetLegalDocumentOptions
) {
  const supabase = await createClient();
  const tenantId = options?.tenantId ?? null;
  const companyCountryCode = options?.companyCountryCode ?? null;
  const jurisdictionCode = await resolveEffectiveJurisdiction(
    supabase,
    tenantId,
    companyCountryCode,
    locale
  );
  const documentKind =
    documentType === "imprint"
      ? "legal_notice"
      : documentType === "privacy"
        ? "privacy_notice"
        : documentType;
  return getCurrentLegalDocument(supabase, jurisdictionCode, documentKind, locale);
}

/** List footer links for legal documents (jurisdiction-specific labels) */
export async function getLegalFooterLinks(
  locale: string,
  surface?: string,
  options?: { tenantId?: string | null; companyCountryCode?: string | null }
) {
  const supabase = await createClient();
  let jurisdictionCode: string | null = null;
  if (options?.tenantId != null || options?.companyCountryCode != null) {
    jurisdictionCode = await resolveEffectiveJurisdiction(
      supabase,
      options.tenantId ?? null,
      options.companyCountryCode ?? null,
      locale
    );
  }
  return listLegalDocumentsForFooter(supabase, locale, surface, jurisdictionCode);
}

/** Check if user must accept current version of a document */
export async function checkMustAccept(userId: string, documentType: string) {
  const supabase = await createClient();
  return mustAcceptCurrentVersion(supabase, userId, documentType);
}

/** Validate document for publish (returns PublishCheckResult) */
export async function validateDocumentForPublish(
  versionId: string,
  jurisdictionCode: string,
  documentKind: string
) {
  const supabase = await createClient();
  return validateJurisdictionDocumentForPublish(
    supabase,
    versionId,
    jurisdictionCode,
    documentKind
  );
}

/** Publish legal document version – validierung zwingend vor Publish */
export async function publishLegalDocumentVersion(
  versionId: string,
  jurisdictionCode: string,
  documentKind: string
): Promise<
  | { ok: true }
  | { ok: false; error: string; publishCheckResult?: PublishCheckResult }
> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const result = await validateJurisdictionDocumentForPublish(
    supabase,
    versionId,
    jurisdictionCode,
    documentKind
  );

  await supabase.rpc("store_publish_check_result", {
    p_version_id: versionId,
    p_publish_check_result: result as unknown,
  });

  if (!result.isPublishable) {
    return { ok: false, error: "validation_failed", publishCheckResult: result };
  }

  const { data: rpc, error } = await supabase.rpc("publish_legal_document_version", {
    p_version_id: versionId,
    p_user_id: user.id,
    p_publish_check_result: result as unknown,
  });

  if (error) return { ok: false, error: error.message };
  const res = rpc as { ok?: boolean; error?: string };
  if (!res?.ok) return { ok: false, error: res.error ?? "publish_failed" };
  return { ok: true };
}

/** Move legal document version to review (draft -> review) */
export async function markLegalDocumentVersionForReview(
  versionId: string,
  reviewNote: string | null
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: rpc, error } = await supabase.rpc("mark_legal_document_version_for_review", {
    p_version_id: versionId,
    p_review_note: reviewNote,
  });
  if (error) return { ok: false, error: error.message };
  const res = rpc as { ok?: boolean; error?: string };
  if (!res?.ok) return { ok: false, error: res.error ?? "move_to_review_failed" };
  return { ok: true };
}

/** Approve legal document version review (sets reviewed_by, reviewed_at) */
export async function approveLegalDocumentVersionReview(
  versionId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const { data: rpc, error } = await supabase.rpc("approve_legal_document_version_review", {
    p_version_id: versionId,
    p_user_id: user.id,
  });
  if (error) return { ok: false, error: error.message };
  const res = rpc as { ok?: boolean; error?: string };
  if (!res?.ok) return { ok: false, error: res.error ?? "approve_review_failed" };
  return { ok: true };
}

/** Archive legal document version */
export async function archiveLegalDocumentVersion(
  versionId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const { data: rpc, error } = await supabase.rpc("archive_legal_document_version", {
    p_version_id: versionId,
    p_user_id: user.id,
  });

  if (error) return { ok: false, error: error.message };
  const res = rpc as { ok?: boolean; error?: string };
  if (!res?.ok) return { ok: false, error: res.error ?? "archive_failed" };
  return { ok: true };
}

/** Get resolved jurisdiction info for Settings hub */
export async function getResolvedJurisdictionInfoAction(
  tenantId: string | null,
  companyCountryCode: string | null,
  locale: string
) {
  const supabase = await createClient();
  return getResolvedJurisdictionInfo(supabase, tenantId, companyCountryCode, locale);
}

/** Get admin document list grouped by jurisdiction */
export async function getJurisdictionDocumentAdminListAction() {
  const supabase = await createClient();
  return getJurisdictionDocumentAdminList(supabase);
}

/** Get admin document detail */
export async function getJurisdictionDocumentAdminDetailAction(
  documentId: string,
  previewLocale: string | null
) {
  const supabase = await createClient();
  return getJurisdictionDocumentAdminDetail(supabase, documentId, previewLocale);
}

/** Get user current legal acceptance status for jurisdiction */
export async function getUserCurrentLegalAcceptanceStatusAction(
  userId: string,
  tenantId: string | null,
  jurisdictionCode: string
) {
  const supabase = await createClient();
  return getUserCurrentLegalAcceptanceStatus(supabase, userId, tenantId, jurisdictionCode);
}

/** Get user legal acceptance history */
export async function getUserLegalAcceptanceHistoryAction(
  userId: string,
  jurisdictionCode: string | null
) {
  const supabase = await createClient();
  return getUserLegalAcceptanceHistory(supabase, userId, jurisdictionCode);
}

/** Get jurisdiction release status for single jurisdiction */
export async function getJurisdictionReleaseStatusAction(jurisdictionCode: string) {
  const supabase = await createClient();
  return getJurisdictionReleaseStatus(supabase, jurisdictionCode);
}

/** Get all jurisdiction release statuses */
export async function getAllJurisdictionReleaseStatusesAction() {
  const supabase = await createClient();
  return getAllJurisdictionReleaseStatuses(supabase);
}

/** Get third-party notices public state (for /licenses) */
export async function getThirdPartyNoticesPublicStateAction() {
  const supabase = await createClient();
  return getThirdPartyNoticesPublicState(supabase);
}

/** Get jurisdiction content pack completeness */
export async function getJurisdictionContentPackCompletenessAction(jurisdictionCode: string) {
  const supabase = await createClient();
  return getJurisdictionContentPackCompleteness(supabase, jurisdictionCode);
}

/** Get glossary completeness */
export async function getGlossaryCompletenessAction(jurisdictionCode: string) {
  const supabase = await createClient();
  return getGlossaryCompleteness(supabase, jurisdictionCode);
}

/** Get legal ops dashboard (all jurisdictions) */
export async function getLegalOpsDashboardAction() {
  const supabase = await createClient();
  return getLegalOpsDashboard(supabase);
}

/** Get legal document sections */
export async function getLegalDocumentSectionsAction(versionId: string, locale: string) {
  const supabase = await createClient();
  return getLegalDocumentSections(supabase, versionId, locale);
}

/** Get legal source traceability */
export async function getLegalSourceTraceabilityAction(
  jurisdictionCode: string,
  documentKind: string | null
) {
  const supabase = await createClient();
  return getLegalSourceTraceability(supabase, jurisdictionCode, documentKind);
}

/** Get terminology review matrix */
export async function getTerminologyReviewMatrixAction(jurisdictionCode: string) {
  const supabase = await createClient();
  return getTerminologyReviewMatrix(supabase, jurisdictionCode);
}

/** Get legal review package */
export async function getLegalReviewPackageAction(jurisdictionCode: string) {
  const supabase = await createClient();
  return getLegalReviewPackage(supabase, jurisdictionCode);
}

/** Get all legal review packages */
export async function getAllLegalReviewPackagesAction() {
  const supabase = await createClient();
  return getAllLegalReviewPackages(supabase);
}

/** Save legal document section */
export async function saveLegalDocumentSection(
  versionId: string,
  locale: string,
  sectionKey: string,
  sectionLabel: string,
  contentMarkdown: string,
  documentKind: string,
  jurisdictionCode: string,
  options?: {
    isRequired?: boolean;
    status?: "draft" | "review" | "published";
    containsPlaceholderContent?: boolean;
    changeSummary?: string | null;
  }
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  if (!isAllowedSectionKey(documentKind, sectionKey)) {
    return { ok: false, error: "invalid_section_key" };
  }

  const { data: existing } = await supabase
    .schema("legal")
    .from("legal_document_sections")
    .select("id")
    .eq("legal_document_version_id", versionId)
    .eq("locale", locale)
    .eq("section_key", sectionKey)
    .maybeSingle();

  const row = {
    legal_document_version_id: versionId,
    jurisdiction_code: jurisdictionCode,
    document_kind: documentKind,
    locale,
    section_key: sectionKey,
    section_label: sectionLabel,
    content_markdown: contentMarkdown,
    is_required: options?.isRequired ?? true,
    status: options?.status ?? "draft",
    contains_placeholder_content: options?.containsPlaceholderContent ?? false,
    change_summary: options?.changeSummary ?? null,
    updated_at: new Date().toISOString(),
  };

  if (existing?.id) {
    const { error } = await supabase
      .schema("legal")
      .from("legal_document_sections")
      .update(row)
      .eq("id", existing.id);
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: existing.id };
  } else {
    const { data, error } = await supabase
      .schema("legal")
      .from("legal_document_sections")
      .insert({ ...row, created_at: new Date().toISOString() })
      .select("id")
      .single();
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: data.id };
  }
}

/** Save legal source reference */
export async function saveLegalSourceReference(
  jurisdictionCode: string,
  sourceType: string,
  sourceTitle: string,
  options?: {
    sourceUrl?: string | null;
    sourceJurisdiction?: string | null;
    sourceAuthority?: string | null;
    isPrimarySource?: boolean;
    checkedAt?: string | null;
    notes?: string | null;
    sourceId?: string | null;
  }
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const row = {
    jurisdiction_code: jurisdictionCode,
    source_type: sourceType,
    source_title: sourceTitle,
    source_url: options?.sourceUrl ?? null,
    source_jurisdiction: options?.sourceJurisdiction ?? null,
    source_authority: options?.sourceAuthority ?? null,
    is_primary_source: options?.isPrimarySource ?? false,
    checked_at: options?.checkedAt ?? null,
    notes: options?.notes ?? null,
    updated_at: new Date().toISOString(),
  };

  if (options?.sourceId) {
    const { error } = await supabase
      .schema("legal")
      .from("legal_source_references")
      .update(row)
      .eq("id", options.sourceId);
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: options.sourceId };
  } else {
    const { data, error } = await supabase
      .schema("legal")
      .from("legal_source_references")
      .insert({ ...row, created_at: new Date().toISOString() })
      .select("id")
      .single();
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: data.id };
  }
}

/** Link source to legal section */
export async function linkSourceToLegalSection(
  sectionId: string,
  sourceId: string,
  options?: { sourceRole?: string; needsLegalReview?: boolean }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const { error } = await supabase
    .schema("legal")
    .from("legal_section_sources")
    .upsert(
      {
        legal_document_section_id: sectionId,
        legal_source_reference_id: sourceId,
        source_role: options?.sourceRole ?? "supporting",
        needs_legal_review: options?.needsLegalReview ?? true,
      },
      { onConflict: "legal_document_section_id,legal_source_reference_id" }
    );
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** Link source to glossary entry */
export async function linkSourceToGlossaryEntry(
  glossaryEntryId: string,
  sourceId: string,
  options?: { sourceRole?: string; needsLegalReview?: boolean }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const { error } = await supabase
    .schema("legal")
    .from("legal_glossary_sources")
    .upsert(
      {
        legal_glossary_entry_id: glossaryEntryId,
        legal_source_reference_id: sourceId,
        source_role: options?.sourceRole ?? "supporting",
        needs_legal_review: options?.needsLegalReview ?? true,
      },
      { onConflict: "legal_glossary_entry_id,legal_source_reference_id" }
    );
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** Save terminology review item */
export async function saveTerminologyReviewItem(
  jurisdictionCode: string,
  termKey: string,
  preferredLabel: string,
  options?: {
    alternateLabels?: string[];
    contextNote?: string | null;
    status?: "draft" | "review" | "approved";
    sourceConfidence?: "low" | "medium" | "high" | null;
    itemId?: string | null;
  }
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const row = {
    jurisdiction_code: jurisdictionCode,
    term_key: termKey,
    preferred_label: preferredLabel,
    alternate_labels: options?.alternateLabels ?? null,
    context_note: options?.contextNote ?? null,
    status: options?.status ?? "draft",
    source_confidence: options?.sourceConfidence ?? null,
    updated_at: new Date().toISOString(),
  };

  if (options?.itemId) {
    const { error } = await supabase
      .schema("legal")
      .from("legal_terminology_review_items")
      .update(row)
      .eq("id", options.itemId);
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: options.itemId };
  } else {
    const { data, error } = await supabase
      .schema("legal")
      .from("legal_terminology_review_items")
      .upsert(row, { onConflict: "jurisdiction_code,term_key" })
      .select("id")
      .single();
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: data.id };
  }
}

const DRAFTING_STATUSES = ["not_started", "in_progress", "content_complete", "internally_reviewed", "ready_for_legal_review"] as const;
const ISSUE_CATEGORIES = ["missing_content", "missing_source", "terminology_conflict", "publisher_data_gap", "placeholder_risk", "translation_gap", "review_feedback", "structure_gap", "compliance_uncertainty", "other"] as const;
const ISSUE_PRIORITIES = ["low", "medium", "high", "critical"] as const;
const ISSUE_STATUSES = ["open", "in_progress", "blocked", "resolved", "wont_fix"] as const;
const STAGE_STATUSES = ["not_ready", "drafting_in_progress", "ready_for_internal_review", "internally_reviewed", "ready_for_legal_review", "frozen_for_legal_review"] as const;

/** Save legal drafting status – P1.5 */
export async function saveLegalDraftingStatus(
  jurisdictionCode: string,
  documentKind: string,
  draftingStatus: string,
  progressPercent: number,
  options?: { locale?: string | null; ownerUserId?: string | null; notes?: string | null }
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!DRAFTING_STATUSES.includes(draftingStatus as (typeof DRAFTING_STATUSES)[number])) {
    return { ok: false, error: "invalid_drafting_status" };
  }
  if (progressPercent < 0 || progressPercent > 100) {
    return { ok: false, error: "progress_percent_out_of_range" };
  }

  const locale = options?.locale ?? null;
  const row = {
    jurisdiction_code: jurisdictionCode,
    document_kind: documentKind,
    locale,
    drafting_status: draftingStatus,
    progress_percent: progressPercent,
    owner_user_id: options?.ownerUserId ?? null,
    last_worked_at: new Date().toISOString(),
    notes: options?.notes ?? null,
    updated_at: new Date().toISOString(),
  };

  const { data: existing } = await supabase
    .schema("legal")
    .from("legal_drafting_status")
    .select("id")
    .eq("jurisdiction_code", jurisdictionCode)
    .eq("document_kind", documentKind)
    .is("locale", locale)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabase.schema("legal").from("legal_drafting_status").update(row).eq("id", existing.id);
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: existing.id };
  } else {
    const { data, error } = await supabase
      .schema("legal")
      .from("legal_drafting_status")
      .insert({ ...row, created_at: new Date().toISOString() })
      .select("id")
      .single();
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: data.id };
  }
}

/** Save legal open issue – P1.5 */
export async function saveLegalOpenIssue(
  jurisdictionCode: string,
  title: string,
  issueCategory: string,
  options?: {
    documentKind?: string | null;
    locale?: string | null;
    sectionKey?: string | null;
    glossaryTermKey?: string | null;
    priority?: string;
    status?: string;
    description?: string | null;
    ownerUserId?: string | null;
    dueAt?: string | null;
    sourceGap?: boolean;
    blockingForReview?: boolean;
    issueId?: string | null;
  }
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!ISSUE_CATEGORIES.includes(issueCategory as (typeof ISSUE_CATEGORIES)[number])) {
    return { ok: false, error: "invalid_issue_category" };
  }
  const priority = options?.priority ?? "medium";
  const status = options?.status ?? "open";
  if (!ISSUE_PRIORITIES.includes(priority as (typeof ISSUE_PRIORITIES)[number])) {
    return { ok: false, error: "invalid_priority" };
  }
  if (!ISSUE_STATUSES.includes(status as (typeof ISSUE_STATUSES)[number])) {
    return { ok: false, error: "invalid_status" };
  }

  const row = {
    jurisdiction_code: jurisdictionCode,
    document_kind: options?.documentKind ?? null,
    locale: options?.locale ?? null,
    section_key: options?.sectionKey ?? null,
    glossary_term_key: options?.glossaryTermKey ?? null,
    issue_category: issueCategory,
    priority,
    status,
    title,
    description: options?.description ?? null,
    owner_user_id: options?.ownerUserId ?? null,
    due_at: options?.dueAt ?? null,
    source_gap: options?.sourceGap ?? false,
    blocking_for_review: options?.blockingForReview ?? false,
    created_by: user.id,
    updated_at: new Date().toISOString(),
  };

  if (options?.issueId) {
    const { error } = await supabase.schema("legal").from("legal_open_issues").update(row).eq("id", options.issueId);
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: options.issueId };
  } else {
    const { data, error } = await supabase
      .schema("legal")
      .from("legal_open_issues")
      .insert({ ...row, created_at: new Date().toISOString() })
      .select("id")
      .single();
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: data.id };
  }
}

/** Resolve legal open issue – P1.5 */
export async function resolveLegalOpenIssue(
  issueId: string,
  resolution: "resolved" | "wont_fix"
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (resolution !== "resolved" && resolution !== "wont_fix") {
    return { ok: false, error: "invalid_resolution" };
  }

  const { error } = await supabase
    .schema("legal")
    .from("legal_open_issues")
    .update({
      status: resolution,
      resolved_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", issueId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** Save legal review stage – P1.5 */
export async function saveLegalReviewStage(
  jurisdictionCode: string,
  stageStatus: string,
  options?: { frozenSnapshotId?: string | null; notes?: string | null }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!STAGE_STATUSES.includes(stageStatus as (typeof STAGE_STATUSES)[number])) {
    return { ok: false, error: "invalid_stage_status" };
  }

  if (stageStatus === "ready_for_legal_review") {
    const { count } = await supabase
      .schema("legal")
      .from("legal_open_issues")
      .select("id", { count: "exact", head: true })
      .eq("jurisdiction_code", jurisdictionCode)
      .eq("blocking_for_review", true)
      .in("status", ["open", "in_progress", "blocked"]);
    if ((count ?? 0) > 0) return { ok: false, error: "blocking_issues_exist" };
  }

  if (stageStatus === "frozen_for_legal_review") {
    const snapshotId = options?.frozenSnapshotId;
    if (!snapshotId) return { ok: false, error: "frozen_requires_snapshot" };
  }

  const row = {
    stage_status: stageStatus,
    frozen_snapshot_id: options?.frozenSnapshotId ?? null,
    notes: options?.notes ?? null,
    updated_by: user.id,
    updated_at: new Date().toISOString(),
  };
  if (stageStatus === "ready_for_internal_review") {
    (row as Record<string, unknown>).ready_for_internal_review_at = new Date().toISOString();
  }
  if (stageStatus === "ready_for_legal_review" || stageStatus === "frozen_for_legal_review") {
    (row as Record<string, unknown>).ready_for_legal_review_at = new Date().toISOString();
  }

  const { data: existing } = await supabase
    .schema("legal")
    .from("legal_review_stages")
    .select("id")
    .eq("jurisdiction_code", jurisdictionCode)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabase.schema("legal").from("legal_review_stages").update(row).eq("id", existing.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase
      .schema("legal")
      .from("legal_review_stages")
      .insert({
        jurisdiction_code: jurisdictionCode,
        ...row,
        created_at: new Date().toISOString(),
      });
    if (error) return { ok: false, error: error.message };
  }
  return { ok: true };
}

/** Create legal review freeze snapshot – P1.5 */
export async function createLegalReviewFreezeSnapshot(
  jurisdictionCode: string,
  snapshotLabel: string,
  options?: { notes?: string | null }
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const [reviewPackage, coverageItems, progressItems, issues] = await Promise.all([
    getLegalReviewPackage(supabase, jurisdictionCode),
    getLegalSourceCoverage(supabase, jurisdictionCode, null),
    getLegalDraftingProgressMatrix(supabase),
    getLegalOpenIssues(supabase, jurisdictionCode, null, null),
  ]);
  const releaseStatus = await getJurisdictionReleaseStatus(supabase, jurisdictionCode);

  const progressFiltered = progressItems.filter((p) => p.jurisdictionCode === jurisdictionCode);

  const payload = {
    jurisdictionCode,
    snapshotLabel,
    createdAt: new Date().toISOString(),
    reviewPackage,
    sourceCoverage: coverageItems,
    draftingProgress: progressFiltered,
    openIssues: issues,
    releaseReadiness: releaseStatus,
  };

  const { data, error } = await supabase
    .schema("legal")
    .from("legal_review_freeze_snapshots")
    .insert({
      jurisdiction_code: jurisdictionCode,
      snapshot_label: snapshotLabel,
      snapshot_payload: payload,
      created_by: user.id,
      notes: options?.notes ?? null,
      created_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };
  return { ok: true, id: data.id };
}

/** Get legal drafting progress matrix – P1.5 */
export async function getLegalDraftingProgressMatrixAction() {
  const supabase = await createClient();
  return getLegalDraftingProgressMatrix(supabase);
}

/** Get legal source coverage – P1.5 */
export async function getLegalSourceCoverageAction(
  jurisdictionCode: string | null,
  documentKind: string | null
) {
  const supabase = await createClient();
  return getLegalSourceCoverage(supabase, jurisdictionCode, documentKind);
}

/** Get legal open issues – P1.5 */
export async function getLegalOpenIssuesAction(
  jurisdictionCode: string | null,
  status: string | null,
  priority: string | null
) {
  const supabase = await createClient();
  return getLegalOpenIssues(supabase, jurisdictionCode, status, priority);
}

/** Get legal review staging dashboard – P1.5 */
export async function getLegalReviewStagingDashboardAction() {
  const supabase = await createClient();
  return getLegalReviewStagingDashboard(supabase);
}

// ─── P1.6 Section Production, Internal QA, Consistency, Pre-Legal-Freeze ───

const PRODUCTION_STATUSES = ["not_started", "drafting", "content_complete", "ready_for_internal_qa", "qa_passed"] as const;
const QA_STATUSES = ["not_reviewed", "in_review", "passed", "failed"] as const;

/** Save legal section production state – P1.6 */
export async function saveLegalSectionProductionState(
  sectionId: string,
  payload: {
    productionStatus?: string;
    qaStatus?: string;
    ownerUserId?: string | null;
    qaCheckedBy?: string | null;
    qaCheckedAt?: string | null;
    qaNote?: string | null;
  }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (payload.productionStatus != null) {
    if (!PRODUCTION_STATUSES.includes(payload.productionStatus as (typeof PRODUCTION_STATUSES)[number])) {
      return { ok: false, error: "invalid_production_status" };
    }
    updates.production_status = payload.productionStatus;
  }
  if (payload.qaStatus != null) {
    if (!QA_STATUSES.includes(payload.qaStatus as (typeof QA_STATUSES)[number])) {
      return { ok: false, error: "invalid_qa_status" };
    }
    updates.qa_status = payload.qaStatus;
  }
  if (payload.ownerUserId !== undefined) updates.owner_user_id = payload.ownerUserId;
  if (payload.qaCheckedBy !== undefined) updates.qa_checked_by = payload.qaCheckedBy;
  if (payload.qaCheckedAt !== undefined) updates.qa_checked_at = payload.qaCheckedAt;
  if (payload.qaNote !== undefined) updates.qa_note = payload.qaNote;

  const { error } = await supabase
    .schema("legal")
    .from("legal_document_sections")
    .update(updates)
    .eq("id", sectionId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** Run legal internal QA checks – P1.6 action wrapper */
export async function runLegalInternalQAChecksAction(
  jurisdictionCode: string,
  documentKind: string
): Promise<InternalQACheckResult[]> {
  const supabase = await createClient();
  return runLegalInternalQAChecks(supabase, jurisdictionCode, documentKind);
}

/** Get legal internal QA dashboard – P1.6 */
export async function getLegalInternalQADashboardAction(jurisdictionCode?: string | null) {
  const supabase = await createClient();
  return getLegalInternalQADashboard(supabase, jurisdictionCode);
}

/** Get legal consistency dashboard – P1.6 */
export async function getLegalConsistencyDashboardAction(jurisdictionCode: string | null) {
  const supabase = await createClient();
  return getLegalConsistencyDashboard(supabase, jurisdictionCode);
}

/** Get pre-legal-freeze dashboard – P1.6 */
export async function getPreLegalFreezeDashboardAction() {
  const supabase = await createClient();
  return getPreLegalFreezeDashboard(supabase);
}

/** Run consistency checks and return findings to be written – P1.6 helper */
async function runConsistencyChecks(
  supabase: Awaited<ReturnType<typeof createClient>>,
  jurisdictionCode: string
): Promise<Array<{ findingKey: string; severity: "warning" | "fail"; message: string; relatedDocumentKinds?: string[]; relatedSectionKeys?: string[] }>> {
  const findings: Array<{ findingKey: string; severity: "warning" | "fail"; message: string; relatedDocumentKinds?: string[]; relatedSectionKeys?: string[] }> = [];
  const { data: publisher } = await supabase.schema("legal").from("system_publishers").select("*").eq("code", "easy_erp").maybeSingle();
  const pub = publisher as Record<string, unknown> | null;

  const { data: docs } = await supabase
    .schema("legal")
    .from("legal_documents")
    .select("id, document_kind")
    .eq("jurisdiction_code", jurisdictionCode)
    .eq("is_active", true)
    .in("document_kind", ["legal_notice", "privacy_notice", "terms"]);

  const docKinds = (docs ?? []).map((d) => d.document_kind as string);
  if (docKinds.length === 0) return findings;

  if (!pub?.legal_name) {
    findings.push({ findingKey: "provider_legal_name_consistent", severity: "fail", message: "Publisher legal name missing in system profile", relatedDocumentKinds: docKinds });
  }
  if (!pub?.street || !pub?.postal_code || !pub?.city) {
    findings.push({ findingKey: "provider_address_consistent", severity: "warning", message: "Publisher address incomplete in system profile", relatedDocumentKinds: docKinds });
  }
  if (!pub?.contact_email) {
    findings.push({ findingKey: "provider_contact_consistent", severity: "warning", message: "Publisher contact email missing", relatedDocumentKinds: docKinds });
  }

  const { data: versions } = await supabase
    .schema("legal")
    .from("legal_document_versions")
    .select("id, legal_document_id")
    .in("legal_document_id", (docs ?? []).map((d) => d.id))
    .eq("is_current", true);

  const sectionData: Array<{ document_kind: string; section_key: string; content_markdown: string }> = [];
  for (const v of versions ?? []) {
    const doc = (docs ?? []).find((d) => d.id === v.legal_document_id);
    const kind = doc?.document_kind ?? "";
    const { data: sections } = await supabase
      .schema("legal")
      .from("legal_document_sections")
      .select("section_key, content_markdown")
      .eq("legal_document_version_id", v.id);
    for (const s of sections ?? []) {
      sectionData.push({ document_kind: kind, section_key: s.section_key, content_markdown: s.content_markdown ?? "" });
    }
  }

  const hasPlaceholder = sectionData.some((s) => /\[.*placeholder.*\]|TODO|FIXME|XXX/i.test(s.content_markdown));
  if (hasPlaceholder) {
    findings.push({
      findingKey: "document_label_terminology_consistent",
      severity: "warning",
      message: "Placeholder or TODO text detected in document sections",
      relatedDocumentKinds: [...new Set(sectionData.map((s) => s.document_kind))],
      relatedSectionKeys: [...new Set(sectionData.filter((s) => /\[.*placeholder.*\]|TODO|FIXME|XXX/i.test(s.content_markdown)).map((s) => s.section_key))],
    });
  }

  return findings;
}

/** Run legal consistency checks – P1.6: writes to legal_consistency_findings */
export async function runLegalConsistencyChecksAction(
  jurisdictionCode: string
): Promise<{ ok: true; findings: ConsistencyFindingItem[] } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const findings = await runConsistencyChecks(supabase, jurisdictionCode);
  const now = new Date().toISOString();

  // Delete existing auto-generated findings for this jurisdiction
  await supabase
    .schema("legal")
    .from("legal_consistency_findings")
    .delete()
    .eq("jurisdiction_code", jurisdictionCode)
    .eq("auto_generated", true);

  for (const f of findings) {
    await supabase.schema("legal").from("legal_consistency_findings").insert({
      jurisdiction_code: jurisdictionCode,
      finding_key: f.findingKey,
      severity: f.severity,
      status: "open",
      message: f.message,
      related_document_kinds: f.relatedDocumentKinds ?? [],
      related_section_keys: f.relatedSectionKeys ?? [],
      auto_generated: true,
      created_at: now,
      updated_at: now,
    });
  }

  const dashboard = await getLegalConsistencyDashboard(supabase, jurisdictionCode);
  return { ok: true, findings: dashboard };
}

/** Seed legal QA issues – P1.6: deduplicated open issues from QA checks, sources, placeholders, consistency */
export async function seedLegalQAIssuesAction(
  jurisdictionCode: string | null
): Promise<{ ok: true; seeded: number } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const candidates: Array<{
    jurisdictionCode: string;
    documentKind: string | null;
    locale: string | null;
    sectionKey: string | null;
    issueCategory: string;
    title: string;
    description?: string;
    priority: string;
    blockingForReview: boolean;
  }> = [];

  const jurs = jurisdictionCode ? [jurisdictionCode] : ["DE", "AT", "CH", "GB", "ES", "FR", "IT", "NL", "PL", "RU"];

  for (const jur of jurs) {
    const qaResults = await getLegalInternalQADashboard(supabase, jur);
    const consistencyItems = await getLegalConsistencyDashboard(supabase, jur);

    for (const q of qaResults) {
      if (q.status === "fail" || q.status === "warning") {
        candidates.push({
          jurisdictionCode: jur,
          documentKind: q.documentKind,
          locale: null,
          sectionKey: null,
          issueCategory: "internal_qa",
          title: `QA: ${q.checkKey} – ${q.message}`,
          description: q.message,
          priority: q.severity === "fail" ? "high" : "medium",
          blockingForReview: q.severity === "fail",
        });
      }
    }

    for (const c of consistencyItems) {
      if (c.status === "open" && (c.severity === "fail" || c.severity === "warning")) {
        candidates.push({
          jurisdictionCode: jur,
          documentKind: null,
          locale: null,
          sectionKey: null,
          issueCategory: "consistency",
          title: `Consistency: ${c.findingKey} – ${c.message}`,
          description: c.message,
          priority: c.severity === "fail" ? "high" : "medium",
          blockingForReview: c.severity === "fail",
        });
      }
    }
  }

  const { data: existing } = await supabase
    .schema("legal")
    .from("legal_open_issues")
    .select("id, jurisdiction_code, document_kind, locale, section_key, issue_category, title")
    .in("status", ["open", "in_progress", "blocked"]);

  const existingKeys = new Set(
    (existing ?? []).map((e) =>
      [e.jurisdiction_code, e.document_kind ?? "", e.locale ?? "", e.section_key ?? "", e.issue_category, e.title].join("|")
    )
  );

  let seeded = 0;
  const now = new Date().toISOString();
  for (const c of candidates) {
    const key = [c.jurisdictionCode, c.documentKind ?? "", c.locale ?? "", c.sectionKey ?? "", c.issueCategory, c.title].join("|");
    if (existingKeys.has(key)) continue;
    existingKeys.add(key);

    const { error } = await supabase.schema("legal").from("legal_open_issues").insert({
      jurisdiction_code: c.jurisdictionCode,
      document_kind: c.documentKind,
      locale: c.locale,
      section_key: c.sectionKey,
      issue_category: c.issueCategory,
      title: c.title,
      description: c.description ?? null,
      priority: c.priority,
      status: "open",
      blocking_for_review: c.blockingForReview,
      created_by: user.id,
      created_at: now,
      updated_at: now,
    });
    if (!error) seeded++;
  }

  return { ok: true, seeded };
}

/** Create pre-legal-freeze snapshot – P1.6: only when qa_passed_pending_freeze */
export async function createPreLegalFreezeSnapshot(
  jurisdictionCode: string,
  snapshotLabel: string,
  options?: { notes?: string | null }
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const status = await evaluatePreLegalFreezeStatus(supabase, jurisdictionCode);
  if (status.preLegalFreezeStatus !== "qa_passed_pending_freeze") {
    return { ok: false, error: "pre_legal_freeze_not_ready" };
  }

  const [reviewPackage, coverageItems, progressItems, issues] = await Promise.all([
    getLegalReviewPackage(supabase, jurisdictionCode),
    getLegalSourceCoverage(supabase, jurisdictionCode, null),
    getLegalDraftingProgressMatrix(supabase),
    getLegalOpenIssues(supabase, jurisdictionCode, null, null),
  ]);
  const releaseStatus = await getJurisdictionReleaseStatus(supabase, jurisdictionCode);
  const progressFiltered = progressItems.filter((p) => p.jurisdictionCode === jurisdictionCode);
  const consistencyItems = await getLegalConsistencyDashboard(supabase, jurisdictionCode);
  const qaResults = await getLegalInternalQADashboard(supabase, jurisdictionCode);

  const payload = {
    jurisdictionCode,
    snapshotLabel,
    createdAt: new Date().toISOString(),
    reviewPackage,
    sourceCoverage: coverageItems,
    draftingProgress: progressFiltered,
    openIssues: issues,
    releaseReadiness: releaseStatus,
    consistencyFindings: consistencyItems,
    internalQAResults: qaResults,
  };

  const { data, error } = await supabase
    .schema("legal")
    .from("legal_review_freeze_snapshots")
    .insert({
      jurisdiction_code: jurisdictionCode,
      snapshot_label: snapshotLabel,
      snapshot_payload: payload,
      created_by: user.id,
      notes: options?.notes ?? null,
      created_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };

  const { data: existingStage } = await supabase
    .schema("legal")
    .from("legal_review_stages")
    .select("id")
    .eq("jurisdiction_code", jurisdictionCode)
    .maybeSingle();

  const stageRow = {
    pre_legal_freeze_status: "pre_legal_frozen",
    pre_legal_freeze_snapshot_id: data.id,
    pre_legal_freeze_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  if (existingStage?.id) {
    const { error: updateErr } = await supabase
      .schema("legal")
      .from("legal_review_stages")
      .update(stageRow)
      .eq("id", existingStage.id);
    if (updateErr) return { ok: false, error: updateErr.message };
  } else {
    const { error: insertErr } = await supabase
      .schema("legal")
      .from("legal_review_stages")
      .insert({
        jurisdiction_code: jurisdictionCode,
        ...stageRow,
        stage_status: "not_ready",
        created_at: new Date().toISOString(),
      });
    if (insertErr) return { ok: false, error: insertErr.message };
  }
  return { ok: true, id: data.id };
}

// ─── P1.7 Sign-off, Residual Risks, Handover ───

const SIGNOFF_STATUSES = ["pending", "approved", "rejected"] as const;
const SIGNOFF_ROLES = ["content_owner", "qa_owner", "legal_ops", "management_optional"] as const;
const RISK_CATEGORIES = ["source_uncertainty", "jurisdictional_interpretation_risk", "terminology_uncertainty", "missing_primary_source", "translation_risk", "publisher_data_dependency", "cross_document_consistency_risk", "authority_reference_uncertainty", "other"] as const;
const RISK_SEVERITIES = ["low", "medium", "high", "critical"] as const;
const RISK_STATUSES = ["open", "mitigated", "accepted", "resolved"] as const;
const HANDOVER_STATUSES = ["not_ready", "in_signoff", "ready_for_handover", "handed_over_for_legal_review"] as const;

/** Save jurisdiction signoff – P1.7 */
export async function saveJurisdictionSignoff(
  jurisdictionCode: string,
  signoffRole: string,
  signoffStatus: string,
  options?: { signedOffBy?: string | null; signoffNote?: string | null; freezeSnapshotId?: string | null }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!SIGNOFF_STATUSES.includes(signoffStatus as (typeof SIGNOFF_STATUSES)[number])) {
    return { ok: false, error: "invalid_signoff_status" };
  }
  if (!SIGNOFF_ROLES.includes(signoffRole as (typeof SIGNOFF_ROLES)[number])) {
    return { ok: false, error: "invalid_signoff_role" };
  }

  const now = new Date().toISOString();
  const row = {
    signoff_status: signoffStatus,
    updated_at: now,
    ...(signoffStatus === "approved" || signoffStatus === "rejected"
      ? { signed_off_by: options?.signedOffBy ?? user.id, signed_off_at: now }
      : {}),
    ...(options?.signoffNote != null ? { signoff_note: options.signoffNote } : {}),
    ...(options?.freezeSnapshotId != null ? { freeze_snapshot_id: options.freezeSnapshotId } : {}),
  };

  const { data: existing } = await supabase
    .schema("legal")
    .from("legal_jurisdiction_signoffs")
    .select("id")
    .eq("jurisdiction_code", jurisdictionCode)
    .eq("signoff_role", signoffRole)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabase.schema("legal").from("legal_jurisdiction_signoffs").update(row).eq("id", existing.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase.schema("legal").from("legal_jurisdiction_signoffs").insert({
      jurisdiction_code: jurisdictionCode,
      signoff_role: signoffRole,
      signoff_status: signoffStatus,
      signed_off_by: signoffStatus === "approved" || signoffStatus === "rejected" ? (options?.signedOffBy ?? user.id) : null,
      signed_off_at: signoffStatus === "approved" || signoffStatus === "rejected" ? now : null,
      signoff_note: options?.signoffNote ?? null,
      freeze_snapshot_id: options?.freezeSnapshotId ?? null,
      created_at: now,
      updated_at: now,
    });
    if (error) return { ok: false, error: error.message };
  }
  return { ok: true };
}

/** Save residual risk – P1.7 */
export async function saveResidualRisk(
  jurisdictionCode: string,
  payload: {
    id?: string | null;
    documentKind?: string | null;
    locale?: string | null;
    sectionKey?: string | null;
    glossaryTermKey?: string | null;
    riskCategory: string;
    severity: string;
    status: string;
    title: string;
    description?: string | null;
    mitigationNote?: string | null;
    needsExternalLegalReview?: boolean;
  }
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!RISK_CATEGORIES.includes(payload.riskCategory as (typeof RISK_CATEGORIES)[number])) {
    return { ok: false, error: "invalid_risk_category" };
  }
  if (!RISK_SEVERITIES.includes(payload.severity as (typeof RISK_SEVERITIES)[number])) {
    return { ok: false, error: "invalid_severity" };
  }
  if (!RISK_STATUSES.includes(payload.status as (typeof RISK_STATUSES)[number])) {
    return { ok: false, error: "invalid_risk_status" };
  }

  const now = new Date().toISOString();
  const row = {
    jurisdiction_code: jurisdictionCode,
    document_kind: payload.documentKind ?? null,
    locale: payload.locale ?? null,
    section_key: payload.sectionKey ?? null,
    glossary_term_key: payload.glossaryTermKey ?? null,
    risk_category: payload.riskCategory,
    severity: payload.severity,
    status: payload.status,
    title: payload.title,
    description: payload.description ?? null,
    mitigation_note: payload.mitigationNote ?? null,
    needs_external_legal_review: payload.needsExternalLegalReview ?? true,
    updated_at: now,
  };

  if (payload.id) {
    const { error } = await supabase.schema("legal").from("legal_residual_risks").update(row).eq("id", payload.id);
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: payload.id };
  }

  const { data, error } = await supabase
    .schema("legal")
    .from("legal_residual_risks")
    .insert({
      ...row,
      created_by: user.id,
      created_at: now,
    })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  return { ok: true, id: data.id };
}

/** Resolve residual risk – P1.7 */
export async function resolveResidualRisk(
  riskId: string,
  newStatus: "mitigated" | "accepted" | "resolved"
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!["mitigated", "accepted", "resolved"].includes(newStatus)) {
    return { ok: false, error: "invalid_resolution_status" };
  }

  const updates: Record<string, unknown> = {
    status: newStatus,
    updated_at: new Date().toISOString(),
  };
  if (newStatus === "resolved") {
    updates.resolved_at = new Date().toISOString();
  }

  const { error } = await supabase
    .schema("legal")
    .from("legal_residual_risks")
    .update(updates)
    .eq("id", riskId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** Create legal handover snapshot – P1.7: only when ready_for_handover */
export async function createLegalHandoverSnapshot(
  jurisdictionCode: string,
  snapshotLabel: string,
  options?: { notes?: string | null }
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const status = await evaluateJurisdictionHandoverStatus(supabase, jurisdictionCode);
  if (status.handoverStatus !== "ready_for_handover") {
    return { ok: false, error: "handover_not_ready" };
  }

  const pkg = await getLegalHandoverPackage(supabase, jurisdictionCode);

  const { data, error } = await supabase
    .schema("legal")
    .from("legal_handover_snapshots")
    .insert({
      jurisdiction_code: jurisdictionCode,
      snapshot_label: snapshotLabel,
      snapshot_payload: pkg,
      created_by: user.id,
      notes: options?.notes ?? null,
      created_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };

  const { data: existingHandover } = await supabase
    .schema("legal")
    .from("legal_jurisdiction_handover")
    .select("id")
    .eq("jurisdiction_code", jurisdictionCode)
    .maybeSingle();

  const handoverRow = {
    handover_status: "ready_for_handover",
    latest_handover_snapshot_id: data.id,
    handover_ready_at: new Date().toISOString(),
    updated_by: user.id,
    updated_at: new Date().toISOString(),
  };

  if (existingHandover?.id) {
    const { error: updErr } = await supabase.schema("legal").from("legal_jurisdiction_handover").update(handoverRow).eq("id", existingHandover.id);
    if (updErr) return { ok: false, error: updErr.message };
  } else {
    const { error: insErr } = await supabase.schema("legal").from("legal_jurisdiction_handover").insert({
      jurisdiction_code: jurisdictionCode,
      ...handoverRow,
      created_at: new Date().toISOString(),
    });
    if (insErr) return { ok: false, error: insErr.message };
  }
  return { ok: true, id: data.id };
}

/** Set jurisdiction handover status – P1.7 */
export async function setJurisdictionHandoverStatus(
  jurisdictionCode: string,
  handoverStatus: string,
  options?: { handoverSnapshotId?: string | null; notes?: string | null }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!HANDOVER_STATUSES.includes(handoverStatus as (typeof HANDOVER_STATUSES)[number])) {
    return { ok: false, error: "invalid_handover_status" };
  }

  if (handoverStatus === "handed_over_for_legal_review") {
    const snapshotId = options?.handoverSnapshotId;
    if (!snapshotId) return { ok: false, error: "handover_snapshot_required" };
    const { data: snap } = await supabase
      .schema("legal")
      .from("legal_handover_snapshots")
      .select("id")
      .eq("id", snapshotId)
      .eq("jurisdiction_code", jurisdictionCode)
      .maybeSingle();
    if (!snap) return { ok: false, error: "handover_snapshot_not_found" };
  }

  const now = new Date().toISOString();
  const row: Record<string, unknown> = {
    handover_status: handoverStatus,
    updated_by: user.id,
    updated_at: now,
  };
  if (handoverStatus === "handed_over_for_legal_review") {
    row.handed_over_at = now;
    row.latest_handover_snapshot_id = options?.handoverSnapshotId ?? null;
  }
  if (options?.notes != null) row.notes = options.notes;

  const { data: existing } = await supabase
    .schema("legal")
    .from("legal_jurisdiction_handover")
    .select("id")
    .eq("jurisdiction_code", jurisdictionCode)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabase.schema("legal").from("legal_jurisdiction_handover").update(row).eq("id", existing.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase.schema("legal").from("legal_jurisdiction_handover").insert({
      jurisdiction_code: jurisdictionCode,
      ...row,
      created_at: now,
    });
    if (error) return { ok: false, error: error.message };
  }
  return { ok: true };
}

/** Get jurisdiction signoffs – P1.7 action wrapper */
export async function getJurisdictionSignoffsAction(jurisdictionCode: string | null) {
  const supabase = await createClient();
  return getJurisdictionSignoffs(supabase, jurisdictionCode);
}

/** Get residual risk register – P1.7 action wrapper */
export async function getResidualRiskRegisterAction(
  jurisdictionCode: string | null,
  status: string | null,
  severity: string | null
) {
  const supabase = await createClient();
  return getResidualRiskRegister(supabase, jurisdictionCode, status, severity);
}

/** Get legal handover package – P1.7 action wrapper */
export async function getLegalHandoverPackageAction(jurisdictionCode: string) {
  const supabase = await createClient();
  return getLegalHandoverPackage(supabase, jurisdictionCode);
}

/** Evaluate jurisdiction handover status – P1.7 action wrapper */
export async function evaluateJurisdictionHandoverStatusAction(jurisdictionCode: string) {
  const supabase = await createClient();
  return evaluateJurisdictionHandoverStatus(supabase, jurisdictionCode);
}

/** Get handover dashboard – P1.7 action wrapper */
export async function getHandoverDashboardAction() {
  const supabase = await createClient();
  return getHandoverDashboard(supabase);
}

// ─── P1.8 External Review, Counsel Feedback, Post-Review Revisions ───

const CYCLE_STATUSES = ["draft", "sent_for_review", "feedback_received", "resolution_in_progress", "resolved", "closed"] as const;
const FEEDBACK_TYPES = ["wording_change", "structural_change", "missing_disclosure", "source_concern", "terminology_change", "jurisdictional_risk", "translation_issue", "consistency_issue", "other"] as const;
const FEEDBACK_PRIORITIES = ["low", "medium", "high", "critical"] as const;
const FEEDBACK_SEVERITIES = ["info", "warning", "fail"] as const;
const FEEDBACK_STATUSES = ["open", "accepted_for_change", "implemented", "rejected_with_reason", "deferred"] as const;
const REVISION_STATUSES = ["drafting", "qa_required", "re_frozen", "re_handover_ready", "re_handed_over"] as const;

/** Save external review cycle – P1.8 */
export async function saveExternalReviewCycle(
  jurisdictionCode: string,
  payload: {
    id?: string | null;
    cycleLabel: string;
    cycleStatus: string;
    externalCounselName?: string | null;
    externalCounselFirm?: string | null;
    handoverSnapshotId?: string | null;
    startedAt?: string | null;
    completedAt?: string | null;
    notes?: string | null;
  }
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!CYCLE_STATUSES.includes(payload.cycleStatus as (typeof CYCLE_STATUSES)[number])) {
    return { ok: false, error: "invalid_cycle_status" };
  }

  const now = new Date().toISOString();
  const row = {
    jurisdiction_code: jurisdictionCode,
    cycle_label: payload.cycleLabel,
    cycle_status: payload.cycleStatus,
    external_counsel_name: payload.externalCounselName ?? null,
    external_counsel_firm: payload.externalCounselFirm ?? null,
    handover_snapshot_id: payload.handoverSnapshotId ?? null,
    started_at: payload.startedAt ?? null,
    completed_at: payload.completedAt ?? null,
    notes: payload.notes ?? null,
    updated_at: now,
  };

  if (payload.id) {
    const { error } = await supabase.schema("legal").from("legal_external_review_cycles").update(row).eq("id", payload.id);
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: payload.id };
  }

  const { data, error } = await supabase
    .schema("legal")
    .from("legal_external_review_cycles")
    .insert({ ...row, created_by: user.id, created_at: now })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  return { ok: true, id: data.id };
}

/** Save counsel feedback – P1.8 */
export async function saveCounselFeedback(
  jurisdictionCode: string,
  reviewCycleId: string,
  payload: {
    id?: string | null;
    documentKind?: string | null;
    locale?: string | null;
    sectionKey?: string | null;
    glossaryTermKey?: string | null;
    feedbackType: string;
    priority: string;
    severity: string;
    title: string;
    recommendation?: string | null;
    requiresChange?: boolean;
    status?: string;
    resolutionNote?: string | null;
    linkedOpenIssueId?: string | null;
    linkedResidualRiskId?: string | null;
  }
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!FEEDBACK_TYPES.includes(payload.feedbackType as (typeof FEEDBACK_TYPES)[number])) return { ok: false, error: "invalid_feedback_type" };
  if (!FEEDBACK_PRIORITIES.includes(payload.priority as (typeof FEEDBACK_PRIORITIES)[number])) return { ok: false, error: "invalid_priority" };
  if (!FEEDBACK_SEVERITIES.includes(payload.severity as (typeof FEEDBACK_SEVERITIES)[number])) return { ok: false, error: "invalid_severity" };
  const status = payload.status ?? "open";
  if (!FEEDBACK_STATUSES.includes(status as (typeof FEEDBACK_STATUSES)[number])) return { ok: false, error: "invalid_status" };
  if (status === "rejected_with_reason" && !payload.resolutionNote?.trim()) return { ok: false, error: "resolution_note_required" };

  const now = new Date().toISOString();
  const row = {
    jurisdiction_code: jurisdictionCode,
    review_cycle_id: reviewCycleId,
    document_kind: payload.documentKind ?? null,
    locale: payload.locale ?? null,
    section_key: payload.sectionKey ?? null,
    glossary_term_key: payload.glossaryTermKey ?? null,
    feedback_type: payload.feedbackType,
    priority: payload.priority,
    severity: payload.severity,
    title: payload.title,
    recommendation: payload.recommendation ?? null,
    requires_change: payload.requiresChange ?? true,
    status,
    resolution_note: payload.resolutionNote ?? null,
    linked_open_issue_id: payload.linkedOpenIssueId ?? null,
    linked_residual_risk_id: payload.linkedResidualRiskId ?? null,
    updated_at: now,
  };

  if (payload.id) {
    const { error } = await supabase.schema("legal").from("legal_counsel_feedback").update(row).eq("id", payload.id);
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: payload.id };
  }

  const { data, error } = await supabase
    .schema("legal")
    .from("legal_counsel_feedback")
    .insert({ ...row, created_at: now })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  return { ok: true, id: data.id };
}

/** Set counsel feedback status – P1.8 */
export async function setCounselFeedbackStatus(
  feedbackId: string,
  newStatus: string,
  options?: { resolutionNote?: string | null }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!FEEDBACK_STATUSES.includes(newStatus as (typeof FEEDBACK_STATUSES)[number])) return { ok: false, error: "invalid_status" };
  if (newStatus === "rejected_with_reason" && !options?.resolutionNote?.trim()) return { ok: false, error: "resolution_note_required" };

  const updates: Record<string, unknown> = { status: newStatus, updated_at: new Date().toISOString() };
  if (newStatus === "implemented") updates.resolved_at = new Date().toISOString();
  if (newStatus === "rejected_with_reason" && options?.resolutionNote != null) updates.resolution_note = options.resolutionNote;

  const { error } = await supabase.schema("legal").from("legal_counsel_feedback").update(updates).eq("id", feedbackId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** Derive changes from counsel feedback – P1.8 */
export async function deriveChangesFromCounselFeedback(
  feedbackId: string
): Promise<{ ok: true; linkedIssueId?: string; linkedRiskId?: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const { data: fb } = await supabase
    .schema("legal")
    .from("legal_counsel_feedback")
    .select("id, jurisdiction_code, document_kind, section_key, title, feedback_type, status")
    .eq("id", feedbackId)
    .single();
  if (!fb || fb.status !== "accepted_for_change") return { ok: false, error: "feedback_not_accepted" };

  let linkedIssueId: string | undefined;
  let linkedRiskId: string | undefined;

  const { data: existing } = await supabase
    .schema("legal")
    .from("legal_open_issues")
    .select("id")
    .eq("jurisdiction_code", fb.jurisdiction_code)
    .eq("document_kind", fb.document_kind ?? "")
    .eq("section_key", fb.section_key ?? "")
    .eq("title", fb.title)
    .in("status", ["open", "in_progress", "blocked"])
    .maybeSingle();

  if (!existing) {
    const { data: newIssue } = await supabase
      .schema("legal")
      .from("legal_open_issues")
      .insert({
        jurisdiction_code: fb.jurisdiction_code,
        document_kind: fb.document_kind ?? null,
        section_key: fb.section_key ?? null,
        issue_category: "counsel_feedback",
        title: fb.title,
        priority: "medium",
        status: "open",
        created_by: user.id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (newIssue) {
      linkedIssueId = newIssue.id;
      await supabase.schema("legal").from("legal_counsel_feedback").update({ linked_open_issue_id: newIssue.id, updated_at: new Date().toISOString() }).eq("id", feedbackId);
    }
  }

  if (["source_concern", "jurisdictional_risk"].includes(fb.feedback_type) && !linkedRiskId) {
    const { data: newRisk } = await supabase
      .schema("legal")
      .from("legal_residual_risks")
      .insert({
        jurisdiction_code: fb.jurisdiction_code,
        document_kind: fb.document_kind ?? null,
        section_key: fb.section_key ?? null,
        risk_category: "source_uncertainty",
        severity: "medium",
        status: "open",
        title: `Counsel: ${fb.title}`,
        needs_external_legal_review: true,
        created_by: user.id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (newRisk) {
      linkedRiskId = newRisk.id;
      await supabase.schema("legal").from("legal_counsel_feedback").update({ linked_residual_risk_id: newRisk.id, updated_at: new Date().toISOString() }).eq("id", feedbackId);
    }
  }

  return { ok: true, linkedIssueId, linkedRiskId };
}

/** Save post-review revision – P1.8 */
export async function savePostReviewRevision(
  jurisdictionCode: string,
  reviewCycleId: string,
  payload: {
    id?: string | null;
    revisionLabel: string;
    revisionStatus: string;
    freezeSnapshotId?: string | null;
    handoverSnapshotId?: string | null;
    notes?: string | null;
  }
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!REVISION_STATUSES.includes(payload.revisionStatus as (typeof REVISION_STATUSES)[number])) return { ok: false, error: "invalid_revision_status" };

  const now = new Date().toISOString();
  const row = {
    jurisdiction_code: jurisdictionCode,
    review_cycle_id: reviewCycleId,
    revision_label: payload.revisionLabel,
    revision_status: payload.revisionStatus,
    freeze_snapshot_id: payload.freezeSnapshotId ?? null,
    handover_snapshot_id: payload.handoverSnapshotId ?? null,
    notes: payload.notes ?? null,
    updated_at: now,
  };

  if (payload.id) {
    const { error } = await supabase.schema("legal").from("legal_post_review_revisions").update(row).eq("id", payload.id);
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: payload.id };
  }

  const { data, error } = await supabase
    .schema("legal")
    .from("legal_post_review_revisions")
    .insert({ ...row, created_by: user.id, created_at: now })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  return { ok: true, id: data.id };
}

/** Get external review cycles – P1.8 action wrapper */
export async function getExternalReviewCyclesAction(jurisdictionCode: string | null) {
  const supabase = await createClient();
  return getExternalReviewCycles(supabase, jurisdictionCode);
}

/** Get counsel feedback register – P1.8 action wrapper */
export async function getCounselFeedbackRegisterAction(
  jurisdictionCode: string | null,
  reviewCycleId: string | null,
  status: string | null,
  priority: string | null
) {
  const supabase = await createClient();
  return getCounselFeedbackRegister(supabase, jurisdictionCode, reviewCycleId, status, priority);
}

/** Get post-review revision dashboard – P1.8 action wrapper */
export async function getPostReviewRevisionDashboardAction(jurisdictionCode: string | null) {
  const supabase = await createClient();
  return getPostReviewRevisionDashboard(supabase, jurisdictionCode);
}

// ─── P1.9 Decision Log, Counsel Closure, Release Control ───

const DECISION_TYPES = ["feedback_resolution", "risk_acceptance", "risk_rejection", "issue_disposition", "handover_approval", "post_review_release_decision", "release_approval", "release_block"] as const;
const DECISION_STATUSES = ["draft", "approved", "rejected", "recorded"] as const;
const CLOSURE_STATUSES = ["open", "ready_for_closure", "closed"] as const;
const ACCEPTANCE_STATUSES = ["open", "accepted_for_release", "unresolved_blocking", "resolved"] as const;
const RELEASE_STATUSES = ["not_releasable", "releasable_with_accepted_risks", "releasable", "released"] as const;

/** saveLegalDecisionLogEntry – P1.9 */
export async function saveLegalDecisionLogEntry(
  jurisdictionCode: string,
  payload: {
    id?: string | null;
    decisionType: string;
    decisionStatus: string;
    linkedReviewCycleId?: string | null;
    linkedFeedbackId?: string | null;
    linkedResidualRiskId?: string | null;
    linkedOpenIssueId?: string | null;
    linkedPostReviewRevisionId?: string | null;
    linkedHandoverSnapshotId?: string | null;
    linkedReleaseSnapshotId?: string | null;
    decisionTitle: string;
    decisionNote?: string | null;
    decidedBy?: string | null;
    decidedAt?: string | null;
  }
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!DECISION_TYPES.includes(payload.decisionType as (typeof DECISION_TYPES)[number])) return { ok: false, error: "invalid_decision_type" };
  if (!DECISION_STATUSES.includes(payload.decisionStatus as (typeof DECISION_STATUSES)[number])) return { ok: false, error: "invalid_decision_status" };

  const now = new Date().toISOString();
  const isFinal = payload.decisionStatus === "approved" || payload.decisionStatus === "rejected";
  const row = {
    jurisdiction_code: jurisdictionCode,
    decision_type: payload.decisionType,
    decision_status: payload.decisionStatus,
    linked_review_cycle_id: payload.linkedReviewCycleId ?? null,
    linked_feedback_id: payload.linkedFeedbackId ?? null,
    linked_residual_risk_id: payload.linkedResidualRiskId ?? null,
    linked_open_issue_id: payload.linkedOpenIssueId ?? null,
    linked_post_review_revision_id: payload.linkedPostReviewRevisionId ?? null,
    linked_handover_snapshot_id: payload.linkedHandoverSnapshotId ?? null,
    linked_release_snapshot_id: payload.linkedReleaseSnapshotId ?? null,
    decision_title: payload.decisionTitle,
    decision_note: payload.decisionNote ?? null,
    decided_by: isFinal ? (payload.decidedBy ?? user.id) : null,
    decided_at: isFinal ? (payload.decidedAt ?? now) : null,
    updated_at: now,
  };

  if (payload.id) {
    const { error } = await supabase.schema("legal").from("legal_decision_log").update(row).eq("id", payload.id);
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: payload.id };
  }

  const { data, error } = await supabase
    .schema("legal")
    .from("legal_decision_log")
    .insert({ ...row, created_at: now })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  return { ok: true, id: data.id };
}

/** saveCounselReviewClosure – P1.9 */
export async function saveCounselReviewClosure(
  jurisdictionCode: string,
  reviewCycleId: string,
  payload: {
    id?: string | null;
    closureStatus: string;
    closureNote?: string | null;
    closedBy?: string | null;
    closedAt?: string | null;
  }
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!CLOSURE_STATUSES.includes(payload.closureStatus as (typeof CLOSURE_STATUSES)[number])) return { ok: false, error: "invalid_closure_status" };

  if (payload.closureStatus === "closed") {
    const evalResult = await evaluateExternalReviewCycleStatus(supabase, reviewCycleId);
    if (evalResult.cycleStatus !== "resolved" && evalResult.cycleStatus !== "closed") {
      return { ok: false, error: "review_cycle_not_resolved" };
    }
  }

  const now = new Date().toISOString();
  const isClosed = payload.closureStatus === "closed";
  const row = {
    jurisdiction_code: jurisdictionCode,
    review_cycle_id: reviewCycleId,
    closure_status: payload.closureStatus,
    closure_note: payload.closureNote ?? null,
    closed_by: isClosed ? (payload.closedBy ?? user.id) : null,
    closed_at: isClosed ? (payload.closedAt ?? now) : null,
    updated_at: now,
  };

  const { data: existing } = await supabase
    .schema("legal")
    .from("legal_counsel_review_closure")
    .select("id")
    .eq("review_cycle_id", reviewCycleId)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabase.schema("legal").from("legal_counsel_review_closure").update(row).eq("id", existing.id);
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: existing.id };
  }

  const { data, error } = await supabase
    .schema("legal")
    .from("legal_counsel_review_closure")
    .insert({ ...row, created_at: now })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  return { ok: true, id: data.id };
}

/** saveReleaseRiskAcceptance – P1.9 */
export async function saveReleaseRiskAcceptance(
  jurisdictionCode: string,
  residualRiskId: string,
  payload: {
    id?: string | null;
    acceptanceStatus: string;
    acceptanceNote?: string | null;
    acceptedBy?: string | null;
    acceptedAt?: string | null;
    blocksRelease?: boolean;
  }
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!ACCEPTANCE_STATUSES.includes(payload.acceptanceStatus as (typeof ACCEPTANCE_STATUSES)[number])) return { ok: false, error: "invalid_acceptance_status" };

  const now = new Date().toISOString();
  const isAccepted = payload.acceptanceStatus === "accepted_for_release";
  const row = {
    jurisdiction_code: jurisdictionCode,
    residual_risk_id: residualRiskId,
    acceptance_status: payload.acceptanceStatus,
    acceptance_note: payload.acceptanceNote ?? null,
    accepted_by: isAccepted ? (payload.acceptedBy ?? user.id) : null,
    accepted_at: isAccepted ? (payload.acceptedAt ?? now) : null,
    blocks_release: payload.blocksRelease ?? (payload.acceptanceStatus === "unresolved_blocking"),
    updated_at: now,
  };

  const { data: existing } = await supabase
    .schema("legal")
    .from("legal_release_risk_acceptance")
    .select("id")
    .eq("residual_risk_id", residualRiskId)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabase.schema("legal").from("legal_release_risk_acceptance").update(row).eq("id", existing.id);
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: existing.id };
  }

  const { data, error } = await supabase
    .schema("legal")
    .from("legal_release_risk_acceptance")
    .insert({ ...row, created_at: now })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  return { ok: true, id: data.id };
}

/** createLegalReleaseSnapshot – P1.9 */
export async function createLegalReleaseSnapshot(
  jurisdictionCode: string,
  snapshotLabel: string
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const status = await evaluateLegalReleaseStatus(supabase, jurisdictionCode);
  if (status.releaseStatus !== "releasable" && status.releaseStatus !== "releasable_with_accepted_risks") {
    return { ok: false, error: "jurisdiction_not_releasable" };
  }

  const handoverPkg = await getLegalHandoverPackage(supabase, jurisdictionCode);
  const decisionLog = await getLegalDecisionLog(supabase, jurisdictionCode, null, null);
  const riskAcceptances = await getReleaseRiskAcceptanceRegister(supabase, jurisdictionCode, null);
  const counselClosures = await getCounselReviewClosureDashboard(supabase, jurisdictionCode);
  const contentPack = await getJurisdictionContentPackCompleteness(supabase, jurisdictionCode);
  const qaResults = await getLegalInternalQADashboard(supabase, jurisdictionCode);

  const snapshotPayload = {
    publisherProfileSnapshot: handoverPkg.publisherProfileSnapshot,
    documents: handoverPkg.documents,
    glossary: handoverPkg.glossary,
    sources: handoverPkg.sources,
    decisionLog: decisionLog.map((d) => ({ id: d.id, decisionType: d.decisionType, decisionStatus: d.decisionStatus, decisionTitle: d.decisionTitle })),
    riskAcceptances: riskAcceptances.map((r) => ({ id: r.id, residualRiskId: r.residualRiskId, acceptanceStatus: r.acceptanceStatus })),
    counselClosures: counselClosures.filter((c) => c.jurisdictionCode === jurisdictionCode),
    contentPackCompleteness: contentPack,
    qaSummary: qaResults.filter((q) => q.jurisdictionCode === jurisdictionCode),
    releaseTimestamp: new Date().toISOString(),
    approvedBy: user.id,
  };

  const { data, error } = await supabase
    .schema("legal")
    .from("legal_release_snapshots")
    .insert({
      jurisdiction_code: jurisdictionCode,
      snapshot_label: snapshotLabel,
      snapshot_payload: snapshotPayload,
      created_by: user.id,
      created_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };

  await supabase
    .schema("legal")
    .from("legal_jurisdiction_release_control")
    .upsert({
      jurisdiction_code: jurisdictionCode,
      release_status: status.releaseStatus,
      latest_release_snapshot_id: data.id,
      updated_at: new Date().toISOString(),
      updated_by: user.id,
    }, { onConflict: "jurisdiction_code" });

  return { ok: true, id: data.id };
}

/** setLegalReleaseStatus – P1.9 */
export async function setLegalReleaseStatus(
  jurisdictionCode: string,
  newStatus: string,
  options?: { releaseSnapshotId?: string | null; releaseApprovedBy?: string | null }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!RELEASE_STATUSES.includes(newStatus as (typeof RELEASE_STATUSES)[number])) return { ok: false, error: "invalid_release_status" };

  if (newStatus === "released") {
    const snapshotId = options?.releaseSnapshotId;
    const approvedBy = options?.releaseApprovedBy ?? user.id;
    if (!snapshotId) return { ok: false, error: "release_snapshot_required" };

    const { data: existing } = await supabase
      .schema("legal")
      .from("legal_jurisdiction_release_control")
      .select("id")
      .eq("jurisdiction_code", jurisdictionCode)
      .maybeSingle();

    const row = {
      jurisdiction_code: jurisdictionCode,
      release_status: "released",
      released_at: new Date().toISOString(),
      latest_release_snapshot_id: snapshotId,
      release_approved_by: approvedBy,
      updated_at: new Date().toISOString(),
      updated_by: user.id,
    };

    if (existing?.id) {
      const { error } = await supabase.schema("legal").from("legal_jurisdiction_release_control").update(row).eq("id", existing.id);
      if (error) return { ok: false, error: error.message };
    } else {
      const { error } = await supabase.schema("legal").from("legal_jurisdiction_release_control").insert({ ...row, created_at: new Date().toISOString() });
      if (error) return { ok: false, error: error.message };
    }
    return { ok: true };
  }

  const { data: existing } = await supabase
    .schema("legal")
    .from("legal_jurisdiction_release_control")
    .select("id")
    .eq("jurisdiction_code", jurisdictionCode)
    .maybeSingle();

  const row = {
    jurisdiction_code: jurisdictionCode,
    release_status: newStatus,
    release_ready_at: (newStatus === "releasable" || newStatus === "releasable_with_accepted_risks") ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
    updated_by: user.id,
  };

  if (existing?.id) {
    const { error } = await supabase.schema("legal").from("legal_jurisdiction_release_control").update(row).eq("id", existing.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase.schema("legal").from("legal_jurisdiction_release_control").insert({ ...row, created_at: new Date().toISOString() });
    if (error) return { ok: false, error: error.message };
  }
  return { ok: true };
}

/** Get legal decision log – P1.9 action wrapper */
export async function getLegalDecisionLogAction(
  jurisdictionCode: string | null,
  decisionType: string | null,
  decisionStatus: string | null
) {
  const supabase = await createClient();
  return getLegalDecisionLog(supabase, jurisdictionCode, decisionType, decisionStatus);
}

/** Get counsel review closure dashboard – P1.9 action wrapper */
export async function getCounselReviewClosureDashboardAction(jurisdictionCode: string | null) {
  const supabase = await createClient();
  return getCounselReviewClosureDashboard(supabase, jurisdictionCode);
}

/** Get release risk acceptance register – P1.9 action wrapper */
export async function getReleaseRiskAcceptanceRegisterAction(
  jurisdictionCode: string | null,
  acceptanceStatus: string | null
) {
  const supabase = await createClient();
  return getReleaseRiskAcceptanceRegister(supabase, jurisdictionCode, acceptanceStatus);
}

/** Evaluate legal release status – P1.9 action wrapper */
export async function evaluateLegalReleaseStatusAction(jurisdictionCode: string) {
  const supabase = await createClient();
  return evaluateLegalReleaseStatus(supabase, jurisdictionCode);
}

/** Get legal release control dashboard – P1.9 action wrapper */
export async function getLegalReleaseControlDashboardAction() {
  const supabase = await createClient();
  return getLegalReleaseControlDashboard(supabase);
}

// ─── P2.0 Tenant Runtime Activation Actions ───

const RELEASE_STATUSES_P20 = ["inactive", "scheduled", "active", "rolled_back", "superseded"] as const;
const ACTIVATION_MODES = ["manual", "country_default", "tenant_override", "staged_rollout"] as const;
const ENFORCEMENT_MODES = ["notice_only", "soft_block", "hard_block"] as const;

/** assignTenantLegalRuntime – P2.0 */
export async function assignTenantLegalRuntime(payload: {
  tenantId: string;
  jurisdictionCode: string;
  releaseSnapshotId?: string | null;
  releaseStatus?: string;
  activationMode?: string;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  rollbackAllowed?: boolean;
  notes?: string | null;
  assignedBy?: string | null;
}): Promise<{ ok: true; assignmentId: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const status = await evaluateLegalReleaseStatus(supabase, payload.jurisdictionCode);
  if (status.releaseStatus !== "releasable" && status.releaseStatus !== "releasable_with_accepted_risks" && status.releaseStatus !== "released") {
    return { ok: false, error: "jurisdiction_not_releasable" };
  }

  const releaseStatus = (payload.releaseStatus && RELEASE_STATUSES_P20.includes(payload.releaseStatus as (typeof RELEASE_STATUSES_P20)[number]))
    ? payload.releaseStatus
    : payload.effectiveFrom && new Date(payload.effectiveFrom) > new Date()
      ? "scheduled"
      : "inactive";
  const activationMode = (payload.activationMode && ACTIVATION_MODES.includes(payload.activationMode as (typeof ACTIVATION_MODES)[number]))
    ? payload.activationMode
    : "manual";

  const row = {
    tenant_id: payload.tenantId,
    jurisdiction_code: payload.jurisdictionCode,
    release_snapshot_id: payload.releaseSnapshotId ?? status.latestReleaseSnapshotId ?? null,
    release_status: releaseStatus,
    activation_mode: activationMode,
    effective_from: payload.effectiveFrom ?? null,
    effective_to: payload.effectiveTo ?? null,
    rollback_allowed: payload.rollbackAllowed ?? true,
    notes: payload.notes ?? null,
    assigned_by: payload.assignedBy ?? user.id,
    assigned_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const { data: inserted, error } = await supabase
    .schema("legal")
    .from("tenant_legal_runtime_assignments")
    .insert(row)
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  if (!inserted?.id) return { ok: false, error: "insert_failed" };

  await supabase.schema("legal").from("tenant_legal_activation_audit").insert({
    tenant_id: payload.tenantId,
    jurisdiction_code: payload.jurisdictionCode,
    runtime_assignment_id: inserted.id,
    event_type: releaseStatus === "scheduled" ? "assignment_scheduled" : "assignment_created",
    event_payload: { releaseStatus, activationMode },
    performed_by: user.id,
  });

  return { ok: true, assignmentId: inserted.id };
}

/** activateTenantLegalRuntime – P2.0 */
export async function activateTenantLegalRuntime(payload: {
  assignmentId: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const { data: assignment, error: fetchErr } = await supabase
    .schema("legal")
    .from("tenant_legal_runtime_assignments")
    .select("id, tenant_id, jurisdiction_code")
    .eq("id", payload.assignmentId)
    .single();
  if (fetchErr || !assignment) return { ok: false, error: "assignment_not_found" };

  const { data: previousActive } = await supabase
    .schema("legal")
    .from("tenant_legal_runtime_assignments")
    .select("id")
    .eq("tenant_id", assignment.tenant_id)
    .eq("jurisdiction_code", assignment.jurisdiction_code)
    .eq("release_status", "active")
    .neq("id", payload.assignmentId);

  for (const p of previousActive ?? []) {
    await supabase
      .schema("legal")
      .from("tenant_legal_runtime_assignments")
      .update({ release_status: "superseded", updated_at: new Date().toISOString() })
      .eq("id", p.id);
  }

  const { error: updateErr } = await supabase
    .schema("legal")
    .from("tenant_legal_runtime_assignments")
    .update({
      release_status: "active",
      effective_from: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", payload.assignmentId);
  if (updateErr) return { ok: false, error: updateErr.message };

  await supabase.schema("legal").from("tenant_legal_activation_audit").insert({
    tenant_id: assignment.tenant_id,
    jurisdiction_code: assignment.jurisdiction_code,
    runtime_assignment_id: payload.assignmentId,
    event_type: "assignment_activated",
    event_payload: { previousIds: (previousActive ?? []).map((x) => x.id) },
    performed_by: user.id,
  });

  return { ok: true };
}

/** rollbackTenantLegalRuntime – P2.0 */
export async function rollbackTenantLegalRuntime(payload: {
  assignmentId: string;
  previousAssignmentId?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const { data: assignment, error: fetchErr } = await supabase
    .schema("legal")
    .from("tenant_legal_runtime_assignments")
    .select("id, tenant_id, jurisdiction_code, rollback_allowed, previous_assignment_id")
    .eq("id", payload.assignmentId)
    .single();
  if (fetchErr || !assignment) return { ok: false, error: "assignment_not_found" };
  if (!assignment.rollback_allowed) return { ok: false, error: "rollback_not_allowed" };

  const prevId = payload.previousAssignmentId ?? assignment.previous_assignment_id;
  if (!prevId) return { ok: false, error: "no_previous_assignment" };

  const { data: prev } = await supabase
    .schema("legal")
    .from("tenant_legal_runtime_assignments")
    .select("id")
    .eq("id", prevId)
    .eq("tenant_id", assignment.tenant_id)
    .eq("jurisdiction_code", assignment.jurisdiction_code)
    .single();
  if (!prev) return { ok: false, error: "previous_assignment_invalid" };

  await supabase
    .schema("legal")
    .from("tenant_legal_runtime_assignments")
    .update({ release_status: "rolled_back", updated_at: new Date().toISOString() })
    .eq("id", payload.assignmentId);

  await supabase
    .schema("legal")
    .from("tenant_legal_runtime_assignments")
    .update({ release_status: "active", updated_at: new Date().toISOString() })
    .eq("id", prevId);

  await supabase.schema("legal").from("tenant_legal_activation_audit").insert({
    tenant_id: assignment.tenant_id,
    jurisdiction_code: assignment.jurisdiction_code,
    runtime_assignment_id: payload.assignmentId,
    event_type: "assignment_rolled_back",
    event_payload: { previousAssignmentId: prevId },
    performed_by: user.id,
  });

  return { ok: true };
}

/** saveTenantAcceptanceRuntimeConfig – P2.0 */
export async function saveTenantAcceptanceRuntimeConfig(payload: {
  tenantId: string;
  jurisdictionCode: string;
  documentKind: string;
  enforcementMode: string;
  activeVersionId?: string | null;
  activeFrom?: string | null;
  gracePeriodUntil?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  if (!ENFORCEMENT_MODES.includes(payload.enforcementMode as (typeof ENFORCEMENT_MODES)[number])) {
    return { ok: false, error: "invalid_enforcement_mode" };
  }

  const row = {
    tenant_id: payload.tenantId,
    jurisdiction_code: payload.jurisdictionCode,
    document_kind: payload.documentKind,
    enforcement_mode: payload.enforcementMode,
    active_version_id: payload.activeVersionId ?? null,
    active_from: payload.activeFrom ?? null,
    grace_period_until: payload.gracePeriodUntil ?? null,
    updated_by: user.id,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .schema("legal")
    .from("tenant_legal_acceptance_runtime")
    .upsert(row, {
      onConflict: "tenant_id,jurisdiction_code,document_kind",
      ignoreDuplicates: false,
    });
  if (error) return { ok: false, error: error.message };

  await supabase.schema("legal").from("tenant_legal_activation_audit").insert({
    tenant_id: payload.tenantId,
    jurisdiction_code: payload.jurisdictionCode,
    event_type: "acceptance_runtime_updated",
    event_payload: { documentKind: payload.documentKind, enforcementMode: payload.enforcementMode },
    performed_by: user.id,
  });

  return { ok: true };
}

/** getTenantLegalRuntimeStatusAction – P2.0 */
export async function getTenantLegalRuntimeStatusAction(tenantId: string | null) {
  const supabase = await createClient();
  return getTenantLegalRuntimeStatus(supabase, tenantId);
}

/** getTenantLegalAcceptanceBacklogAction – P2.0 */
export async function getTenantLegalAcceptanceBacklogAction(tenantId: string | null, jurisdictionCode: string | null) {
  const supabase = await createClient();
  return getTenantLegalAcceptanceBacklog(supabase, tenantId, jurisdictionCode);
}

/** getLegalRuntimeHealthDashboardAction – P2.0 */
export async function getLegalRuntimeHealthDashboardAction(tenantId?: string | null) {
  const supabase = await createClient();
  return getLegalRuntimeHealthDashboard(supabase, tenantId);
}

export type { LegalOperationalDiagnosticsSnapshot } from "./governance-work-queue";

export type LegalActivationAuditSupportRow = {
  id: string;
  eventType: string;
  jurisdictionCode: string;
  createdAt: string;
};

/** P2.Final: Aggregated diagnostics for support (legal.admin, tenant-scoped, no PII in hints) */
export async function getLegalOperationalDiagnosticsAction(
  tenantId: string | null
): Promise<import("./governance-work-queue").LegalOperationalDiagnosticsSnapshot | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !tenantId) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const health = await getLegalRuntimeHealthDashboard(supabase, tenantId);
  const { buildLegalOperationalDiagnosticsSnapshot } = await import("./governance-work-queue");
  return buildLegalOperationalDiagnosticsSnapshot(supabase, tenantId, user.id, health);
}

/** P2.Final: Compact activation audit trail for support (no performed_by / identities) */
export async function listLegalActivationAuditSupportAction(
  tenantId: string | null,
  limit: number
): Promise<LegalActivationAuditSupportRow[] | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !tenantId) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const safeLimit = Math.max(1, Math.min(limit, 200));
  const { data } = await supabase
    .schema("legal")
    .from("tenant_legal_activation_audit")
    .select("id, event_type, jurisdiction_code, created_at")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(safeLimit);
  return (data ?? []).map((r) => ({
    id: String(r.id),
    eventType: String(r.event_type),
    jurisdictionCode: String(r.jurisdiction_code),
    createdAt: String(r.created_at),
  }));
}

/** acceptActiveRuntimeLegalDocument – P2.1 */
export async function acceptActiveRuntimeLegalDocument(payload: {
  tenantId: string;
  documentKind: string;
  versionId: string;
  locale: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const jurisdiction = await getActiveTenantJurisdiction(supabase, payload.tenantId);
  if (!jurisdiction) return { ok: false, error: "no_active_runtime" };

  const { data: config } = await supabase
    .schema("legal")
    .from("tenant_legal_acceptance_runtime")
    .select("active_version_id")
    .eq("tenant_id", payload.tenantId)
    .eq("jurisdiction_code", jurisdiction)
    .eq("document_kind", payload.documentKind)
    .maybeSingle();

  if (!config?.active_version_id || config.active_version_id !== payload.versionId) {
    return { ok: false, error: "version_outdated_or_invalid" };
  }

  await recordLegalAcceptance(
    supabase,
    user.id,
    payload.tenantId,
    payload.versionId,
    payload.locale,
    "settings"
  );

  // P2.2: Adoption milestone notifications for tenant admins
  const { count: acceptedCount } = await supabase
    .schema("legal")
    .from("legal_acceptance_events")
    .select("id", { count: "exact", head: true })
    .eq("legal_document_version_id", payload.versionId);
  const { count: totalUsers } = await supabase
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", payload.tenantId);
  const eligible = totalUsers ?? 0;
  const accepted = acceptedCount ?? 0;
  if (eligible > 0) {
    const rate = accepted / eligible;
    const docLabel = payload.documentKind === "privacy_notice" ? "Datenschutz" : "AGB";
    const milestones: Array<{ threshold: number; event: "adoption_milestone_50" | "adoption_milestone_90" | "adoption_milestone_100" }> = [
      { threshold: 0.5, event: "adoption_milestone_50" },
      { threshold: 0.9, event: "adoption_milestone_90" },
      { threshold: 1, event: "adoption_milestone_100" },
    ];
    for (const m of milestones) {
      if (rate >= m.threshold) {
        const sourceType = `LEGAL_RUNTIME_${m.event.toUpperCase()}_${payload.documentKind.toUpperCase()}`;
        const recent = await hasRecentLegalRuntimeNotification(
          supabase,
          payload.tenantId,
          sourceType
        );
        if (!recent) {
          await createLegalRuntimeNotifications(
            supabase,
            payload.tenantId,
            m.event,
            `Legal Runtime: ${docLabel} – ${Math.round(m.threshold * 100)}% Adoption erreicht`,
            `${accepted} von ${eligible} Nutzern haben akzeptiert.`,
            "/settings/tenant/legal-runtime",
            payload.documentKind.toUpperCase()
          );
          break;
        }
      }
    }
  }

  return { ok: true };
}

/** getUserRuntimeEnforcementDecisionsAction – P2.1 */
export async function getUserRuntimeEnforcementDecisionsAction(
  tenantId: string | null,
  userId: string,
  locale: string | null
) {
  const supabase = await createClient();
  return getUserRuntimeEnforcementDecisions(supabase, tenantId, userId, locale);
}

/** getUserLegalCenterAction – P2.1 */
export async function getUserLegalCenterAction(
  tenantId: string | null,
  userId: string,
  locale: string | null
) {
  const supabase = await createClient();
  return getUserLegalCenter(supabase, tenantId, userId, locale);
}

/** getTenantLegalRuntimeOverviewAction – P2.1 (P2.2: requires legal.admin, notifications) */
export async function getTenantLegalRuntimeOverviewAction(tenantId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const overview = await getTenantLegalRuntimeOverview(supabase, tenantId);

  // P2.2: Create notifications for low adoption / health warnings (deduplicated)
  if (overview) {
    const pending = overview.pendingTermsAcceptances + overview.pendingPrivacyAcceptances;
    const total = pending + 0; // eligible would need extra query; use pending as signal
    if (overview.healthWarningsCount > 0) {
      const recent = await hasRecentLegalRuntimeNotification(
        supabase,
        tenantId,
        "LEGAL_RUNTIME_HEALTH_WARNING"
      );
      if (!recent) {
        await createLegalRuntimeNotifications(
          supabase,
          tenantId,
          "health_warning",
          "Legal Runtime: Health-Warnungen",
          `${overview.healthWarningsCount} Health-Warnung(en) für ${overview.jurisdictionCode}.`,
          "/settings/tenant/legal-runtime"
        );
      }
    }
    if (pending > 0) {
      const recent = await hasRecentLegalRuntimeNotification(
        supabase,
        tenantId,
        "LEGAL_RUNTIME_PENDING_ACCEPTANCES"
      );
      if (!recent) {
        await createLegalRuntimeNotifications(
          supabase,
          tenantId,
          "pending_acceptances",
          "Legal Runtime: Ausstehende Akzeptanzen",
          `${pending} Nutzer haben noch nicht akzeptiert (Terms: ${overview.pendingTermsAcceptances}, Privacy: ${overview.pendingPrivacyAcceptances}).`,
          "/settings/tenant/legal-runtime"
        );
      }
    }
  }

  return overview;
}

/** triggerReminderRunAction – P2.3/P2.4: Manueller Reminder-Run (guard: legal.admin, policy cooldown) */
export async function triggerReminderRunAction(
  tenantId: string
): Promise<{ ok: true; remindersCreated: number } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!(await hasPermission(supabase, "legal.admin"))) return { ok: false, error: "forbidden" };

  const policy = await getEffectiveTenantLegalRuntimePolicy(supabase, tenantId);
  if (!policy.reminderEnabled) return { ok: false, error: "reminder_disabled" };

  const cooldownMs = policy.reminderCooldownHours * 60 * 60 * 1000;
  const since = new Date(Date.now() - cooldownMs).toISOString();
  const { data: recent } = await supabase
    .schema("legal")
    .from("legal_runtime_reminder_runs")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("run_type", "reminder")
    .gte("run_at", since)
    .limit(1);
  if ((recent?.length ?? 0) > 0) {
    return { ok: false, error: "reminder_run_cooldown" };
  }

  const result = await processReminderRun(supabase, tenantId, user.id);
  return { ok: true, remindersCreated: result.remindersCreated };
}

/** getEffectiveTenantLegalRuntimePolicyAction – P2.4 (guard: legal.admin) */
export async function getEffectiveTenantLegalRuntimePolicyAction(
  tenantId: string
): Promise<EffectiveLegalRuntimePolicy | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  return getEffectiveTenantLegalRuntimePolicy(supabase, tenantId);
}

export type UpdateTenantLegalRuntimePolicyInput = {
  reminderEnabled?: boolean;
  reminderStageFirst?: boolean;
  reminderStageFollowUp?: boolean;
  reminderStageFinal?: boolean;
  reminderCooldownHours?: number;
  escalationThresholdCritical?: number;
  escalationThresholdActionNeeded?: number;
  escalationThresholdWatch?: number;
  automationEnabled?: boolean;
  automationPaused?: boolean;
};

const POLICY_VALIDATION = {
  reminderCooldownHours: { min: 1, max: 168 },
  escalationMin: 0,
  escalationMax: 1,
} as const;

/** updateTenantLegalRuntimePolicyAction – P2.4 (guard: legal.admin, validation, audit) */
export async function updateTenantLegalRuntimePolicyAction(
  tenantId: string,
  input: UpdateTenantLegalRuntimePolicyInput
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!(await hasPermission(supabase, "legal.admin"))) return { ok: false, error: "forbidden" };

  if (input.reminderCooldownHours != null) {
    if (
      input.reminderCooldownHours < POLICY_VALIDATION.reminderCooldownHours.min ||
      input.reminderCooldownHours > POLICY_VALIDATION.reminderCooldownHours.max
    ) {
      return { ok: false, error: "invalid_reminder_cooldown" };
    }
  }
  for (const key of [
    "escalationThresholdCritical",
    "escalationThresholdActionNeeded",
    "escalationThresholdWatch",
  ] as const) {
    const v = input[key];
    if (v != null && (v < POLICY_VALIDATION.escalationMin || v > POLICY_VALIDATION.escalationMax)) {
      return { ok: false, error: "invalid_escalation_threshold" };
    }
  }
  if (
    input.escalationThresholdCritical != null &&
    input.escalationThresholdActionNeeded != null &&
    input.escalationThresholdCritical >= input.escalationThresholdActionNeeded
  ) {
    return { ok: false, error: "invalid_escalation_order" };
  }
  if (
    input.escalationThresholdActionNeeded != null &&
    input.escalationThresholdWatch != null &&
    input.escalationThresholdActionNeeded >= input.escalationThresholdWatch
  ) {
    return { ok: false, error: "invalid_escalation_order" };
  }

  const { data: existing } = await supabase
    .schema("legal")
    .from("tenant_legal_runtime_policy")
    .select("*")
    .eq("tenant_id", tenantId)
    .maybeSingle();

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
    updated_by: user.id,
  };
  if (input.reminderEnabled != null) updates.reminder_enabled = input.reminderEnabled;
  if (input.reminderStageFirst != null) updates.reminder_stage_first = input.reminderStageFirst;
  if (input.reminderStageFollowUp != null) updates.reminder_stage_follow_up = input.reminderStageFollowUp;
  if (input.reminderStageFinal != null) updates.reminder_stage_final = input.reminderStageFinal;
  if (input.reminderCooldownHours != null) updates.reminder_cooldown_hours = input.reminderCooldownHours;
  if (input.escalationThresholdCritical != null) updates.escalation_threshold_critical = input.escalationThresholdCritical;
  if (input.escalationThresholdActionNeeded != null) updates.escalation_threshold_action_needed = input.escalationThresholdActionNeeded;
  if (input.escalationThresholdWatch != null) updates.escalation_threshold_watch = input.escalationThresholdWatch;
  if (input.automationEnabled != null) updates.automation_enabled = input.automationEnabled;
  if (input.automationPaused != null) updates.automation_paused = input.automationPaused;

  if (existing) {
    for (const [k, v] of Object.entries(updates)) {
      if (k === "updated_at" || k === "updated_by") continue;
      const oldVal = existing[k as keyof typeof existing];
      if (oldVal !== v) {
        await supabase.schema("legal").from("tenant_legal_runtime_policy_audit").insert({
          tenant_id: tenantId,
          changed_by: user.id,
          field_changed: k,
          old_value: oldVal != null ? String(oldVal) : null,
          new_value: v != null ? String(v) : null,
        });
      }
    }
    const { error } = await supabase
      .schema("legal")
      .from("tenant_legal_runtime_policy")
      .update(updates)
      .eq("tenant_id", tenantId);
    if (error) return { ok: false, error: "update_failed" };
  } else {
    const insertRow = {
      tenant_id: tenantId,
      reminder_enabled: input.reminderEnabled ?? true,
      reminder_stage_first: input.reminderStageFirst ?? true,
      reminder_stage_follow_up: input.reminderStageFollowUp ?? true,
      reminder_stage_final: input.reminderStageFinal ?? true,
      reminder_cooldown_hours: input.reminderCooldownHours ?? 1,
      escalation_threshold_critical: input.escalationThresholdCritical ?? 0.5,
      escalation_threshold_action_needed: input.escalationThresholdActionNeeded ?? 0.75,
      escalation_threshold_watch: input.escalationThresholdWatch ?? 0.9,
      automation_enabled: input.automationEnabled ?? false,
      automation_paused: input.automationPaused ?? false,
      updated_at: new Date().toISOString(),
      updated_by: user.id,
    };
    const { error } = await supabase
      .schema("legal")
      .from("tenant_legal_runtime_policy")
      .insert(insertRow);
    if (error) return { ok: false, error: "insert_failed" };
  }
  return { ok: true };
}

/** getTenantLegalReminderRunsAction – P2.3/P2.5 (guard: legal.admin) */
export async function getTenantLegalReminderRunsAction(
  tenantId: string,
  limit?: number
): Promise<LegalRuntimeReminderRunItem[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  if (!(await hasPermission(supabase, "legal.admin"))) return [];
  return getTenantLegalReminderRuns(supabase, tenantId, limit);
}

/** getLegalRunReportingMetricsAction – P2.5 (guard: legal.admin) */
export async function getLegalRunReportingMetricsAction(
  tenantId: string
): Promise<LegalRunReportingMetrics | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  return getLegalRunReportingMetrics(supabase, tenantId);
}

/** getEffectivenessMetricsAction – P2.6 (guard: legal.admin) */
export async function getEffectivenessMetricsAction(
  tenantId: string,
  windowDays?: 7 | 30 | 90
) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const { getEffectivenessMetrics } = await import("./effectiveness-analytics");
  return getEffectivenessMetrics(supabase, tenantId, windowDays ?? 90);
}

/** getTenantHealthTrendsAction – P2.6 (guard: legal.admin) */
export async function getTenantHealthTrendsAction(
  tenantId: string,
  windowDays?: 7 | 30 | 90
) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const { getTenantHealthTrends } = await import("./tenant-health-trends");
  return getTenantHealthTrends(supabase, tenantId, windowDays ?? 30);
}

/** getComplianceReportAction – P2.6 (guard: legal.admin) */
export async function getComplianceReportAction(tenantId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const { getComplianceReport } = await import("./compliance-reporting");
  return getComplianceReport(supabase, tenantId);
}

export type LegalComplianceEvidenceSnapshotItem = {
  id: string;
  createdAt: string;
  createdBy: string | null;
  sourceTimeWindowDays: number;
  generationTrigger: string;
  /** P2.8: Review-Workflow */
  reviewId?: string | null;
  reviewStatus?: "open" | "reviewed" | "confirmed" | "escalated";
  /** P2.9: Resolution & Closure */
  resolutionId?: string | null;
  resolutionStatus?: "open" | "in_review" | "confirmed" | "exception_granted" | "rejected" | "closed";
};

/** getComplianceEvidenceSnapshotsAction – P2.7 (guard: legal.admin), P2.8 mit Review-Status */
export async function getComplianceEvidenceSnapshotsAction(
  tenantId: string,
  limit = 10
): Promise<LegalComplianceEvidenceSnapshotItem[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  if (!(await hasPermission(supabase, "legal.admin"))) return [];
  const { data } = await supabase
    .schema("legal")
    .from("legal_compliance_evidence_snapshots")
    .select("id, created_at, created_by, source_time_window_days, generation_trigger")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(limit);
  const snapshots = data ?? [];
  if (snapshots.length === 0) return [];

  const { getSnapshotReviewsForSnapshots, createInitialSnapshotReview } = await import("./review-workflow");
  let reviewMap = await getSnapshotReviewsForSnapshots(
    supabase,
    snapshots.map((s) => s.id),
    tenantId
  );
  const missing = snapshots.filter((s) => !reviewMap.has(s.id));
  for (const s of missing) {
    await createInitialSnapshotReview(supabase, s.id, tenantId);
  }
  if (missing.length > 0) {
    reviewMap = await getSnapshotReviewsForSnapshots(
      supabase,
      snapshots.map((s) => s.id),
      tenantId
    );
  }

  const reviewIds = [...reviewMap.values()].map((r) => r.id).filter(Boolean);
  const { getResolutionsForCases } = await import("./resolution-workflow");
  const resolutionMap =
    reviewIds.length > 0
      ? await getResolutionsForCases(supabase, tenantId, "snapshot_review", reviewIds)
      : new Map<string, { id: string; resolutionStatus: string }>();

  return snapshots.map((r) => {
    const review = reviewMap.get(r.id);
    const resolution = review ? resolutionMap.get(review.id) : null;
    const resStatus = resolution?.resolutionStatus ?? "open";
    const validStatus: LegalComplianceEvidenceSnapshotItem["resolutionStatus"] =
      resStatus === "open" || resStatus === "in_review" || resStatus === "confirmed" ||
      resStatus === "exception_granted" || resStatus === "rejected" || resStatus === "closed"
        ? resStatus
        : "open";
    return {
      id: r.id,
      createdAt: r.created_at ?? "",
      createdBy: r.created_by ?? null,
      sourceTimeWindowDays: r.source_time_window_days ?? 30,
      generationTrigger: r.generation_trigger ?? "manual",
      reviewId: review?.id ?? null,
      reviewStatus: review?.reviewStatus ?? "open",
      resolutionId: resolution?.id ?? null,
      resolutionStatus: validStatus,
    };
  });
}

/** createComplianceEvidenceSnapshotAction – P2.7 (guard: legal.admin) */
export async function createComplianceEvidenceSnapshotAction(
  tenantId: string,
  sourceTimeWindowDays: 7 | 30 | 90 = 30
): Promise<{ ok: true; snapshotId: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!(await hasPermission(supabase, "legal.admin"))) return { ok: false, error: "forbidden" };

  const {
    assembleComplianceEvidenceSnapshot,
    persistComplianceEvidenceSnapshot,
  } = await import("./snapshot-evidence-assembly");

  const { payload, metadata } = await assembleComplianceEvidenceSnapshot(
    supabase,
    tenantId,
    user.id,
    sourceTimeWindowDays,
    "manual"
  );

  const snapshotId = await persistComplianceEvidenceSnapshot(
    supabase,
    tenantId,
    payload,
    metadata,
    sourceTimeWindowDays,
    "manual"
  );

  if (!snapshotId) return { ok: false, error: "persist_failed" };

  const { createInitialSnapshotReview } = await import("./review-workflow");
  await createInitialSnapshotReview(supabase, snapshotId, tenantId);

  return { ok: true, snapshotId };
}

/** exportComplianceEvidenceSnapshotAction – P2.7 (guard: legal.admin) Returns JSON for download */
export async function exportComplianceEvidenceSnapshotAction(
  tenantId: string,
  snapshotId?: string | null
): Promise<{ ok: true; json: string; filename: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!(await hasPermission(supabase, "legal.admin"))) return { ok: false, error: "forbidden" };

  if (snapshotId) {
    const { data: row } = await supabase
      .schema("legal")
      .from("legal_compliance_evidence_snapshots")
      .select("snapshot_payload, metadata, created_at, source_time_window_days")
      .eq("id", snapshotId)
      .eq("tenant_id", tenantId)
      .single();

    if (!row) return { ok: false, error: "snapshot_not_found" };

    const exportPayload = {
      type: "legal_compliance_evidence_snapshot",
      tenantId,
      snapshotId,
      exportedAt: new Date().toISOString(),
      snapshotAt: (row.snapshot_payload as { snapshotAt?: string })?.snapshotAt ?? row.created_at,
      sourceTimeWindowDays: row.source_time_window_days,
      payload: row.snapshot_payload,
      metadata: row.metadata,
    };

    const ts = (row.created_at as string)?.slice(0, 10) ?? new Date().toISOString().slice(0, 10);
    const { buildLegalEvidenceExportFilename } = await import("./evidence-export-filename");
    const filename = buildLegalEvidenceExportFilename({
      tenantId,
      snapshotId,
      snapshotYmd: ts,
      sourceTimeWindowDays: row.source_time_window_days as number | null,
    });

    return {
      ok: true,
      json: JSON.stringify(exportPayload, null, 2),
      filename,
    };
  }

  const {
    assembleComplianceEvidenceSnapshot,
  } = await import("./snapshot-evidence-assembly");
  const { payload, metadata } = await assembleComplianceEvidenceSnapshot(
    supabase,
    tenantId,
    user.id,
    30,
    "manual"
  );

  const exportPayload = {
    type: "legal_compliance_evidence_snapshot",
    tenantId,
    snapshotId: null,
    exportedAt: new Date().toISOString(),
    snapshotAt: payload.snapshotAt,
    sourceTimeWindowDays: payload.sourceTimeWindowDays,
    payload,
    metadata,
  };

  const ts = payload.snapshotAt.slice(0, 10);
  const { buildLegalEvidenceExportFilename } = await import("./evidence-export-filename");
  const filename = buildLegalEvidenceExportFilename({
    tenantId,
    snapshotId: null,
    snapshotYmd: ts,
    sourceTimeWindowDays: payload.sourceTimeWindowDays,
  });

  return {
    ok: true,
    json: JSON.stringify(exportPayload, null, 2),
    filename,
  };
}

/** updateSnapshotReviewAction – P2.8 (guard: legal.admin) */
export async function updateSnapshotReviewAction(
  tenantId: string,
  reviewId: string,
  newStatus: "reviewed" | "confirmed" | "escalated" | "open",
  note?: string | null,
  reviewDecision?: string | null
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!(await hasPermission(supabase, "legal.admin"))) return { ok: false, error: "forbidden" };

  const { transitionSnapshotReview } = await import("./review-workflow");
  return transitionSnapshotReview(
    supabase,
    reviewId,
    tenantId,
    newStatus,
    user.id,
    note,
    reviewDecision
  );
}

/** createComplianceExceptionAction – P2.8 (guard: legal.admin) */
export async function createComplianceExceptionAction(
  tenantId: string,
  params: {
    exceptionType: "documented_special_case" | "business_exception" | "temporary_operational_state";
    reason: string;
    expiresAt?: string | null;
    linkedSnapshotId?: string | null;
    note?: string | null;
  }
): Promise<{ ok: true; exceptionId: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!(await hasPermission(supabase, "legal.admin"))) return { ok: false, error: "forbidden" };
  if (!params.reason?.trim()) return { ok: false, error: "reason_required" };

  const { createComplianceException } = await import("./exception-handling");
  const id = await createComplianceException(supabase, tenantId, {
    ...params,
    decidedBy: user.id,
  });
  if (!id) return { ok: false, error: "create_failed" };
  return { ok: true, exceptionId: id };
}

/** getComplianceExceptionsAction – P2.8 (guard: legal.admin) */
export async function getComplianceExceptionsAction(
  tenantId: string,
  limit = 20
): Promise<
  Array<{
    id: string;
    exceptionType: string;
    reason: string;
    decidedBy: string;
    decidedAt: string;
    expiresAt: string | null;
    linkedSnapshotId: string | null;
    note: string | null;
    createdAt: string;
  }>
> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  if (!(await hasPermission(supabase, "legal.admin"))) return [];
  const { getComplianceExceptions } = await import("./exception-handling");
  const rows = await getComplianceExceptions(supabase, tenantId, limit);
  return rows.map((r) => ({
    id: r.id,
    exceptionType: r.exceptionType,
    reason: r.reason,
    decidedBy: r.decidedBy,
    decidedAt: r.decidedAt,
    expiresAt: r.expiresAt,
    linkedSnapshotId: r.linkedSnapshotId,
    note: r.note,
    createdAt: r.createdAt,
  }));
}

/** createAcknowledgementCampaignAction – P2.8 (guard: legal.admin) */
export async function createAcknowledgementCampaignAction(
  tenantId: string,
  params: {
    linkedSnapshotId?: string | null;
    triggerReason?: string | null;
    note?: string | null;
  }
): Promise<{ ok: true; campaignId: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!(await hasPermission(supabase, "legal.admin"))) return { ok: false, error: "forbidden" };

  const { createAcknowledgementCampaign } = await import("./acknowledgement-campaigns");
  const id = await createAcknowledgementCampaign(supabase, tenantId, {
    ...params,
    createdBy: user.id,
  });
  if (!id) return { ok: false, error: "create_failed" };
  return { ok: true, campaignId: id };
}

/** getAcknowledgementCampaignsAction – P2.8 (guard: legal.admin) */
export async function getAcknowledgementCampaignsAction(
  tenantId: string,
  options?: { status?: "pending" | "acknowledged" | "in_progress" | "resolved"; limit?: number }
): Promise<
  Array<{
    id: string;
    linkedSnapshotId: string | null;
    status: string;
    createdAt: string;
    resolvedAt: string | null;
    note: string | null;
    triggerReason: string | null;
  }>
> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  if (!(await hasPermission(supabase, "legal.admin"))) return [];
  const { getAcknowledgementCampaigns } = await import("./acknowledgement-campaigns");
  const rows = await getAcknowledgementCampaigns(supabase, tenantId, options);
  return rows.map((r) => ({
    id: r.id,
    linkedSnapshotId: r.linkedSnapshotId,
    status: r.status,
    createdAt: r.createdAt,
    resolvedAt: r.resolvedAt,
    note: r.note,
    triggerReason: r.triggerReason,
  }));
}

/** updateAcknowledgementCampaignStatusAction – P2.8 (guard: legal.admin) */
export async function updateAcknowledgementCampaignStatusAction(
  tenantId: string,
  campaignId: string,
  newStatus: "acknowledged" | "in_progress" | "resolved",
  note?: string | null
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!(await hasPermission(supabase, "legal.admin"))) return { ok: false, error: "forbidden" };

  const { updateCampaignStatus } = await import("./acknowledgement-campaigns");
  const ok = await updateCampaignStatus(supabase, campaignId, tenantId, newStatus, note);
  return ok ? { ok: true } : { ok: false, error: "update_failed" };
}

/** getResolutionsAction – P2.9 (guard: legal.admin) */
export async function getResolutionsAction(
  tenantId: string,
  options?: { status?: string; limit?: number }
): Promise<
  Array<{
    id: string;
    caseType: string;
    caseId: string;
    resolutionStatus: string;
    closedAt: string | null;
    closedBy: string | null;
    closureReason: string | null;
    createdAt: string;
    updatedAt: string;
  }>
> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  if (!(await hasPermission(supabase, "legal.admin"))) return [];
  const { getResolutionsForTenant } = await import("./resolution-workflow");
  type ResOpts = Parameters<typeof getResolutionsForTenant>[2];
  const rows = await getResolutionsForTenant(supabase, tenantId, options as ResOpts);
  return rows.map((r) => ({
    id: r.id,
    caseType: r.caseType,
    caseId: r.caseId,
    resolutionStatus: r.resolutionStatus,
    closedAt: r.closedAt,
    closedBy: r.closedBy,
    closureReason: r.closureReason,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));
}

/** transitionResolutionAction – P2.9 (guard: legal.admin) Generic Resolution-Übergang */
export async function transitionResolutionAction(
  tenantId: string,
  caseType: "snapshot_review" | "exception" | "campaign",
  caseId: string,
  targetStatus: "in_review" | "confirmed" | "exception_granted" | "rejected" | "closed" | "open",
  eventType: string,
  reason?: string | null
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!(await hasPermission(supabase, "legal.admin"))) return { ok: false, error: "forbidden" };

  const { getOrCreateResolution, transitionResolution } = await import("./resolution-workflow");
  const { isApprovalActionAllowed } = await import("./approval-policies");
  const { canClose, canReopen } = await import("./closure-rules");

  const resolution = await getOrCreateResolution(supabase, tenantId, caseType, caseId);
  if (!resolution) return { ok: false, error: "resolution_not_found" };

  const actionMap: Record<string, "confirm" | "approve_closure" | "grant_exception" | "reject_exception" | "reopen_case"> = {
    in_review: "confirm",
    confirmed: "confirm",
    exception_granted: "grant_exception",
    rejected: "reject_exception",
    closed: "approve_closure",
    open: "reopen_case",
  };
  const action = actionMap[targetStatus];
  if (!action || !isApprovalActionAllowed(action, caseType, resolution.resolutionStatus)) {
    return { ok: false, error: "action_not_allowed" };
  }
  if (targetStatus === "closed" && !canClose(resolution.resolutionStatus as never, true)) {
    return { ok: false, error: "closure_not_allowed" };
  }
  if (targetStatus === "open" && !canReopen(resolution.resolutionStatus as never)) {
    return { ok: false, error: "reopen_not_allowed" };
  }
  if (targetStatus === "closed" && !reason?.trim()) {
    return { ok: false, error: "closure_reason_required" };
  }

  return transitionResolution(
    supabase,
    resolution.id,
    tenantId,
    targetStatus,
    user.id,
    eventType,
    reason
  );
}

/** closeResolutionAction – P2.9 (guard: legal.admin) */
export async function closeResolutionAction(
  tenantId: string,
  caseType: "snapshot_review" | "exception" | "campaign",
  caseId: string,
  closureReason: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!closureReason?.trim()) return { ok: false, error: "closure_reason_required" };
  return transitionResolutionAction(
    tenantId,
    caseType,
    caseId,
    "closed",
    "close",
    closureReason
  );
}

/** reopenResolutionAction – P2.9 (guard: legal.admin) */
export async function reopenResolutionAction(
  tenantId: string,
  caseType: "snapshot_review" | "exception" | "campaign",
  caseId: string,
  reason?: string | null
): Promise<{ ok: true } | { ok: false; error: string }> {
  return transitionResolutionAction(
    tenantId,
    caseType,
    caseId,
    "open",
    "reopen",
    reason
  );
}

/** runSlaGovernanceCheckAction – P2.10 (guard: legal.admin) */
export async function runSlaGovernanceCheckAction(
  tenantId: string
): Promise<
  | { ok: true; resolutionsChecked: number; slaUpdated: number; escalationsTriggered: number }
  | { ok: false; error: string }
> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!(await hasPermission(supabase, "legal.admin"))) return { ok: false, error: "forbidden" };

  const { runSlaGovernanceCheckForTenant } = await import("./sla-governance-job");
  const result = await runSlaGovernanceCheckForTenant(supabase, tenantId);
  return {
    ok: true,
    resolutionsChecked: result.resolutionsChecked,
    slaUpdated: result.slaUpdated,
    escalationsTriggered: result.escalationsTriggered,
  };
}

/** getSlaForResolutionsAction – P2.10 (guard: legal.admin) */
export async function getSlaForResolutionsAction(
  tenantId: string,
  resolutionIds: string[]
): Promise<
  Array<{
    resolutionId: string;
    targetReviewAt: string | null;
    targetResolutionAt: string | null;
    overdueSince: string | null;
    slaStatus: string;
    governanceEscalatedAt: string | null;
    eligibleForAutoClosure: boolean;
    autoClosureDisabledAt: string | null;
  }>
> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  if (!(await hasPermission(supabase, "legal.admin"))) return [];
  const { getSlaForResolutions } = await import("./sla-model");
  const map = await getSlaForResolutions(supabase, tenantId, resolutionIds);
  return resolutionIds
    .filter((id) => map.has(id))
    .map((id) => {
      const s = map.get(id)!;
      return {
        resolutionId: s.resolutionId,
        targetReviewAt: s.targetReviewAt,
        targetResolutionAt: s.targetResolutionAt,
        overdueSince: s.overdueSince,
        slaStatus: s.slaStatus,
        governanceEscalatedAt: s.governanceEscalatedAt,
        eligibleForAutoClosure: s.eligibleForAutoClosure,
        autoClosureDisabledAt: s.autoClosureDisabledAt,
      };
    });
}

/** disableAutoClosureAction – P2.10 (guard: legal.admin) */
export async function disableAutoClosureAction(
  tenantId: string,
  resolutionId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!(await hasPermission(supabase, "legal.admin"))) return { ok: false, error: "forbidden" };

  const { data: sla } = await supabase
    .schema("legal")
    .from("legal_compliance_sla")
    .select("id")
    .eq("resolution_id", resolutionId)
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (!sla) return { ok: false, error: "sla_not_found" };

  const now = new Date().toISOString();
  const { error } = await supabase
    .schema("legal")
    .from("legal_compliance_sla")
    .update({
      auto_closure_disabled_at: now,
      updated_at: now,
    })
    .eq("id", sla.id)
    .eq("tenant_id", tenantId);

  if (error) return { ok: false, error: "update_failed" };

  const { recordSlaEvent } = await import("./sla-model");
  await recordSlaEvent(supabase, sla.id, tenantId, "auto_closure_check", null, null, "disabled_by_admin");
  return { ok: true };
}

/** getGovernanceReportingAndCapacityAction – P2.11 (guard: legal.admin) */
export async function getGovernanceReportingAndCapacityAction(tenantId: string): Promise<{
  reporting: import("./governance-work-queue").GovernanceReportingMetrics;
  capacity: import("./governance-work-queue").CapacityVisibilityMetrics;
  ownership: import("./governance-work-queue").OwnershipWorkloadMetrics;
} | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;

  const { fetchGovernanceReportingAndCapacity, fetchOwnershipWorkloadMetrics } = await import("./governance-work-queue");
  const [base, ownership] = await Promise.all([
    fetchGovernanceReportingAndCapacity(supabase, tenantId),
    fetchOwnershipWorkloadMetrics(supabase, tenantId, user.id),
  ]);
  return { ...base, ownership };
}

/** getLegalWorkQueueAction – P2.11 (guard: legal.admin) */
export async function getLegalWorkQueueAction(
  tenantId: string,
  filter: import("./governance-work-queue").LegalWorkQueueFilter,
  sort: import("./governance-work-queue").LegalWorkQueueSort,
  limit = 200
): Promise<import("./governance-work-queue").LegalWorkQueueItem[] | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;

  const { resolveLegalWorkQueue } = await import("./governance-work-queue");
  return resolveLegalWorkQueue(supabase, tenantId, user.id, filter, sort, limit);
}

/** getLegalWorkQueuePagedAction – P2.12 (guard: legal.admin) */
export async function getLegalWorkQueuePagedAction(
  tenantId: string,
  filter: import("./governance-work-queue").LegalWorkQueueFilter,
  sort: import("./governance-work-queue").LegalWorkQueueSort,
  page: number,
  pageSize: number
): Promise<import("./governance-work-queue").LegalWorkQueuePagedResult | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const { resolveLegalWorkQueuePaged } = await import("./governance-work-queue");
  return resolveLegalWorkQueuePaged(supabase, tenantId, user.id, filter, sort, page, pageSize);
}

/** listLegalQueueAssignableUsersAction – P2.13 (guard: legal.admin) */
export async function listLegalQueueAssignableUsersAction(
  tenantId: string
): Promise<import("./governance-work-queue").AssignableUser[] | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const { listLegalQueueAssignableUsers } = await import("./governance-work-queue");
  return listLegalQueueAssignableUsers(supabase, tenantId);
}

/** setLegalQueueAssignmentAction – P2.13 (guard: legal.admin) */
export async function setLegalQueueAssignmentAction(input: {
  tenantId: string;
  resolutionId: string;
  action: "assign" | "reassign" | "unassign" | "self_assign";
  assigneeUserId: string | null;
  assignmentNote?: string | null;
  teamKey?: string | null;
  sourceHint?: "suggestion" | "routing" | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!(await hasPermission(supabase, "legal.admin"))) return { ok: false, error: "forbidden" };
  const { updateQueueAssignment } = await import("./governance-work-queue");
  return updateQueueAssignment(supabase, {
    tenantId: input.tenantId,
    resolutionId: input.resolutionId,
    actorUserId: user.id,
    action: input.action,
    assigneeUserId: input.action === "self_assign" ? user.id : input.assigneeUserId,
    assignmentNote: input.assignmentNote ?? null,
    teamKey: input.teamKey ?? null,
    sourceHint: input.sourceHint ?? null,
  });
}

/** getWorkloadBalancingAndSuggestionsAction – P2.14 (guard: legal.admin) */
export async function getWorkloadBalancingAndSuggestionsAction(
  tenantId: string
): Promise<{
  workloadBalancing: import("./workload-balancing-suggestions").WorkloadBalancingMetrics;
  routingVisibility: import("./workload-balancing-suggestions").RoutingVisibilityMetrics;
  suggestionsByResolution: Record<string, import("./workload-balancing-suggestions").AssignmentSuggestion[]>;
  routingHintsByResolution: Record<string, import("./workload-balancing-suggestions").EscalationRoutingHint>;
} | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const { fetchWorkloadBalancingAndSuggestions } = await import("./governance-work-queue");
  return fetchWorkloadBalancingAndSuggestions(supabase, tenantId, user.id);
}

/** listLegalQueueSavedViewsAction – P2.12 (guard: legal.admin) */
export async function listLegalQueueSavedViewsAction(
  tenantId: string
): Promise<import("./governance-work-queue").LegalQueueSavedView[] | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const { listLegalQueueSavedViews } = await import("./governance-work-queue");
  return listLegalQueueSavedViews(supabase, tenantId, user.id);
}

/** createLegalQueueSavedViewAction – P2.12 (guard: legal.admin) */
export async function createLegalQueueSavedViewAction(
  tenantId: string,
  config: import("./governance-work-queue").LegalQueueSavedViewConfig
): Promise<import("./governance-work-queue").LegalQueueSavedView | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const { createLegalQueueSavedView } = await import("./governance-work-queue");
  return createLegalQueueSavedView(supabase, tenantId, user.id, config);
}

/** updateLegalQueueSavedViewAction – P2.12 (guard: legal.admin) */
export async function updateLegalQueueSavedViewAction(
  tenantId: string,
  viewId: string,
  config: import("./governance-work-queue").LegalQueueSavedViewConfig
): Promise<import("./governance-work-queue").LegalQueueSavedView | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const { updateLegalQueueSavedView } = await import("./governance-work-queue");
  return updateLegalQueueSavedView(supabase, tenantId, user.id, viewId, config);
}

/** deleteLegalQueueSavedViewAction – P2.12 (guard: legal.admin) */
export async function deleteLegalQueueSavedViewAction(
  tenantId: string,
  viewId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!(await hasPermission(supabase, "legal.admin"))) return { ok: false, error: "forbidden" };
  const { deleteLegalQueueSavedView } = await import("./governance-work-queue");
  const ok = await deleteLegalQueueSavedView(supabase, tenantId, user.id, viewId);
  return ok ? { ok: true } : { ok: false, error: "delete_failed" };
}


/** getAssignmentAutomationPolicyAction – P2.15 (guard: legal.admin) */
export async function getAssignmentAutomationPolicyAction(tenantId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const { getEffectiveAssignmentAutomationPolicy } = await import("./assignment-automation-resolution");
  return getEffectiveAssignmentAutomationPolicy(supabase, tenantId);
}

/** updateAssignmentAutomationPolicyAction – P2.15 (guard: legal.admin) */
export async function updateAssignmentAutomationPolicyAction(
  tenantId: string,
  input: { automationLevel?: string; allowQuickAssign?: boolean; allowPresetRouting?: boolean; autoAssignDisabled?: boolean }
) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const { getEffectiveAssignmentAutomationPolicy } = await import("./assignment-automation-resolution");
  const current = await getEffectiveAssignmentAutomationPolicy(supabase, tenantId);
  const merged = {
    automation_level: input.automationLevel ?? current.automationLevel,
    allow_quick_assign: input.allowQuickAssign ?? current.allowQuickAssign,
    allow_preset_routing: input.allowPresetRouting ?? current.allowPresetRouting,
    auto_assign_disabled: input.autoAssignDisabled ?? current.autoAssignDisabled,
  };
  const { error } = await supabase.schema("legal").from("assignment_automation_policy").upsert({
    tenant_id: tenantId,
    ...merged,
    updated_at: new Date().toISOString(),
    updated_by: user.id,
  }, { onConflict: "tenant_id" });
  if (error) return null;
  return getEffectiveAssignmentAutomationPolicy(supabase, tenantId);
}

/** listRoutingPresetsAction – P2.15 (guard: legal.admin) */
export async function listRoutingPresetsAction(tenantId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const { listRoutingPresets } = await import("./assignment-automation-resolution");
  return listRoutingPresets(supabase, tenantId, user.id);
}

/** createRoutingPresetAction – P2.15 (guard: legal.admin) */
export async function createRoutingPresetAction(tenantId: string, input: { name: string; visibility: "personal" | "tenant"; config: import("./assignment-automation-types").RoutingPresetConfig }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const { createRoutingPreset } = await import("./governance-work-queue");
  return createRoutingPreset(supabase, tenantId, user.id, input);
}

/** updateRoutingPresetAction – P2.15 (guard: legal.admin) */
export async function updateRoutingPresetAction(tenantId: string, presetId: string, input: { name: string; visibility: "personal" | "tenant"; config: import("./assignment-automation-types").RoutingPresetConfig }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const { updateRoutingPreset } = await import("./governance-work-queue");
  return updateRoutingPreset(supabase, tenantId, user.id, presetId, input);
}

/** deleteRoutingPresetAction – P2.15 (guard: legal.admin) */
export async function deleteRoutingPresetAction(tenantId: string, presetId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!(await hasPermission(supabase, "legal.admin"))) return { ok: false, error: "forbidden" };
  const { deleteRoutingPreset } = await import("./governance-work-queue");
  const ok = await deleteRoutingPreset(supabase, tenantId, user.id, presetId);
  return ok ? { ok: true } : { ok: false, error: "delete_failed" };
}

/** listTriagePlaybooksAction – P2.15 (guard: legal.admin) */
export async function listTriagePlaybooksAction(tenantId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const { listTriagePlaybooks } = await import("./assignment-automation-resolution");
  return listTriagePlaybooks(supabase, tenantId, user.id);
}

/** createTriagePlaybookAction – P2.15 (guard: legal.admin) */
export async function createTriagePlaybookAction(tenantId: string, input: { name: string; visibility: "personal" | "tenant"; config: import("./assignment-automation-types").TriagePlaybookConfig }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const { createTriagePlaybook } = await import("./governance-work-queue");
  return createTriagePlaybook(supabase, tenantId, user.id, input);
}

/** updateTriagePlaybookAction – P2.15 (guard: legal.admin) */
export async function updateTriagePlaybookAction(tenantId: string, playbookId: string, input: { name: string; visibility: "personal" | "tenant"; config: import("./assignment-automation-types").TriagePlaybookConfig }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const { updateTriagePlaybook } = await import("./governance-work-queue");
  return updateTriagePlaybook(supabase, tenantId, user.id, playbookId, input);
}

/** deleteTriagePlaybookAction – P2.15 (guard: legal.admin) */
export async function deleteTriagePlaybookAction(tenantId: string, playbookId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!(await hasPermission(supabase, "legal.admin"))) return { ok: false, error: "forbidden" };
  const { deleteTriagePlaybook } = await import("./governance-work-queue");
  const ok = await deleteTriagePlaybook(supabase, tenantId, user.id, playbookId);
  return ok ? { ok: true } : { ok: false, error: "delete_failed" };
}

/** applyRoutingPresetAction – P2.15 (guard: legal.admin) */
export async function applyRoutingPresetAction(tenantId: string, presetId: string, resolutionId: string, assigneeUserId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };
  if (!(await hasPermission(supabase, "legal.admin"))) return { ok: false, error: "forbidden" };
  const { updateQueueAssignment, recordAutomationEvent } = await import("./governance-work-queue");
  const result = await updateQueueAssignment(supabase, {
    tenantId,
    resolutionId,
    actorUserId: user.id,
    action: "assign",
    assigneeUserId,
    sourceHint: "routing",
  });
  if (result.ok) {
    await recordAutomationEvent(supabase, {
      tenantId,
      eventType: "preset_apply",
      presetId,
      resolutionId,
      assigneeUserId,
      performedBy: user.id,
    });
  }
  return result;
}

/** getAutomationVisibilityMetricsAction – P2.15 (guard: legal.admin) */
export async function getAutomationVisibilityMetricsAction(tenantId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  if (!(await hasPermission(supabase, "legal.admin"))) return null;
  const { fetchAutomationVisibilityMetrics } = await import("./governance-work-queue");
  return fetchAutomationVisibilityMetrics(supabase, tenantId);
}

/** getEffectiveTenantLegalDocumentAction – P2.0 */
export async function getEffectiveTenantLegalDocumentAction(
  tenantId: string | null,
  documentKind: string,
  locale: string,
  companyCountryCode?: string | null
) {
  const supabase = await createClient();
  return getEffectiveTenantLegalDocument(supabase, tenantId, documentKind, locale, companyCountryCode);
}

/** Copy from jurisdiction template pack into draft */
export async function copyFromJurisdictionTemplatePack(
  jurisdictionCode: string,
  documentKind: string,
  locale: string,
  templatePackId: string
): Promise<{ ok: true; versionId?: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const { data: template } = await supabase
    .schema("legal")
    .from("legal_template_packs")
    .select("id, jurisdiction_code, document_kind, locale, template_content_markdown, is_placeholder")
    .eq("id", templatePackId)
    .single();

  if (!template || template.jurisdiction_code !== jurisdictionCode || template.document_kind !== documentKind || template.locale !== locale) {
    return { ok: false, error: "invalid_template_or_locale" };
  }

  const { data: jurisdiction } = await supabase
    .schema("legal")
    .from("legal_jurisdictions")
    .select("available_locales")
    .eq("code", jurisdictionCode)
    .single();

  const allowedLocales = (jurisdiction?.available_locales as string[]) ?? [];
  if (!allowedLocales.includes(locale)) {
    return { ok: false, error: "locale_not_allowed" };
  }

  const { data: doc } = await supabase
    .schema("legal")
    .from("legal_documents")
    .select("id")
    .eq("jurisdiction_code", jurisdictionCode)
    .eq("document_kind", documentKind)
    .eq("is_active", true)
    .single();

  if (!doc) return { ok: false, error: "document_not_found" };

  const { data: existingVersion } = await supabase
    .schema("legal")
    .from("legal_document_versions")
    .select("id")
    .eq("legal_document_id", doc.id)
    .in("status", ["draft", "review"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let versionId: string;
  if (existingVersion?.id) {
    versionId = existingVersion.id;
  } else {
    const { data: newVersion, error: verErr } = await supabase
      .schema("legal")
      .from("legal_document_versions")
      .insert({
        legal_document_id: doc.id,
        jurisdiction_code: jurisdictionCode,
        version_label: `Draft ${new Date().toISOString().slice(0, 10)}`,
        status: "draft",
        is_current: false,
        change_summary: "Created from template",
        contains_placeholder_content: template.is_placeholder ?? false,
      })
      .select("id")
      .single();
    if (verErr || !newVersion) return { ok: false, error: verErr?.message ?? "create_version_failed" };
    versionId = newVersion.id;
  }

  const { data: existingLocale } = await supabase
    .schema("legal")
    .from("legal_document_locales")
    .select("id")
    .eq("legal_document_version_id", versionId)
    .eq("locale", locale)
    .maybeSingle();

  if (existingLocale) {
    await supabase
      .schema("legal")
      .from("legal_document_locales")
      .update({
        content_markdown: template.template_content_markdown,
        contains_placeholder_content: template.is_placeholder ?? false,
        status: "draft",
      })
      .eq("id", existingLocale.id);
  } else {
    await supabase
      .schema("legal")
      .from("legal_document_locales")
      .insert({
        legal_document_version_id: versionId,
        locale,
        title: documentKind.replace(/_/g, " "),
        content_markdown: template.template_content_markdown,
        status: "draft",
        contains_placeholder_content: template.is_placeholder ?? false,
      });
  }

  return { ok: true, versionId };
}

/** Save legal template pack */
export async function saveLegalTemplatePack(
  jurisdictionCode: string,
  documentKind: string,
  locale: string,
  templateName: string,
  templateContentMarkdown: string,
  isDefault: boolean,
  isPlaceholder: boolean,
  sourceType?: string | null,
  templateId?: string | null
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  if (isDefault) {
    await supabase
      .schema("legal")
      .from("legal_template_packs")
      .update({ is_default: false })
      .eq("jurisdiction_code", jurisdictionCode)
      .eq("document_kind", documentKind)
      .eq("locale", locale);
  }

  const row = {
    jurisdiction_code: jurisdictionCode,
    document_kind: documentKind,
    locale,
    template_name: templateName,
    template_content_markdown: templateContentMarkdown,
    is_default: isDefault,
    is_placeholder: isPlaceholder,
    source_type: sourceType ?? null,
    updated_at: new Date().toISOString(),
  };

  if (templateId) {
    const { error } = await supabase
      .schema("legal")
      .from("legal_template_packs")
      .update(row)
      .eq("id", templateId);
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: templateId };
  } else {
    const { data, error } = await supabase
      .schema("legal")
      .from("legal_template_packs")
      .insert({ ...row, created_at: new Date().toISOString() })
      .select("id")
      .single();
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: data.id };
  }
}

/** Save glossary entry */
export async function saveGlossaryEntry(
  jurisdictionCode: string,
  locale: string,
  glossaryKey: string,
  label: string,
  description?: string | null,
  groupKey?: string | null,
  isRequired?: boolean,
  status?: "draft" | "review" | "published",
  sourceNote?: string | null,
  entryId?: string | null
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_authenticated" };

  const row = {
    jurisdiction_code: jurisdictionCode,
    locale,
    glossary_key: glossaryKey,
    label,
    description: description ?? null,
    group_key: groupKey ?? null,
    is_required: isRequired ?? false,
    status: status ?? "draft",
    source_note: sourceNote ?? null,
  };

  if (entryId) {
    const { error } = await supabase
      .schema("legal")
      .from("legal_glossary_entries")
      .update(row)
      .eq("id", entryId);
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: entryId };
  } else {
    const { data, error } = await supabase
      .schema("legal")
      .from("legal_glossary_entries")
      .upsert(row, { onConflict: "jurisdiction_code,locale,glossary_key" })
      .select("id")
      .single();
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: data.id };
  }
}

/** Record legal acceptance (idempotent) */
export async function acceptLegalDocument(
  documentVersionId: string,
  locale: string,
  surface: string
) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("not_authenticated");

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .single();

  return recordLegalAcceptance(
    supabase,
    user.id,
    profile?.tenant_id ?? null,
    documentVersionId,
    locale,
    surface
  );
}
