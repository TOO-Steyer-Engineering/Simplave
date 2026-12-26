/**
 * A5c — shared stable fixtures for FinanceSteeringSingleViewFiltersSection UI tests.
 * Does not alter regional/currency runtime; only provides typed props and signatures.
 */

import type { FinanceSteeringSingleViewFiltersLabels } from "../FinanceSteeringSingleViewFiltersSection";
import type { FinanceSteeringSingleViewQuery } from "@/lib/finance/finance-steering-single-view-query";
import { normalizeFinanceSteeringSingleViewQuery } from "@/lib/finance/finance-steering-single-view-query";
import type { FinanceSteeringSavedViewRowDTO } from "@/lib/finance/finance-steering-saved-views";
import { financeSteeringSingleViewQuerySignature } from "@/lib/finance/finance-steering-saved-views";

/** Dialog/Sheet lesen `matchMedia` — jsdom liefert das nicht. */
export function installJsdomMatchMediaStub(): void {
  if (typeof window === "undefined") return;
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

installJsdomMatchMediaStub();

/** Must match `APPLY_CTX_KEY` in `FinanceSteeringSingleViewFiltersSection.tsx`. */
export const FINANCE_STEERING_APPLY_SESSION_KEY = "financeSteeringSingleView:applyContext";

/** Valid v4 UUID for mocked rows and action calls. */
export const TEST_STEERING_SAVED_VIEW_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

export function buildTestSteeringQuery(
  display: "tenant_default" | "document" = "tenant_default"
): FinanceSteeringSingleViewQuery {
  return normalizeFinanceSteeringSingleViewQuery({
    dateFrom: "2026-01-01",
    dateTo: "2026-01-31",
    preset: "custom",
    granularity: "month",
    primaryMetric: "cash_in",
    secondaryMetric: "none",
    compareMode: "none",
    compareReference: "global",
    displayCurrencyMode: display,
  });
}

export function testQuerySignatureFor(q: FinanceSteeringSingleViewQuery): string {
  return financeSteeringSingleViewQuerySignature(q);
}

export function testSavedViewRow(
  overrides: Pick<FinanceSteeringSavedViewRowDTO, "id" | "name" | "querySignature"> &
    Partial<Omit<FinanceSteeringSavedViewRowDTO, "id" | "name" | "querySignature">>
): FinanceSteeringSavedViewRowDTO {
  return {
    updatedAt: "2026-01-15T12:00:00.000Z",
    usageApplyCount: 0,
    usageLastAppliedAt: null,
    ...overrides,
  };
}

/**
 * Deterministic labels for assertions (no live i18n tree).
 * The component still passes some keys to `t()`; tests mock `useT` for those.
 */
export function buildTestFinanceSteeringFilterLabels(): FinanceSteeringSingleViewFiltersLabels {
  const savedViews: FinanceSteeringSingleViewFiltersLabels["savedViews"] = {
    title: "SV_ZONE_TITLE",
    hint: "SV_ZONE_HINT",
    overviewHintShort: "SV_ZONE_HINT_SHORT",
    trustDetailsSummary: "SV_TRUST_DETAILS",
    starterTitle: "SV_STARTER_TITLE",
    starterSectionHint: "SV_STARTER_HINT",
    personalTitle: "SV_PERSONAL_TITLE",
    personalSectionHint: "SV_PERSONAL_HINT",
    saveButton: "SV_SAVE_BUTTON",
    savePlaceholder: "SV_SAVE_PLACEHOLDER",
    saveSubmit: "SV_SAVE_SUBMIT",
    saveSubmitting: "SV_SAVE_SUBMITTING",
    saveCancel: "SV_SAVE_CANCEL",
    emptyPersonal: "SV_EMPTY_PERSONAL",
    deleteConfirm: "SV_DELETE_CONFIRM",
    updateLabel: "SV_UPDATE_LABEL",
    updateButton: "SV_UPDATE_BUTTON",
    renameButton: "SV_RENAME_BUTTON",
    appliedPreset: "SV_APPLIED_PRESET",
    appliedSaved: "SV_APPLIED_SAVED",
    unsavedEdits: "SV_UNSAVED_EDITS",
    blockedComparisonNote: "SV_BLOCKED_NOTE",
    documentModeNote: "SV_DOCUMENT_MODE_NOTE",
    loadError: "SV_LOAD_ERROR",
    saveError: "SV_SAVE_ERROR",
    saveSuccess: "SV_SAVE_SUCCESS",
    deleteError: "SV_DELETE_ERROR",
    deleteSuccess: "SV_DELETE_SUCCESS",
    updateError: "SV_UPDATE_ERROR",
    updateSuccess: "SV_UPDATE_SUCCESS",
    renameError: "SV_RENAME_ERROR",
    renameSuccess: "SV_RENAME_SUCCESS",
    renameDialogTitle: "SV_RENAME_DIALOG_TITLE",
    renameDialogDescription: "SV_RENAME_DIALOG_DESC",
    renameDialogLabel: "SV_RENAME_DIALOG_LABEL",
    renameDialogConfirm: "SV_RENAME_CONFIRM",
    renameDialogCancel: "SV_RENAME_CANCEL",
    deleteDialogTitle: "SV_DELETE_DIALOG_TITLE",
    deleteDialogConfirm: "SV_DELETE_CONFIRM_BTN",
    deleteDialogCancel: "SV_DELETE_CANCEL",
    overwriteDialogTitle: "SV_OVERWRITE_DIALOG_TITLE",
    overwriteDialogConfirm: "SV_OVERWRITE_CONFIRM",
    overwriteDialogCancel: "SV_OVERWRITE_CANCEL",
    feedbackDismiss: "SV_FEEDBACK_DISMISS",
    trustUrlSource: "SV_TRUST_URL",
    trustSavedExact: "SV_TRUST_SAVED_EXACT",
    trustSavedDrift: "SV_TRUST_SAVED_DRIFT",
    invalidStoredPayload: "SV_INVALID_PAYLOAD",
    statusPreset: "SV_STATUS_PRESET",
    statusPersonalView: "SV_STATUS_PERSONAL",
    statusUrlState: "SV_STATUS_URL",
    statusModified: "SV_STATUS_MODIFIED",
    statusBlocked: "SV_STATUS_BLOCKED",
    statusPartial: "SV_STATUS_PARTIAL",
    statusMatchesStored: "SV_STATUS_MATCHES",
    renameActionLabel: "SV_RENAME_ACTION",
    deleteActionLabel: "SV_DELETE_ACTION",
    applyingLabel: "SV_APPLYING",
    orgSectionTitle: "SV_ORG_SECTION",
    orgTenantSubtitle: "SV_ORG_TENANT_SUB",
    orgTeamSubtitle: "SV_ORG_TEAM_SUB",
    orgBadgeTenant: "SV_ORG_BADGE_TENANT",
    orgBadgeTeam: "SV_ORG_BADGE_TEAM",
    orgBadgeRecommended: "SV_ORG_REC",
    orgBadgeArchived: "SV_ORG_ARCHIVED",
    statusOrgPreset: "SV_ORG_STATUS",
    trustOrgShared: "SV_ORG_TRUST_SHARED",
    trustOrgExact: "SV_ORG_TRUST_EXACT",
    trustOrgDrift: "SV_ORG_TRUST_DRIFT",
    invalidOrgPayload: "SV_ORG_INVALID",
    orgRoleNote: "SV_ORG_ROLE_NOTE",
    saveAsOrgOpen: "SV_ORG_SAVE_OPEN",
    saveAsOrgTenant: "SV_ORG_SAVE_TENANT",
    saveAsOrgTeam: "SV_ORG_SAVE_TEAM",
    orgNamePlaceholder: "SV_ORG_NAME_PH",
    orgSaveSubmit: "SV_ORG_SAVE_BTN",
    orgSaveSuccess: "SV_ORG_SAVE_OK",
    orgSaveCancel: "SV_ORG_SAVE_CANCEL",
    installTemplates: "SV_ORG_INSTALL",
    installTemplatesSubmitting: "SV_ORG_INSTALLING",
    archiveOrg: "SV_ORG_ARCHIVE",
    unarchiveOrg: "SV_ORG_UNARCHIVE",
    recommendOn: "SV_ORG_REC_ON",
    recommendOff: "SV_ORG_REC_OFF",
    emptyOrgActive: "SV_ORG_EMPTY",
    orgSaveErrorPrefix: "SV_ORG_SAVE_ERR",
    orgActionErrorPrefix: "SV_ORG_ACT_ERR",
    orgArchiveSuccess: "SV_ORG_ARCH_OK",
    orgUnarchiveSuccess: "SV_ORG_UNARCH_OK",
  };

  return {
    title: "FILTERS_TITLE",
    coherenceHint: "FILTERS_COHERENCE",
    from: "FILTERS_FROM",
    to: "FILTERS_TO",
    grain: "FILTERS_GRAIN",
    grainMonth: "FILTERS_GRAIN_MONTH",
    grainWeek: "FILTERS_GRAIN_WEEK",
    customer: "FILTERS_CUSTOMER",
    allCustomers: "FILTERS_ALL_CUSTOMERS",
    project: "FILTERS_PROJECT",
    projectNone: "FILTERS_PROJECT_NONE",
    company: "FILTERS_COMPANY",
    companyReserved: "FILTERS_COMPANY_RES",
    status: "FILTERS_STATUS",
    statusAll: "FILTERS_STATUS_ALL",
    recOpen: "FILTERS_REC_OPEN",
    recPartial: "FILTERS_REC_PARTIAL",
    recOverdue: "FILTERS_REC_OVERDUE",
    primaryMetric: "FILTERS_PRIMARY_METRIC",
    primaryCashIn: "FILTERS_PRIMARY_CASH_IN",
    primaryOutflow: "FILTERS_PRIMARY_OUTFLOW",
    secondaryMetric: "FILTERS_SECONDARY_METRIC",
    secondaryNone: "FILTERS_SECONDARY_NONE",
    secondaryOpenRec: "FILTERS_SECONDARY_OPEN_REC",
    secondaryCashIn: "FILTERS_SECONDARY_CASH_IN",
    secondaryOutflow: "FILTERS_SECONDARY_OUTFLOW",
    compareMode: "FILTERS_COMPARE_MODE",
    compareNone: "FILTERS_COMPARE_NONE",
    compareMetric: "FILTERS_COMPARE_METRIC",
    compareReferencePair: "FILTERS_REF_PAIR",
    compareReferencePairUnsupportedNote: "FILTERS_REF_PAIR_NOTE",
    clearReferenceCompare: "FILTERS_CLEAR_REF",
    comparePeriod: "FILTERS_COMPARE_PERIOD",
    referenceScope: "FILTERS_REF_SCOPE",
    refGlobal: "FILTERS_REF_GLOBAL",
    refCustomer: "FILTERS_REF_CUSTOMER",
    refProject: "FILTERS_REF_PROJECT",
    displayCurrencyMode: "FILTERS_DISPLAY_CURRENCY_MODE",
    displayTenantDefault: "FILTERS_DISPLAY_TENANT",
    displayDocument: "FILTERS_DISPLAY_DOCUMENT",
    presets: "FILTERS_PRESETS",
    preset30: "FILTERS_P30",
    preset90: "FILTERS_P90",
    preset12m: "FILTERS_P12M",
    presetYtd: "FILTERS_PYTD",
    apply: "FILTERS_APPLY",
    reset: "FILTERS_RESET",
    advancedFiltersTitle: "FILTERS_ADVANCED",
    savedViewsCollapsibleTitle: "FILTERS_SAVED_VIEWS",
    a7: {
      entryOrgRecommended: "A7_ENTRY_ORG_REC",
      entryDashboardContext: "A7_ENTRY_DASH",
      recommendedCompareBlocked: "A7_REC_BLOCKED",
      lastUsedTitle: "A7_LAST_TITLE",
      lastUsedResume: "A7_LAST_RESUME",
      lastUsedClear: "A7_LAST_CLEAR",
      orgRecommendedHeading: "A7_ORG_REC_HEAD",
      orgRecommendedSubline: "A7_ORG_REC_SUB",
      lastUsedManualLabel: "A7_LAST_MANUAL",
      lastUsedSessionHint: "A7_LAST_SESSION_HINT",
      lastUsedResumeAria: "A7_RESUME_ARIA",
      lastUsedForgetAria: "A7_FORGET_ARIA",
    },
    a8: {
      recommendedOrderHint: "A8_REC_ORDER_HINT",
    },
    governance: {
      panelTitle: "GOV_PANEL_TITLE",
      panelHint: "GOV_PANEL_HINT",
      lastAppliedNever: "GOV_LAST_NEVER",
      stateArchived: "GOV_STATE_ARCHIVED",
      stateArchiveCandidate: "GOV_STATE_CANDIDATE",
      stateRecommendedActive: "GOV_STATE_REC_ACTIVE",
      stateRecommendedUnused: "GOV_STATE_REC_UNUSED",
      stateActive: "GOV_STATE_ACTIVE",
      stateRareHint: "GOV_STATE_RARE",
      markArchiveCandidate: "GOV_MARK_CANDIDATE",
      clearArchiveCandidate: "GOV_CLEAR_CANDIDATE",
    },
    savedViews,
  };
}
