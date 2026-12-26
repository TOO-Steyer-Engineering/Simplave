"use client";
import { ListTableFilterField } from "@/components/list/ListTableFilterField";
import { ListTableFiltersBar } from "@/components/list/ListTableFiltersBar";
import {
  listTableDateInputClass,
  listTableSelectTriggerClass,
} from "@/components/list/list-table-filters-classes";
import { NativeSelect } from "@/components/ui/native-select";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  formDialogContentClass,
  formDialogFooterClass,
} from "@/lib/ui/dialog-form-patterns";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";
import { useT } from "@/i18n/useT";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FinanceSteeringCurrencyNoticesHint } from "@/components/finance/FinanceSteeringCurrencyNoticesHint";
import {
  FinanceSteeringSavedViewsPresetTabs,
  type FinanceSteeringSavedViewsPresetTab,
} from "@/components/finance/FinanceSteeringSavedViewsPresetTabs";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { Routes } from "@/lib/routes";
import { FINANCE_STEERING_USAGE_ROLLUP_KIND } from "@/lib/finance/finance-steering-usage-events";
import { recordFinanceSteeringUsageRollupEvent } from "@/app/(main)/dashboard/finance/_actions/finance-steering-usage-rollups";
import {
  recordFinanceSteeringOrgPresetApply,
  setFinanceSteeringOrgPresetArchiveCandidate,
} from "@/app/(main)/dashboard/finance/_actions/finance-steering-org-presets";
import { recordFinanceSteeringSavedViewApply } from "@/app/(main)/dashboard/finance/_actions/finance-steering-saved-views";
import type { FinanceCustomerOption } from "@/lib/finance/finance-steering";
import {
  FINANCE_STEERING_STARTER_PRESETS,
} from "@/lib/finance/finance-steering-saved-view-presets";
import type { FinanceSteeringSavedViewRowDTO } from "@/lib/finance/finance-steering-saved-views";
import { financeSteeringSingleViewQuerySignature } from "@/lib/finance/finance-steering-saved-views";
import {
  type FinanceSteeringOrgPresetRowDTO,
} from "@/lib/finance/finance-steering-org-presets";
import type { FinanceSteeringOrgPresetScope } from "@/lib/finance/finance-steering-org-preset-templates";
import type { FinanceSteeringSingleViewQuery } from "@/lib/finance/finance-steering-single-view-query";
import {
  normalizeFinanceSteeringSingleViewQuery,
  parseFinanceSteeringSingleViewQuery,
  serializeFinanceSteeringSingleViewQuery,
} from "@/lib/finance/finance-steering-single-view-query";
import {
  createFinanceSteeringSavedView,
  deleteFinanceSteeringSavedView,
  getFinanceSteeringSavedViewSearchString,
  updateFinanceSteeringSavedView,
} from "@/app/(main)/dashboard/finance/_actions/finance-steering-saved-views";
import {
  archiveFinanceSteeringOrgPreset,
  createFinanceSteeringOrgPreset,
  getFinanceSteeringOrgPresetSearchString,
  installFinanceSteeringOrgPresetTemplates,
  setFinanceSteeringOrgPresetRecommended,
  unarchiveFinanceSteeringOrgPreset,
} from "@/app/(main)/dashboard/finance/_actions/finance-steering-org-presets";
import {
  FINANCE_STEERING_A7_ENTRY,
  FINANCE_STEERING_A7_ENTRY_PARAM,
  FINANCE_STEERING_LAST_APPLIED_SCHEMA_VERSION,
  FINANCE_STEERING_LAST_APPLIED_STORAGE_KEY,
  type FinanceSteeringLastAppliedStoredV1,
} from "@/lib/finance/finance-steering-single-view-defaulting";
import { appendFinanceSteeringA9WatchlistHint } from "@/lib/finance/finance-steering-watchlist-navigation";
import { useFinanceSteeringLiveQueryRegistry } from "@/components/finance/FinanceSteeringLiveQueryContext";
import {
  applyFinanceSteeringScopeSelection,
  clampFinanceSteeringDateRange,
  filterFinanceSteeringProjectsForCustomer,
  type FinanceSteeringProjectOption,
  resolveFinanceSteeringDateBounds,
} from "@/lib/finance/finance-steering-single-view-filter-options";
import { financeHubNavPresetLinkClass } from "@/lib/finance/finance-hub-nav";
import { formDialogControlClass } from "@/lib/ui/dialog-form-patterns";
import { cn } from "@/lib/utils";

const APPLY_CTX_KEY = "financeSteeringSingleView:applyContext";

type ApplyBannerState =
  | { kind: "preset"; id: string; label: string }
  | { kind: "saved"; id: string; name: string }
  | { kind: "org"; id: string; name: string; scope: FinanceSteeringOrgPresetScope };

export type FinanceSteeringSingleViewFiltersLabels = {
  title: string;
  coherenceHint: string;
  from: string;
  to: string;
  grain: string;
  grainMonth: string;
  grainWeek: string;
  customer: string;
  allCustomers: string;
  project: string;
  projectNone: string;
  company: string;
  companyReserved: string;
  status: string;
  statusAll: string;
  recOpen: string;
  recPartial: string;
  recOverdue: string;
  primaryMetric: string;
  primaryCashIn: string;
  primaryOutflow: string;
  secondaryMetric: string;
  secondaryNone: string;
  secondaryOpenRec: string;
  secondaryCashIn: string;
  secondaryOutflow: string;
  compareMode: string;
  compareNone: string;
  compareMetric: string;
  compareReferencePair: string;
  compareReferencePairUnsupportedNote: string;
  /** Clears legacy `reference_a_vs_b` from draft (no silent URL rewrite until Apply). */
  clearReferenceCompare: string;
  comparePeriod: string;
  referenceScope: string;
  refGlobal: string;
  refCustomer: string;
  refProject: string;
  displayCurrencyMode: string;
  displayTenantDefault: string;
  displayDocument: string;
  presets: string;
  preset30: string;
  preset90: string;
  preset12m: string;
  presetYtd: string;
  apply: string;
    reset: string;
    advancedFiltersTitle: string;
    savedViewsCollapsibleTitle: string;
    a7: {
    entryOrgRecommended: string;
    entryDashboardContext: string;
    recommendedCompareBlocked: string;
    lastUsedTitle: string;
    lastUsedResume: string;
    lastUsedClear: string;
    orgRecommendedHeading: string;
    orgRecommendedSubline: string;
    lastUsedManualLabel: string;
    lastUsedSessionHint: string;
    lastUsedResumeAria: string;
    lastUsedForgetAria: string;
  };
  a8: {
    recommendedOrderHint: string;
  };
  governance: {
    panelTitle: string;
    panelHint: string;
    lastAppliedNever: string;
    stateArchived: string;
    stateArchiveCandidate: string;
    stateRecommendedActive: string;
    stateRecommendedUnused: string;
    stateActive: string;
    stateRareHint: string;
    markArchiveCandidate: string;
    clearArchiveCandidate: string;
  };
  savedViews: {
    title: string;
    hint: string;
    overviewHintShort: string;
    trustDetailsSummary: string;
    starterTitle: string;
    starterSectionHint: string;
    personalTitle: string;
    personalSectionHint: string;
    saveButton: string;
    savePlaceholder: string;
    saveSubmit: string;
    saveSubmitting: string;
    saveCancel: string;
    emptyPersonal: string;
    deleteConfirm: string;
    updateLabel: string;
    updateButton: string;
    renameButton: string;
    appliedPreset: string;
    appliedSaved: string;
    unsavedEdits: string;
    blockedComparisonNote: string;
    documentModeNote: string;
    loadError: string;
    saveError: string;
    saveSuccess: string;
    deleteError: string;
    deleteSuccess: string;
    updateError: string;
    updateSuccess: string;
    renameError: string;
    renameSuccess: string;
    renameDialogTitle: string;
    renameDialogDescription: string;
    renameDialogLabel: string;
    renameDialogConfirm: string;
    renameDialogCancel: string;
    deleteDialogTitle: string;
    deleteDialogConfirm: string;
    deleteDialogCancel: string;
    overwriteDialogTitle: string;
    overwriteDialogConfirm: string;
    overwriteDialogCancel: string;
    feedbackDismiss: string;
    trustUrlSource: string;
    trustSavedExact: string;
    trustSavedDrift: string;
    invalidStoredPayload: string;
    statusPreset: string;
    statusPersonalView: string;
    statusUrlState: string;
    statusModified: string;
    statusBlocked: string;
    statusPartial: string;
    statusMatchesStored: string;
    renameActionLabel: string;
    deleteActionLabel: string;
    applyingLabel: string;
    orgSectionTitle: string;
    orgTenantSubtitle: string;
    orgTeamSubtitle: string;
    orgBadgeTenant: string;
    orgBadgeTeam: string;
    orgBadgeRecommended: string;
    orgBadgeArchived: string;
    statusOrgPreset: string;
    trustOrgShared: string;
    trustOrgExact: string;
    trustOrgDrift: string;
    invalidOrgPayload: string;
    orgRoleNote: string;
    saveAsOrgOpen: string;
    saveAsOrgTenant: string;
    saveAsOrgTeam: string;
    orgNamePlaceholder: string;
    orgSaveSubmit: string;
    orgSaveSuccess: string;
    orgSaveCancel: string;
    installTemplates: string;
    installTemplatesSubmitting: string;
    archiveOrg: string;
    unarchiveOrg: string;
    recommendOn: string;
    recommendOff: string;
    emptyOrgActive: string;
    orgSaveErrorPrefix: string;
    orgActionErrorPrefix: string;
    orgArchiveSuccess: string;
    orgUnarchiveSuccess: string;
  };
};

type ProjectOption = FinanceSteeringProjectOption;

type Props = {
  query: FinanceSteeringSingleViewQuery;
  customers: FinanceCustomerOption[];
  projects: ProjectOption[];
  labels: FinanceSteeringSingleViewFiltersLabels;
  savedViews: FinanceSteeringSavedViewRowDTO[];
  orgPresets: FinanceSteeringOrgPresetRowDTO[];
  orgPresetCaps: {
    canCreateTenant: boolean;
    canCreateTeam: boolean;
    canManageRecommended: boolean;
    canInstallTemplates: boolean;
  };
  /** A8 — finance.manage: compact org preset governance panel. */
  showOrgGovernancePanel: boolean;
  comparisonBlockedReasonKey?: string;
  /** Non-contract URL hint from `a7_entry` (A7). */
  a7EntrySignal: string;
  /** Active watchlist id from `a9_wl` — preserved on manual Apply / date preset links. */
  activeWatchlistId?: string | null;
  /** Dashboard layout: compact filter surface (steering page modal). */
  embedded?: boolean;
  /** Inside FinanceSteeringPageToolbar dialog — no outer section chrome. */
  inModal?: boolean;
  /** desktop = visible filter bar; ops = org/saved-views only. */
  surface?: "panel" | "desktop" | "ops";
  displayCurrencyCode?: string;
  currencyNotices?: readonly string[];
  currencyContextTitle?: string;
};

function steeringSearchParamsFromPreset(
  preset: "30d" | "90d" | "12m" | "ytd",
  base: FinanceSteeringSingleViewQuery
): URLSearchParams {
  const p = new URLSearchParams();
  p.set("preset", preset);
  if (base.granularity !== "month") p.set("grain", base.granularity);
  if (base.customer) p.set("customer", base.customer);
  if (base.project) p.set("project", base.project);
  if (base.status) p.set("status", base.status);
  if (base.primaryMetric !== "cash_in") p.set("primary_metric", base.primaryMetric);
  if (base.secondaryMetric !== "none") p.set("secondary_metric", base.secondaryMetric);
  const presetCompareMode = base.compareMode === "reference_a_vs_b" ? "none" : base.compareMode;
  if (presetCompareMode !== "none") p.set("compare_mode", presetCompareMode);
  if (base.compareReference !== "global") p.set("compare_reference", base.compareReference);
  if (base.displayCurrencyMode !== "tenant_default") p.set("display_currency_mode", base.displayCurrencyMode);
  return p;
}

function steeringErrorMessage(
  t: (key: string, vars?: Record<string, string>) => string,
  code: string
): string {
  switch (code) {
    case "unauthorized":
      return t("api.errors.unauthorized");
    case "forbidden":
      return t("api.errors.forbidden");
    case "no_tenant":
      return t("api.errors.forbidden");
    case "invalid_name":
      return t("finance.steeringSingleView.savedViews.errorInvalidName");
    case "invalid_id":
      return t("finance.steeringSingleView.savedViews.errorInvalidId");
    case "not_found":
      return t("finance.steeringSingleView.savedViews.errorNotFound");
    case "invalid_payload":
      return t("finance.steeringSingleView.savedViews.errorInvalidPayload");
    case "nothing_to_update":
      return t("finance.steeringSingleView.savedViews.errorNothingToUpdate");
    case "blocked_query":
      return t("finance.steeringSingleView.savedViews.orgErrorBlockedQuery");
    case "forbidden_scope":
      return t("finance.steeringSingleView.savedViews.orgErrorForbidden");
    default:
      return code.length > 0 && code.length < 220 ? code : t("finance.steeringSingleView.savedViews.errorUnknown");
  }
}

export function FinanceSteeringSingleViewFiltersSection({
  query,
  customers,
  projects,
  labels,
  savedViews: initialSavedViews,
  orgPresets: initialOrgPresets,
  orgPresetCaps,
  showOrgGovernancePanel,
  comparisonBlockedReasonKey,
  a7EntrySignal,
  activeWatchlistId = null,
  embedded = false,
  inModal = false,
  surface = "panel",
  displayCurrencyCode,
  currencyNotices = [],
  currencyContextTitle,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState(() => normalizeFinanceSteeringSingleViewQuery(query));
  const [savedViews, setSavedViews] = useState(initialSavedViews);
  const [orgPresets, setOrgPresets] = useState(initialOrgPresets);
  const [applyBanner, setApplyBanner] = useState<ApplyBannerState | null>(null);
  const [showSave, setShowSave] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [saving, setSaving] = useState(false);
  const [updateTargetId, setUpdateTargetId] = useState("");
  const [renameTarget, setRenameTarget] = useState<FinanceSteeringSavedViewRowDTO | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<FinanceSteeringSavedViewRowDTO | null>(null);
  const [overwriteOpen, setOverwriteOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [applyingViewId, setApplyingViewId] = useState<string | null>(null);
  const [showOrgSave, setShowOrgSave] = useState(false);
  const [orgSaveScope, setOrgSaveScope] = useState<FinanceSteeringOrgPresetScope>("team");
  const [orgSaveName, setOrgSaveName] = useState("");
  const [orgSaving, setOrgSaving] = useState(false);
  const [installingTemplates, setInstallingTemplates] = useState(false);
  const [lastUsed, setLastUsed] = useState<FinanceSteeringLastAppliedStoredV1 | null>(null);

  const urlSig = useMemo(() => financeSteeringSingleViewQuerySignature(query), [query]);
  const draftSig = useMemo(() => financeSteeringSingleViewQuerySignature(draft), [draft]);
  const hasUnsavedEdits = draftSig !== urlSig;
  const appliedQuerySig = hasUnsavedEdits ? null : urlSig;

  const isStarterPresetActive = useCallback(
    (presetQuery: FinanceSteeringSingleViewQuery) =>
      appliedQuerySig != null &&
      financeSteeringSingleViewQuerySignature(presetQuery) === appliedQuerySig,
    [appliedQuerySig]
  );

  const isSavedViewQueryActive = useCallback(
    (querySignature: string) =>
      appliedQuerySig != null && querySignature.length > 0 && querySignature === appliedQuerySig,
    [appliedQuerySig]
  );

  const liveQueryRegistry = useFinanceSteeringLiveQueryRegistry();

  useEffect(() => {
    liveQueryRegistry?.publishDraft(draft, hasUnsavedEdits);
  }, [draft, hasUnsavedEdits, liveQueryRegistry]);

  const appliedSavedRow = useMemo(() => {
    if (applyBanner?.kind !== "saved") return undefined;
    return savedViews.find((v) => v.id === applyBanner.id);
  }, [applyBanner, savedViews]);

  const appliedOrgRow = useMemo(() => {
    if (applyBanner?.kind !== "org") return undefined;
    return orgPresets.find((v) => v.id === applyBanner.id);
  }, [applyBanner, orgPresets]);

  const savedSignatureMatchesUrl =
    applyBanner?.kind === "saved" &&
    Boolean(appliedSavedRow?.querySignature) &&
    appliedSavedRow?.querySignature === urlSig;

  const savedSignatureDrift =
    applyBanner?.kind === "saved" &&
    Boolean(appliedSavedRow?.querySignature) &&
    appliedSavedRow?.querySignature !== urlSig;

  const orgSignatureMatchesUrl =
    applyBanner?.kind === "org" &&
    Boolean(appliedOrgRow?.querySignature) &&
    appliedOrgRow?.querySignature === urlSig;

  const orgSignatureDrift =
    applyBanner?.kind === "org" &&
    Boolean(appliedOrgRow?.querySignature) &&
    appliedOrgRow?.querySignature !== urlSig;

  const invalidStoredViewRow =
    applyBanner?.kind === "saved" && appliedSavedRow && appliedSavedRow.querySignature.length === 0;

  const invalidStoredOrgRow =
    applyBanner?.kind === "org" && appliedOrgRow && appliedOrgRow.querySignature.length === 0;

  useEffect(() => {
    setSavedViews(initialSavedViews);
  }, [initialSavedViews]);

  useEffect(() => {
    setOrgPresets(initialOrgPresets);
  }, [initialOrgPresets]);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(FINANCE_STEERING_LAST_APPLIED_STORAGE_KEY);
      if (!raw) {
        setLastUsed(null);
        return;
      }
      const o = JSON.parse(raw) as Partial<FinanceSteeringLastAppliedStoredV1>;
      if (
        o.v !== FINANCE_STEERING_LAST_APPLIED_SCHEMA_VERSION ||
        typeof o.searchString !== "string" ||
        typeof o.sig !== "string" ||
        typeof o.label !== "string" ||
        typeof o.at !== "number"
      ) {
        setLastUsed(null);
        return;
      }
      setLastUsed(o as FinanceSteeringLastAppliedStoredV1);
    } catch {
      setLastUsed(null);
    }
  }, [urlSig]);

  useEffect(() => {
    setDraft(normalizeFinanceSteeringSingleViewQuery(query));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `query` is a new object each RSC render; `urlSig` is the stable URL contract key.
  }, [urlSig]);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(APPLY_CTX_KEY);
      if (!raw) return;
      const o = JSON.parse(raw) as {
        kind?: string;
        id?: string;
        label?: string;
        name?: string;
        scope?: string;
        sig?: string;
      };
      sessionStorage.removeItem(APPLY_CTX_KEY);
      if (o.sig && o.sig === urlSig) {
        if (o.kind === "preset" && o.id && o.label) {
          setApplyBanner({ kind: "preset", id: o.id, label: o.label });
        } else if (o.kind === "saved" && o.id && o.name) {
          setApplyBanner({ kind: "saved", id: o.id, name: o.name });
        } else if (
          o.kind === "org" &&
          o.id &&
          o.name &&
          (o.scope === "tenant" || o.scope === "team")
        ) {
          setApplyBanner({ kind: "org", id: o.id, name: o.name, scope: o.scope });
        }
      }
    } catch {
      sessionStorage.removeItem(APPLY_CTX_KEY);
    }
  }, [urlSig]);

  const pushQuery = useCallback(
    (q: FinanceSteeringSingleViewQuery, ctx?: ApplyBannerState) => {
      const n = normalizeFinanceSteeringSingleViewQuery(q);
      const sp = serializeFinanceSteeringSingleViewQuery(n);
      const clean = new URLSearchParams(sp.toString());
      clean.delete(FINANCE_STEERING_A7_ENTRY_PARAM);
      appendFinanceSteeringA9WatchlistHint(sp, activeWatchlistId);
      const searchString = clean.toString();
      let label = labels.a7.lastUsedManualLabel;
      let kind: FinanceSteeringLastAppliedStoredV1["kind"] = "manual";
      if (ctx?.kind === "preset") {
        label = ctx.label;
        kind = "preset";
      } else if (ctx?.kind === "saved") {
        label = ctx.name;
        kind = "saved";
      } else if (ctx?.kind === "org") {
        label = ctx.name;
        kind = "org";
      }
      const stored: FinanceSteeringLastAppliedStoredV1 = {
        v: FINANCE_STEERING_LAST_APPLIED_SCHEMA_VERSION,
        searchString,
        sig: financeSteeringSingleViewQuerySignature(n),
        label,
        kind,
        at: Date.now(),
      };
      sessionStorage.setItem(FINANCE_STEERING_LAST_APPLIED_STORAGE_KEY, JSON.stringify(stored));
      setLastUsed(stored);
      if (ctx) {
        sessionStorage.setItem(
          APPLY_CTX_KEY,
          JSON.stringify({
            kind: ctx.kind,
            id: ctx.id,
            label: ctx.kind === "preset" ? ctx.label : undefined,
            name: ctx.kind === "saved" || ctx.kind === "org" ? ctx.name : undefined,
            scope: ctx.kind === "org" ? ctx.scope : undefined,
            sig: financeSteeringSingleViewQuerySignature(n),
          })
        );
      }
      router.push(`${Routes.finance.steering}?${sp.toString()}`);
    },
    [activeWatchlistId, labels.a7.lastUsedManualLabel, router]
  );

  const onApplySubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      pushQuery(draft);
    },
    [draft, pushQuery]
  );

  const hrefPreset = (preset: "30d" | "90d" | "12m" | "ytd") => {
    const p = steeringSearchParamsFromPreset(preset, draft);
    appendFinanceSteeringA9WatchlistHint(p, activeWatchlistId);
    return `${Routes.finance.steering}?${p.toString()}`;
  };

  const applyStarterPreset = useCallback(
    (def: (typeof FINANCE_STEERING_STARTER_PRESETS)[number]) => {
      const label = t(def.labelKey);
      startTransition(() => {
        void recordFinanceSteeringUsageRollupEvent(FINANCE_STEERING_USAGE_ROLLUP_KIND.STARTER_PRESET_APPLY);
        pushQuery(def.query, { kind: "preset", id: def.id, label });
      });
    },
    [pushQuery, t]
  );

  const applyOrgPreset = useCallback(
    (row: FinanceSteeringOrgPresetRowDTO) => {
      setFeedback(null);
      startTransition(async () => {
        setApplyingViewId(row.id);
        try {
          const res = await getFinanceSteeringOrgPresetSearchString(row.id);
          if (res.error || !res.searchString) {
            setFeedback({
              kind: "error",
              text: res.error ? steeringErrorMessage(t, res.error) : t(labels.savedViews.loadError),
            });
            return;
          }
          const q = parseFinanceSteeringSingleViewQuery(
            Object.fromEntries(new URLSearchParams(res.searchString))
          );
          void recordFinanceSteeringOrgPresetApply(row.id);
          pushQuery(q, { kind: "org", id: row.id, name: row.name, scope: row.scope });
        } finally {
          setApplyingViewId(null);
        }
      });
    },
    [labels.savedViews.loadError, pushQuery, t]
  );

  const applySavedView = useCallback(
    (row: FinanceSteeringSavedViewRowDTO) => {
      setFeedback(null);
      startTransition(async () => {
        setApplyingViewId(row.id);
        try {
          const res = await getFinanceSteeringSavedViewSearchString(row.id);
          if (res.error || !res.searchString) {
            setFeedback({
              kind: "error",
              text: res.error ? steeringErrorMessage(t, res.error) : t(labels.savedViews.loadError),
            });
            return;
          }
          const q = parseFinanceSteeringSingleViewQuery(
            Object.fromEntries(new URLSearchParams(res.searchString))
          );
          void recordFinanceSteeringSavedViewApply(row.id);
          pushQuery(q, { kind: "saved", id: row.id, name: row.name });
        } finally {
          setApplyingViewId(null);
        }
      });
    },
    [labels.savedViews.loadError, pushQuery, t]
  );

  const onSaveNew = useCallback(async () => {
    const name = saveName.trim();
    if (!name) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await createFinanceSteeringSavedView({ name, query: draft });
      if (res.error) {
        setFeedback({
          kind: "error",
          text: `${t(labels.savedViews.saveError)}: ${steeringErrorMessage(t, res.error)}`,
        });
        return;
      }
      setShowSave(false);
      setSaveName("");
      setFeedback({ kind: "success", text: t(labels.savedViews.saveSuccess) });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }, [draft, labels.savedViews.saveError, labels.savedViews.saveSuccess, router, saveName, t]);

  const runDelete = useCallback(
    (row: FinanceSteeringSavedViewRowDTO) => {
      startTransition(async () => {
        setFeedback(null);
        const res = await deleteFinanceSteeringSavedView(row.id);
        if (res.error) {
          setFeedback({
            kind: "error",
            text: `${t(labels.savedViews.deleteError)}: ${steeringErrorMessage(t, res.error)}`,
          });
          return;
        }
        setSavedViews((v) => v.filter((x) => x.id !== row.id));
        setDeleteTarget(null);
        setFeedback({ kind: "success", text: t(labels.savedViews.deleteSuccess) });
        router.refresh();
      });
    },
    [labels.savedViews.deleteError, labels.savedViews.deleteSuccess, router, t]
  );

  const runUpdateOverwrite = useCallback(async () => {
    if (!updateTargetId) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await updateFinanceSteeringSavedView({ id: updateTargetId, query: draft });
      if (res.error) {
        setFeedback({
          kind: "error",
          text: `${t(labels.savedViews.updateError)}: ${steeringErrorMessage(t, res.error)}`,
        });
        return;
      }
      setUpdateTargetId("");
      setOverwriteOpen(false);
      setFeedback({ kind: "success", text: t(labels.savedViews.updateSuccess) });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }, [draft, labels.savedViews.updateError, labels.savedViews.updateSuccess, router, t, updateTargetId]);

  const requestOverwrite = useCallback(() => {
    if (!updateTargetId) return;
    setOverwriteOpen(true);
  }, [updateTargetId]);

  const runRename = useCallback(async () => {
    if (!renameTarget) return;
    const name = renameDraft.trim();
    if (!name || name === renameTarget.name) {
      setRenameTarget(null);
      return;
    }
    startTransition(async () => {
      setFeedback(null);
      const res = await updateFinanceSteeringSavedView({ id: renameTarget.id, name });
      if (res.error) {
        setFeedback({
          kind: "error",
          text: `${t(labels.savedViews.renameError)}: ${steeringErrorMessage(t, res.error)}`,
        });
        return;
      }
      setSavedViews((v) => v.map((x) => (x.id === renameTarget.id ? { ...x, name } : x)));
      setRenameTarget(null);
      setFeedback({ kind: "success", text: t(labels.savedViews.renameSuccess) });
      router.refresh();
    });
  }, [labels.savedViews.renameError, labels.savedViews.renameSuccess, renameDraft, renameTarget, router, t]);

  const openRename = useCallback((row: FinanceSteeringSavedViewRowDTO) => {
    setRenameTarget(row);
    setRenameDraft(row.name);
  }, []);

  const compareSelectValue =
    draft.compareMode === "reference_a_vs_b" ? "none" : draft.compareMode;
  const showReferenceCompareUnsupported = draft.compareMode === "reference_a_vs_b";

  const visibleProjects = useMemo(
    () => filterFinanceSteeringProjectsForCustomer(projects, draft.customer),
    [projects, draft.customer]
  );

  const scopeDateBounds = useMemo(
    () => resolveFinanceSteeringDateBounds(projects, draft.customer, draft.project),
    [projects, draft.customer, draft.project]
  );

  const scopeDateMin = scopeDateBounds?.min ?? undefined;
  const scopeDateMax = scopeDateBounds?.max ?? undefined;

  useEffect(() => {
    setDraft(
      (d) =>
        applyFinanceSteeringScopeSelection(d, projects, {}) as FinanceSteeringSingleViewQuery
    );
  }, [projects]);

  const blockedCompareText = comparisonBlockedReasonKey
    ? t(comparisonBlockedReasonKey)
    : null;

  const a7HasEntrySignal = a7EntrySignal.trim().length > 0;

  const clearLastUsed = useCallback(() => {
    void recordFinanceSteeringUsageRollupEvent(FINANCE_STEERING_USAGE_ROLLUP_KIND.SESSION_FORGET);
    sessionStorage.removeItem(FINANCE_STEERING_LAST_APPLIED_STORAGE_KEY);
    setLastUsed(null);
  }, []);

  const resumeLastUsed = useCallback(() => {
    if (!lastUsed?.searchString) return;
    startTransition(() => {
      void recordFinanceSteeringUsageRollupEvent(FINANCE_STEERING_USAGE_ROLLUP_KIND.SESSION_RESUME);
      const p = new URLSearchParams(lastUsed.searchString);
      appendFinanceSteeringA9WatchlistHint(p, activeWatchlistId);
      router.push(`${Routes.finance.steering}?${p.toString()}`);
    });
  }, [activeWatchlistId, lastUsed, router]);

  const activeOrgPresets = useMemo(
    () => orgPresets.filter((p) => !p.isArchived),
    [orgPresets]
  );
  const archivedOrgPresets = useMemo(
    () => orgPresets.filter((p) => p.isArchived),
    [orgPresets]
  );
  const tenantActiveOrg = useMemo(
    () => activeOrgPresets.filter((p) => p.scope === "tenant"),
    [activeOrgPresets]
  );
  const teamActiveOrg = useMemo(
    () => activeOrgPresets.filter((p) => p.scope === "team"),
    [activeOrgPresets]
  );
  const recommendedOrgActive = useMemo(
    () => activeOrgPresets.filter((p) => p.isRecommended),
    [activeOrgPresets]
  );
  const recommendedOrgIds = useMemo(
    () => new Set(recommendedOrgActive.map((row) => row.id)),
    [recommendedOrgActive]
  );
  const tenantOrgListed = useMemo(
    () => tenantActiveOrg.filter((row) => !recommendedOrgIds.has(row.id)),
    [recommendedOrgIds, tenantActiveOrg]
  );
  const teamOrgListed = useMemo(
    () => teamActiveOrg.filter((row) => !recommendedOrgIds.has(row.id)),
    [recommendedOrgIds, teamActiveOrg]
  );
  const savedViewsDefaultTab = useMemo((): FinanceSteeringSavedViewsPresetTab => {
    if (
      applyBanner?.kind === "saved" ||
      savedViews.some((view) => isSavedViewQueryActive(view.querySignature))
    ) {
      return "personal";
    }
    if (
      applyBanner?.kind === "org" ||
      recommendedOrgActive.some((row) => isSavedViewQueryActive(row.querySignature)) ||
      tenantOrgListed.some((row) => isSavedViewQueryActive(row.querySignature)) ||
      teamOrgListed.some((row) => isSavedViewQueryActive(row.querySignature))
    ) {
      return "org";
    }
    if (
      applyBanner?.kind === "preset" ||
      FINANCE_STEERING_STARTER_PRESETS.some((preset) => isStarterPresetActive(preset.query))
    ) {
      return "starter";
    }
    return "starter";
  }, [
    applyBanner,
    isSavedViewQueryActive,
    isStarterPresetActive,
    recommendedOrgActive,
    savedViews,
    teamOrgListed,
    tenantOrgListed,
  ]);

  const canArchiveOrgRow = useCallback(
    (row: FinanceSteeringOrgPresetRowDTO) => {
      if (row.scope === "tenant") return orgPresetCaps.canCreateTenant;
      return (
        orgPresetCaps.canManageRecommended ||
        (row.createdBySelf && orgPresetCaps.canCreateTeam)
      );
    },
    [orgPresetCaps]
  );

  const runArchiveOrg = useCallback(
    (row: FinanceSteeringOrgPresetRowDTO) => {
      startTransition(async () => {
        setFeedback(null);
        const res = await archiveFinanceSteeringOrgPreset(row.id);
        if (res.error) {
          setFeedback({
            kind: "error",
            text: `${labels.savedViews.orgActionErrorPrefix}: ${steeringErrorMessage(t, res.error)}`,
          });
          return;
        }
        setOrgPresets((prev) =>
          prev.map((x) => (x.id === row.id ? { ...x, isArchived: true } : x))
        );
        setFeedback({ kind: "success", text: labels.savedViews.orgArchiveSuccess });
        router.refresh();
      });
    },
    [labels.savedViews.orgActionErrorPrefix, labels.savedViews.orgArchiveSuccess, router, t]
  );

  const runUnarchiveOrg = useCallback(
    (row: FinanceSteeringOrgPresetRowDTO) => {
      startTransition(async () => {
        setFeedback(null);
        const res = await unarchiveFinanceSteeringOrgPreset(row.id);
        if (res.error) {
          setFeedback({
            kind: "error",
            text: `${labels.savedViews.orgActionErrorPrefix}: ${steeringErrorMessage(t, res.error)}`,
          });
          return;
        }
        setOrgPresets((prev) =>
          prev.map((x) => (x.id === row.id ? { ...x, isArchived: false } : x))
        );
        setFeedback({ kind: "success", text: labels.savedViews.orgUnarchiveSuccess });
        router.refresh();
      });
    },
    [labels.savedViews.orgActionErrorPrefix, labels.savedViews.orgUnarchiveSuccess, router, t]
  );

  const runToggleRecommend = useCallback(
    (row: FinanceSteeringOrgPresetRowDTO, next: boolean) => {
      startTransition(async () => {
        setFeedback(null);
        const res = await setFinanceSteeringOrgPresetRecommended({ id: row.id, isRecommended: next });
        if (res.error) {
          setFeedback({
            kind: "error",
            text: `${labels.savedViews.orgActionErrorPrefix}: ${steeringErrorMessage(t, res.error)}`,
          });
          return;
        }
        setOrgPresets((prev) =>
          prev.map((x) => (x.id === row.id ? { ...x, isRecommended: next } : x))
        );
        router.refresh();
      });
    },
    [labels.savedViews.orgActionErrorPrefix, router, t]
  );

  const runToggleArchiveCandidate = useCallback(
    (row: FinanceSteeringOrgPresetRowDTO, next: boolean) => {
      startTransition(async () => {
        setFeedback(null);
        const res = await setFinanceSteeringOrgPresetArchiveCandidate({ id: row.id, isCandidate: next });
        if (res.error) {
          setFeedback({
            kind: "error",
            text: `${labels.savedViews.orgActionErrorPrefix}: ${steeringErrorMessage(t, res.error)}`,
          });
          return;
        }
        const nowIso = new Date().toISOString();
        setOrgPresets((prev) =>
          prev.map((x) =>
            x.id === row.id
              ? {
                  ...x,
                  isArchiveCandidate: next,
                  archiveCandidateMarkedAt: next ? nowIso : null,
                }
              : x
          )
        );
        router.refresh();
      });
    },
    [labels.savedViews.orgActionErrorPrefix, router, t]
  );

  const onSaveOrgPreset = useCallback(async () => {
    const name = orgSaveName.trim();
    if (!name) return;
    setOrgSaving(true);
    setFeedback(null);
    try {
      const res = await createFinanceSteeringOrgPreset({
        scope: orgSaveScope,
        name,
        query: draft,
      });
      if (res.error) {
        setFeedback({
          kind: "error",
          text: `${labels.savedViews.orgSaveErrorPrefix}: ${steeringErrorMessage(t, res.error)}`,
        });
        return;
      }
      setShowOrgSave(false);
      setOrgSaveName("");
      setFeedback({ kind: "success", text: labels.savedViews.orgSaveSuccess });
      router.refresh();
    } finally {
      setOrgSaving(false);
    }
  }, [
    draft,
    labels.savedViews.orgSaveErrorPrefix,
    labels.savedViews.orgSaveSuccess,
    orgSaveName,
    orgSaveScope,
    router,
    t,
  ]);

  const onInstallTemplates = useCallback(async () => {
    setInstallingTemplates(true);
    setFeedback(null);
    try {
      const res = await installFinanceSteeringOrgPresetTemplates();
      if (res.error) {
        setFeedback({
          kind: "error",
          text: `${labels.savedViews.orgActionErrorPrefix}: ${steeringErrorMessage(t, res.error)}`,
        });
        return;
      }
      setFeedback({
        kind: "success",
        text: t("finance.steeringSingleView.savedViews.installTemplatesDone", {
          created: String(res.created),
          skipped: String(res.skipped),
        }),
      });
      router.refresh();
    } finally {
      setInstallingTemplates(false);
    }
  }, [labels.savedViews.orgActionErrorPrefix, router, t]);

  const activePreset30 = !hasUnsavedEdits && query.preset === "30d";
  const activePreset90 = !hasUnsavedEdits && query.preset === "90d";
  const activePreset12m = !hasUnsavedEdits && query.preset === "12m";
  const activePresetYtd = !hasUnsavedEdits && query.preset === "ytd";

  const hasTrustDetails = Boolean(
    applyBanner ||
      hasUnsavedEdits ||
      blockedCompareText ||
      draft.displayCurrencyMode === "document" ||
      savedSignatureDrift ||
      savedSignatureMatchesUrl ||
      invalidStoredViewRow ||
      orgSignatureDrift ||
      orgSignatureMatchesUrl ||
      invalidStoredOrgRow ||
      a7HasEntrySignal
  );

  const useCompactChrome = embedded || inModal || surface === "desktop" || surface === "ops";

  const savedViewsPanel = (
    <div
      className={
        useCompactChrome
          ? "ui-section-muted space-y-3 rounded-[5px] p-3"
          : "mb-4 rounded-[5px] border border-[var(--theme-brand-callout-border)] bg-[var(--theme-brand-callout-bg)]/70 p-3 dark:border-[var(--theme-brand-primary)]/50 dark:bg-[var(--theme-tint)]/25"
      }
    >
      {!useCompactChrome ? (
        <>
          <h3 className="text-xs font-semibold text-[var(--theme-ink)] dark:text-[var(--theme-ink)]">
            {labels.savedViews.title}
          </h3>
          <p className="mt-0.5 text-[11px] text-[var(--theme-ink)]/90 dark:text-[var(--theme-ink)]/90">
            {labels.savedViews.overviewHintShort}
          </p>
        </>
      ) : null}

        {lastUsed && lastUsed.sig !== urlSig ? (
          <div
            className={
              useCompactChrome
                ? "ui-theme-hint-panel space-y-2 text-xs"
                : "mt-2 space-y-1 rounded-[5px] border border-[var(--theme-brand-callout-border)] bg-white/90 px-2 py-1.5 text-[11px] text-[var(--theme-ink)] dark:border-[var(--theme-brand-primary)] dark:bg-[var(--theme-tint)]/30 dark:text-[var(--theme-ink)]"
            }
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex min-w-0 items-center">
                <span className="font-semibold ui-text-strong">{labels.a7.lastUsedTitle}:</span>{" "}
                {lastUsed.label}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pending || !lastUsed.searchString}
                aria-label={labels.a7.lastUsedResumeAria}
                onClick={() => resumeLastUsed()}
              >
                {labels.a7.lastUsedResume}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={labels.a7.lastUsedForgetAria}
                onClick={() => clearLastUsed()}
              >
                {labels.a7.lastUsedClear}
              </Button>
            </div>
            <p
              className={
                useCompactChrome
                  ? "ui-text-muted text-[10px] leading-snug"
                  : "text-[10px] leading-snug text-[var(--theme-ink)]/85 dark:text-[var(--theme-ink)]/90"
              }
            >
              {labels.a7.lastUsedSessionHint}
            </p>
          </div>
        ) : null}

        {feedback ? (
          <div
            className={`mt-2 flex items-start justify-between gap-2 rounded-[5px] border px-2 py-1.5 text-[11px] ${
              useCompactChrome
                ? feedback.kind === "error"
                  ? "border-border bg-background text-foreground"
                  : "border-border bg-background text-muted-foreground"
                : feedback.kind === "error"
                  ? "ui-status ui-status--bad"
                  : "ui-status ui-status--ok"
            }`}
            role={feedback.kind === "error" ? "alert" : "status"}
          >
            <span className="min-w-0">{feedback.text}</span>
            <button
              type="button"
              className="shrink-0 rounded px-1 font-medium hover:opacity-80"
              onClick={() => setFeedback(null)}
              aria-label={labels.savedViews.feedbackDismiss}
            >
              ×
            </button>
          </div>
        ) : null}

        {!useCompactChrome ? (
          <div className="mt-2 flex flex-wrap gap-1">
          {applyBanner?.kind === "preset" ? (
            <span className="rounded-[5px] border border-[var(--theme-brand-primary)] bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--theme-ink)] dark:border-[var(--theme-brand-primary)] dark:bg-[var(--theme-tint)]/50 dark:text-[var(--theme-ink)]">
              {labels.savedViews.statusPreset}
            </span>
          ) : null}
          {applyBanner?.kind === "saved" ? (
            <span className="rounded-[5px] border border-[var(--theme-brand-primary)] bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--theme-ink)] dark:border-[var(--theme-brand-primary)] dark:bg-[var(--theme-tint)]/40 dark:text-[var(--theme-ink)]">
              {labels.savedViews.statusPersonalView}
            </span>
          ) : null}
          {applyBanner?.kind === "org" ? (
            <span className="rounded-[5px] border border-[var(--theme-brand-primary)] bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--theme-ink)] dark:border-[var(--theme-brand-primary)] dark:bg-[var(--theme-tint)]/40 dark:text-[var(--theme-ink)]">
              {labels.savedViews.statusOrgPreset}
            </span>
          ) : null}
          {!applyBanner && !hasUnsavedEdits ? (
            <span className="rounded-[5px] border border-input bg-[var(--shell-card-bg)]/80 px-1.5 py-0.5 text-[10px] font-medium text-[var(--shell-text-secondary)]">
              {labels.savedViews.statusUrlState}
            </span>
          ) : null}
          {hasUnsavedEdits ? (
            <span className="ui-status ui-status--warn">
              {labels.savedViews.statusModified}
            </span>
          ) : null}
          {blockedCompareText ? (
            <span className="ui-status ui-status--warn">
              {labels.savedViews.statusBlocked}
            </span>
          ) : null}
          {savedSignatureDrift ||
          invalidStoredViewRow ||
          orgSignatureDrift ||
          invalidStoredOrgRow ? (
            <span className="ui-status ui-status--warn">
              {labels.savedViews.statusPartial}
            </span>
          ) : null}
          {applyBanner?.kind === "saved" && savedSignatureMatchesUrl ? (
            <span className="ui-status ui-status--ok">
              {labels.savedViews.statusMatchesStored}
            </span>
          ) : null}
          {applyBanner?.kind === "org" && orgSignatureMatchesUrl ? (
            <span className="ui-status ui-status--ok">
              {labels.savedViews.statusMatchesStored}
            </span>
          ) : null}
          </div>
        ) : null}

        {hasTrustDetails ? (
          <details
            className={
              useCompactChrome
                ? "ui-section-muted rounded-[5px] px-2 py-1.5"
                : "mt-2 rounded-[5px] border border-[var(--theme-brand-callout-border)]/70 bg-white/50 px-2 py-1.5 dark:border-[var(--theme-brand-primary)]/60 dark:bg-[var(--theme-tint)]/25"
            }
          >
            <summary
              className={
                useCompactChrome
                  ? "cursor-pointer text-[11px] font-medium ui-text-strong"
                  : "cursor-pointer text-[11px] font-medium text-[var(--theme-ink)] dark:text-[var(--theme-ink)]"
              }
            >
              {labels.savedViews.trustDetailsSummary}
            </summary>
            <ul
              className={
                useCompactChrome
                  ? "ui-text-muted mt-2 list-inside list-disc space-y-0.5 text-[11px]"
                  : "mt-2 list-inside list-disc space-y-0.5 text-[11px] text-[var(--theme-ink)] dark:text-[var(--theme-ink)]"
              }
            >
              <li>{labels.savedViews.trustUrlSource}</li>
              {a7EntrySignal === FINANCE_STEERING_A7_ENTRY.ORG_RECOMMENDED ? (
                <li>{labels.a7.entryOrgRecommended}</li>
              ) : null}
              {a7EntrySignal === FINANCE_STEERING_A7_ENTRY.DASHBOARD_CONTEXT ? (
                <li>{labels.a7.entryDashboardContext}</li>
              ) : null}
              {applyBanner?.kind === "preset" ? (
                <li>{t(labels.savedViews.appliedPreset, { label: applyBanner.label })}</li>
              ) : null}
              {applyBanner?.kind === "saved" ? (
                <li>{t(labels.savedViews.appliedSaved, { name: applyBanner.name })}</li>
              ) : null}
              {applyBanner?.kind === "org" ? (
                <li>
                  {t("finance.steeringSingleView.savedViews.appliedOrg", {
                    name: applyBanner.name,
                    scope:
                      applyBanner.scope === "tenant"
                        ? labels.savedViews.orgBadgeTenant
                        : labels.savedViews.orgBadgeTeam,
                  })}
                </li>
              ) : null}
              {applyBanner?.kind === "org" ? <li>{labels.savedViews.trustOrgShared}</li> : null}
              {hasUnsavedEdits ? <li>{labels.savedViews.unsavedEdits}</li> : null}
              {blockedCompareText ? (
                <li>
                  {a7HasEntrySignal ? labels.a7.recommendedCompareBlocked : labels.savedViews.blockedComparisonNote}:{" "}
                  {blockedCompareText}
                </li>
              ) : null}
              {draft.displayCurrencyMode === "document" ? (
                <li>{labels.savedViews.documentModeNote}</li>
              ) : null}
              {savedSignatureMatchesUrl ? <li>{labels.savedViews.trustSavedExact}</li> : null}
              {savedSignatureDrift ? <li>{labels.savedViews.trustSavedDrift}</li> : null}
              {invalidStoredViewRow ? <li>{labels.savedViews.invalidStoredPayload}</li> : null}
              {orgSignatureMatchesUrl ? <li>{labels.savedViews.trustOrgExact}</li> : null}
              {orgSignatureDrift ? <li>{labels.savedViews.trustOrgDrift}</li> : null}
              {invalidStoredOrgRow ? <li>{labels.savedViews.invalidOrgPayload}</li> : null}
            </ul>
          </details>
        ) : null}

        <FinanceSteeringSavedViewsPresetTabs
          defaultTab={savedViewsDefaultTab}
          labels={labels}
          t={t}
          fmt={fmt}
          pending={pending}
          applyingViewId={applyingViewId}
          saving={saving}
          orgSaving={orgSaving}
          installingTemplates={installingTemplates}
          showSave={showSave}
          setShowSave={setShowSave}
          showOrgSave={showOrgSave}
          setShowOrgSave={setShowOrgSave}
          saveName={saveName}
          setSaveName={setSaveName}
          orgSaveName={orgSaveName}
          setOrgSaveName={setOrgSaveName}
          orgSaveScope={orgSaveScope}
          setOrgSaveScope={setOrgSaveScope}
          updateTargetId={updateTargetId}
          setUpdateTargetId={setUpdateTargetId}
          savedViews={savedViews}
          orgPresets={orgPresets}
          orgPresetCaps={orgPresetCaps}
          showOrgGovernancePanel={showOrgGovernancePanel}
          includeOrgTab={surface !== "desktop"}
          recommendedOrgActive={recommendedOrgActive}
          tenantOrgListed={tenantOrgListed}
          teamOrgListed={teamOrgListed}
          archivedOrgPresets={archivedOrgPresets}
          activeOrgCount={activeOrgPresets.length}
          isStarterPresetActive={isStarterPresetActive}
          isSavedViewQueryActive={isSavedViewQueryActive}
          applyStarterPreset={applyStarterPreset}
          applyOrgPreset={applyOrgPreset}
          applySavedView={applySavedView}
          onSaveNew={onSaveNew}
          onSaveOrgPreset={onSaveOrgPreset}
          onInstallTemplates={onInstallTemplates}
          requestOverwrite={requestOverwrite}
          openRename={openRename}
          setDeleteTarget={setDeleteTarget}
          canArchiveOrgRow={canArchiveOrgRow}
          runToggleRecommend={runToggleRecommend}
          runArchiveOrg={runArchiveOrg}
          runUnarchiveOrg={runUnarchiveOrg}
          runToggleArchiveCandidate={runToggleArchiveCandidate}
        />

        <Dialog open={renameTarget !== null} onOpenChange={(open) => !open && setRenameTarget(null)}>
          <DialogContent className={formDialogContentClass}>
            <DialogHeader className="shrink-0">
              <DialogTitle>{labels.savedViews.renameDialogTitle}</DialogTitle>
              <DialogDescription>{labels.savedViews.renameDialogDescription}</DialogDescription>
            </DialogHeader>
            <ModalDialogBody variant="form">
            <div>
              <label
                className="block text-[10px] font-medium text-muted-foreground"
                htmlFor="finance-steering-sv-rename"
              >
                {labels.savedViews.renameDialogLabel}
              </label>
              <Input
                id="finance-steering-sv-rename"
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                className="mt-1"
                maxLength={120}
              />
            </div>
            </ModalDialogBody>
            <DialogFooter className={formDialogFooterClass}>
              <Button type="button" variant="outline" size="sm" onClick={() => setRenameTarget(null)}>
                {labels.savedViews.renameDialogCancel}
              </Button>
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={() => void runRename()}
                disabled={
                  !renameDraft.trim() ||
                  renameDraft.trim() === renameTarget?.name ||
                  Boolean(applyingViewId)
                }
              >
                {labels.savedViews.renameDialogConfirm}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{labels.savedViews.deleteDialogTitle}</AlertDialogTitle>
              <AlertDialogDescription>
                {deleteTarget
                  ? t("finance.steeringSingleView.savedViews.deleteDialogBody", { name: deleteTarget.name })
                  : null}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{labels.savedViews.deleteDialogCancel}</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => deleteTarget && runDelete(deleteTarget)}
                disabled={Boolean(applyingViewId)}
              >
                {labels.savedViews.deleteDialogConfirm}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Dialog open={overwriteOpen} onOpenChange={(open) => !open && setOverwriteOpen(false)}>
          <DialogContent className={formDialogContentClass}>
            <DialogHeader className="shrink-0">
              <DialogTitle>{labels.savedViews.overwriteDialogTitle}</DialogTitle>
              <DialogDescription>
                {updateTargetId
                  ? t("finance.steeringSingleView.savedViews.overwriteDialogBody", {
                      name: savedViews.find((v) => v.id === updateTargetId)?.name ?? "",
                    })
                  : null}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className={formDialogFooterClass}>
              <Button type="button" variant="outline" size="sm" onClick={() => setOverwriteOpen(false)}>
                {labels.savedViews.overwriteDialogCancel}
              </Button>
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={() => void runUpdateOverwrite()}
                disabled={saving || !updateTargetId || Boolean(applyingViewId)}
              >
                {labels.savedViews.overwriteDialogConfirm}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
    </div>
  );

  const advancedFilterFields = (
    <>
      <ListTableFilterField id="sv-sm" label={labels.secondaryMetric}>
        <NativeSelect
          id="sv-sm"
          value={draft.secondaryMetric}
          onChange={(e) =>
            setDraft((d) => ({
              ...d,
              secondaryMetric: e.target.value as FinanceSteeringSingleViewQuery["secondaryMetric"],
            }))
          }
          className={formDialogControlClass}
        >
          <option value="none">{labels.secondaryNone}</option>
          <option value="open_receivables">{labels.secondaryOpenRec}</option>
          <option value="cash_in">{labels.secondaryCashIn}</option>
          <option value="cash_out_executed">{labels.secondaryOutflow}</option>
        </NativeSelect>
      </ListTableFilterField>
      <ListTableFilterField id="sv-cm" label={labels.compareMode}>
        <NativeSelect
          id="sv-cm"
          value={compareSelectValue}
          onChange={(e) => {
            const v = e.target.value;
            setDraft((d) => ({
              ...d,
              compareMode:
                v === "metric_vs_metric"
                  ? "metric_vs_metric"
                  : v === "period_vs_period"
                    ? "period_vs_period"
                    : "none",
            }));
          }}
          className={formDialogControlClass}
        >
          <option value="none">{labels.compareNone}</option>
          <option value="metric_vs_metric">{labels.compareMetric}</option>
          <option value="period_vs_period">{labels.comparePeriod}</option>
        </NativeSelect>
        {showReferenceCompareUnsupported ? (
          <div className="mt-1 space-y-1">
            <p className="text-xs text-[var(--status-warn-fg)]">
              {labels.compareReferencePairUnsupportedNote}
            </p>
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => setDraft((d) => ({ ...d, compareMode: "none" }))}
            >
              {labels.clearReferenceCompare}
            </Button>
          </div>
        ) : null}
      </ListTableFilterField>
      <ListTableFilterField id="sv-cr" label={labels.referenceScope}>
        <NativeSelect
          id="sv-cr"
          value={draft.compareReference}
          onChange={(e) =>
            setDraft((d) => ({
              ...d,
              compareReference: e.target.value as FinanceSteeringSingleViewQuery["compareReference"],
            }))
          }
          className={formDialogControlClass}
        >
          <option value="global">{labels.refGlobal}</option>
          <option value="customer">{labels.refCustomer}</option>
          <option value="project">{labels.refProject}</option>
        </NativeSelect>
      </ListTableFilterField>
      <ListTableFilterField id="sv-dcm" label={labels.displayCurrencyMode}>
        <NativeSelect
          id="sv-dcm"
          value={draft.displayCurrencyMode}
          onChange={(e) =>
            setDraft((d) => ({
              ...d,
              displayCurrencyMode: e.target
                .value as FinanceSteeringSingleViewQuery["displayCurrencyMode"],
            }))
          }
          className={formDialogControlClass}
        >
          <option value="tenant_default">{labels.displayTenantDefault}</option>
          <option value="document">{labels.displayDocument}</option>
        </NativeSelect>
      </ListTableFilterField>
    </>
  );

  const filterForm = (
      <form onSubmit={onApplySubmit} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
          <span className="text-xs font-medium text-muted-foreground">{labels.presets}:</span>
          <Link
            className={financeHubNavPresetLinkClass(activePreset30)}
            href={hrefPreset("30d")}
            aria-current={activePreset30 ? "page" : undefined}
          >
            {labels.preset30}
          </Link>
          <Link
            className={financeHubNavPresetLinkClass(activePreset90)}
            href={hrefPreset("90d")}
            aria-current={activePreset90 ? "page" : undefined}
          >
            {labels.preset90}
          </Link>
          <Link
            className={financeHubNavPresetLinkClass(activePreset12m)}
            href={hrefPreset("12m")}
            aria-current={activePreset12m ? "page" : undefined}
          >
            {labels.preset12m}
          </Link>
          <Link
            className={financeHubNavPresetLinkClass(activePresetYtd)}
            href={hrefPreset("ytd")}
            aria-current={activePresetYtd ? "page" : undefined}
          >
            {labels.presetYtd}
          </Link>
        </div>

        {useCompactChrome ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <ListTableFilterField id="sv-cust" label={labels.customer}>
                <NativeSelect
                  id="sv-cust"
                  value={draft.customer ?? ""}
                  onChange={(e) =>
                    setDraft(
                      (d) =>
                        applyFinanceSteeringScopeSelection(d, projects, {
                          customer: e.target.value ? e.target.value : undefined,
                        }) as FinanceSteeringSingleViewQuery
                    )
                  }
                  className={cn(listTableSelectTriggerClass(), "min-w-0 w-full")}
                >
                  <option value="">{labels.allCustomers}</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name ?? c.id.slice(0, 8)}
                    </option>
                  ))}
                </NativeSelect>
              </ListTableFilterField>
              <ListTableFilterField id="sv-proj" label={labels.project}>
                <NativeSelect
                  id="sv-proj"
                  value={draft.project ?? ""}
                  onChange={(e) =>
                    setDraft(
                      (d) =>
                        applyFinanceSteeringScopeSelection(d, projects, {
                          project: e.target.value ? e.target.value : undefined,
                        }) as FinanceSteeringSingleViewQuery
                    )
                  }
                  className={cn(listTableSelectTriggerClass(), "min-w-0 w-full")}
                >
                  <option value="">{labels.projectNone}</option>
                  {visibleProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name ?? p.id.slice(0, 8)}
                    </option>
                  ))}
                </NativeSelect>
              </ListTableFilterField>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex shrink-0 items-end gap-2">
                <ListTableFilterField id="sv-from" label={labels.from}>
                  <DatePicker
                    id="sv-from"
                    value={draft.dateFrom}
                    min={scopeDateMin}
                    max={scopeDateMax}
                    onChange={(nextFrom) =>
                      setDraft((d) => {
                        const bounds = resolveFinanceSteeringDateBounds(projects, d.customer, d.project);
                        const clamped = clampFinanceSteeringDateRange(nextFrom, d.dateTo, bounds);
                        return {
                          ...d,
                          dateFrom: clamped.dateFrom,
                          dateTo: clamped.dateTo,
                          preset: "custom" as const,
                        };
                      })
                    }
                    aria-label={labels.from}
                    className={listTableDateInputClass()}
                  />
                </ListTableFilterField>
                <ListTableFilterField id="sv-to" label={labels.to}>
                  <DatePicker
                    id="sv-to"
                    value={draft.dateTo}
                    min={scopeDateMin}
                    max={scopeDateMax}
                    onChange={(nextTo) =>
                      setDraft((d) => {
                        const bounds = resolveFinanceSteeringDateBounds(projects, d.customer, d.project);
                        const clamped = clampFinanceSteeringDateRange(d.dateFrom, nextTo, bounds);
                        return {
                          ...d,
                          dateFrom: clamped.dateFrom,
                          dateTo: clamped.dateTo,
                          preset: "custom" as const,
                        };
                      })
                    }
                    aria-label={labels.to}
                    className={listTableDateInputClass()}
                  />
                </ListTableFilterField>
              </div>
              <ListTableFilterField id="sv-grain" label={labels.grain}>
                <NativeSelect
                  id="sv-grain"
                  value={draft.granularity}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      granularity: e.target.value as FinanceSteeringSingleViewQuery["granularity"],
                    }))
                  }
                  className={listTableSelectTriggerClass("narrow")}
                >
                  <option value="month">{labels.grainMonth}</option>
                  <option value="week">{labels.grainWeek}</option>
                </NativeSelect>
              </ListTableFilterField>
            </div>
          </>
        ) : (
        <ListTableFiltersBar>
          <ListTableFilterField id="sv-proj" label={labels.project}>
            <NativeSelect
              id="sv-proj"
              value={draft.project ?? ""}
              onChange={(e) =>
                setDraft(
                  (d) =>
                    applyFinanceSteeringScopeSelection(d, projects, {
                      project: e.target.value ? e.target.value : undefined,
                    }) as FinanceSteeringSingleViewQuery
                )
              }
              className={cn(listTableSelectTriggerClass(), "min-w-[12.5rem]")}
            >
              <option value="">{labels.projectNone}</option>
              {visibleProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name ?? p.id.slice(0, 8)}
                </option>
              ))}
            </NativeSelect>
          </ListTableFilterField>
          <ListTableFilterField id="sv-cust" label={labels.customer}>
            <NativeSelect
              id="sv-cust"
              value={draft.customer ?? ""}
              onChange={(e) =>
                setDraft(
                  (d) =>
                    applyFinanceSteeringScopeSelection(d, projects, {
                      customer: e.target.value ? e.target.value : undefined,
                    }) as FinanceSteeringSingleViewQuery
                )
              }
              className={cn(listTableSelectTriggerClass(), "min-w-[11rem]")}
            >
              <option value="">{labels.allCustomers}</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name ?? c.id.slice(0, 8)}
                </option>
              ))}
            </NativeSelect>
          </ListTableFilterField>
          <ListTableFilterField id="sv-from" label={labels.from}>
            <DatePicker
              id="sv-from"
              value={draft.dateFrom}
              min={scopeDateMin}
              max={scopeDateMax}
              onChange={(nextFrom) =>
                setDraft((d) => {
                  const bounds = resolveFinanceSteeringDateBounds(projects, d.customer, d.project);
                  const clamped = clampFinanceSteeringDateRange(nextFrom, d.dateTo, bounds);
                  return {
                    ...d,
                    dateFrom: clamped.dateFrom,
                    dateTo: clamped.dateTo,
                    preset: "custom" as const,
                  };
                })
              }
              aria-label={labels.from}
              className={listTableDateInputClass()}
            />
          </ListTableFilterField>
          <ListTableFilterField id="sv-to" label={labels.to}>
            <DatePicker
              id="sv-to"
              value={draft.dateTo}
              min={scopeDateMin}
              max={scopeDateMax}
              onChange={(nextTo) =>
                setDraft((d) => {
                  const bounds = resolveFinanceSteeringDateBounds(projects, d.customer, d.project);
                  const clamped = clampFinanceSteeringDateRange(d.dateFrom, nextTo, bounds);
                  return {
                    ...d,
                    dateFrom: clamped.dateFrom,
                    dateTo: clamped.dateTo,
                    preset: "custom" as const,
                  };
                })
              }
              aria-label={labels.to}
              className={listTableDateInputClass()}
            />
          </ListTableFilterField>
          <ListTableFilterField id="sv-grain" label={labels.grain}>
            <NativeSelect
              id="sv-grain"
              value={draft.granularity}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  granularity: e.target.value as FinanceSteeringSingleViewQuery["granularity"],
                }))
              }
              className={listTableSelectTriggerClass("narrow")}
            >
              <option value="month">{labels.grainMonth}</option>
              <option value="week">{labels.grainWeek}</option>
            </NativeSelect>
          </ListTableFilterField>
        </ListTableFiltersBar>
        )}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <ListTableFilterField id="sv-status" label={labels.status}>
            <NativeSelect
              id="sv-status"
              value={draft.status ?? ""}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  status: e.target.value
                    ? (e.target.value as FinanceSteeringSingleViewQuery["status"])
                    : undefined,
                }))
              }
              className={formDialogControlClass}
            >
              <option value="">{labels.statusAll}</option>
              <option value="open">{labels.recOpen}</option>
              <option value="partial">{labels.recPartial}</option>
              <option value="overdue">{labels.recOverdue}</option>
            </NativeSelect>
          </ListTableFilterField>
          <ListTableFilterField id="sv-pm" label={labels.primaryMetric}>
            <NativeSelect
              id="sv-pm"
              value={draft.primaryMetric}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  primaryMetric: e.target.value as FinanceSteeringSingleViewQuery["primaryMetric"],
                }))
              }
              className={formDialogControlClass}
            >
              <option value="cash_in">{labels.primaryCashIn}</option>
              <option value="cash_out_executed">{labels.primaryOutflow}</option>
            </NativeSelect>
          </ListTableFilterField>
          {advancedFilterFields}
        </div>

        <ListTableFilterField id="sv-company" label={labels.company}>
          <Input
            id="sv-company"
            type="text"
            disabled
            readOnly
            placeholder={labels.companyReserved}
            title={labels.companyReserved}
            className={cn(formDialogControlClass, "max-w-md border-dashed")}
          />
        </ListTableFilterField>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" variant="primary">
            {labels.apply}
          </Button>
          <Button
            variant="secondary"
            nativeButton={false}
            render={<Link href={hrefPreset("90d")} />}
          >
            {labels.reset}
          </Button>
        </div>
      </form>
  );

  if (surface === "ops") {
    return <div className="space-y-4">{savedViewsPanel}</div>;
  }

  if (surface === "desktop") {
    const desktopDirty =
      draft.preset !== "90d" ||
      Boolean(draft.customer) ||
      Boolean(draft.project) ||
      Boolean(draft.status) ||
      draft.compareMode !== "none" ||
      draft.primaryMetric !== "cash_in" ||
      draft.displayCurrencyMode !== "tenant_default" ||
      hasUnsavedEdits;
    return (
      <div id="steering-filters" className="space-y-3" data-testid="finance-steering-desktop-filters">
        <form onSubmit={onApplySubmit} className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">{labels.presets}:</span>
            {(["30d", "90d", "12m", "ytd"] as const).map((preset) => {
              const active =
                preset === "30d"
                  ? activePreset30
                  : preset === "90d"
                    ? activePreset90
                    : preset === "12m"
                      ? activePreset12m
                      : activePresetYtd;
              const label =
                preset === "30d"
                  ? labels.preset30
                  : preset === "90d"
                    ? labels.preset90
                    : preset === "12m"
                      ? labels.preset12m
                      : labels.presetYtd;
              return (
                <Link
                  key={preset}
                  className={financeHubNavPresetLinkClass(active)}
                  href={hrefPreset(preset)}
                  aria-current={active ? "page" : undefined}
                >
                  {label}
                </Link>
              );
            })}
          </div>
          <ListTableFiltersBar>
            <ListTableFilterField id="sv-from" label={labels.from}>
              <DatePicker
                id="sv-from"
                value={draft.dateFrom}
                min={scopeDateMin}
                max={scopeDateMax}
                onChange={(nextFrom) =>
                  setDraft((d) => {
                    const bounds = resolveFinanceSteeringDateBounds(projects, d.customer, d.project);
                    const clamped = clampFinanceSteeringDateRange(nextFrom, d.dateTo, bounds);
                    return {
                      ...d,
                      dateFrom: clamped.dateFrom,
                      dateTo: clamped.dateTo,
                      preset: "custom" as const,
                    };
                  })
                }
                aria-label={labels.from}
                className={listTableDateInputClass()}
              />
            </ListTableFilterField>
            <ListTableFilterField id="sv-to" label={labels.to}>
              <DatePicker
                id="sv-to"
                value={draft.dateTo}
                min={scopeDateMin}
                max={scopeDateMax}
                onChange={(nextTo) =>
                  setDraft((d) => {
                    const bounds = resolveFinanceSteeringDateBounds(projects, d.customer, d.project);
                    const clamped = clampFinanceSteeringDateRange(d.dateFrom, nextTo, bounds);
                    return {
                      ...d,
                      dateFrom: clamped.dateFrom,
                      dateTo: clamped.dateTo,
                      preset: "custom" as const,
                    };
                  })
                }
                aria-label={labels.to}
                className={listTableDateInputClass()}
              />
            </ListTableFilterField>
            <ListTableFilterField id="sv-cust" label={labels.customer}>
              <NativeSelect
                id="sv-cust"
                value={draft.customer ?? ""}
                onChange={(e) =>
                  setDraft(
                    (d) =>
                      applyFinanceSteeringScopeSelection(d, projects, {
                        customer: e.target.value ? e.target.value : undefined,
                      }) as FinanceSteeringSingleViewQuery
                  )
                }
                className={cn(listTableSelectTriggerClass(), "min-w-[11rem]")}
              >
                <option value="">{labels.allCustomers}</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name ?? c.id.slice(0, 8)}
                  </option>
                ))}
              </NativeSelect>
            </ListTableFilterField>
            <div className="flex items-end gap-2">
              <Button type="submit" variant="primary">
                {labels.apply}
              </Button>
              {desktopDirty ? (
                <Button variant="secondary" nativeButton={false} render={<Link href={hrefPreset("90d")} />}>
                  {labels.reset}
                </Button>
              ) : null}
            </div>
          </ListTableFiltersBar>
          <details className="ui-section-muted rounded-[5px] px-3 py-2">
            <summary className="cursor-pointer text-[11px] font-medium ui-text-strong">
              {t("finance.steeringSingleView.layout.moreFilters")}
            </summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <ListTableFilterField id="sv-proj" label={labels.project}>
                <NativeSelect
                  id="sv-proj"
                  value={draft.project ?? ""}
                  onChange={(e) =>
                    setDraft(
                      (d) =>
                        applyFinanceSteeringScopeSelection(d, projects, {
                          project: e.target.value ? e.target.value : undefined,
                        }) as FinanceSteeringSingleViewQuery
                    )
                  }
                  className={cn(listTableSelectTriggerClass(), "min-w-0 w-full")}
                >
                  <option value="">{labels.projectNone}</option>
                  {visibleProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name ?? p.id.slice(0, 8)}
                    </option>
                  ))}
                </NativeSelect>
              </ListTableFilterField>
              <ListTableFilterField id="sv-grain" label={labels.grain}>
                <NativeSelect
                  id="sv-grain"
                  value={draft.granularity}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      granularity: e.target.value as FinanceSteeringSingleViewQuery["granularity"],
                    }))
                  }
                  className={listTableSelectTriggerClass("narrow")}
                >
                  <option value="month">{labels.grainMonth}</option>
                  <option value="week">{labels.grainWeek}</option>
                </NativeSelect>
              </ListTableFilterField>
              <ListTableFilterField id="sv-status" label={labels.status}>
                <NativeSelect
                  id="sv-status"
                  value={draft.status ?? ""}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      status: e.target.value
                        ? (e.target.value as FinanceSteeringSingleViewQuery["status"])
                        : undefined,
                    }))
                  }
                  className={formDialogControlClass}
                >
                  <option value="">{labels.statusAll}</option>
                  <option value="open">{labels.recOpen}</option>
                  <option value="partial">{labels.recPartial}</option>
                  <option value="overdue">{labels.recOverdue}</option>
                </NativeSelect>
              </ListTableFilterField>
              <ListTableFilterField id="sv-pm" label={labels.primaryMetric}>
                <NativeSelect
                  id="sv-pm"
                  value={draft.primaryMetric}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      primaryMetric: e.target.value as FinanceSteeringSingleViewQuery["primaryMetric"],
                    }))
                  }
                  className={formDialogControlClass}
                >
                  <option value="cash_in">{labels.primaryCashIn}</option>
                  <option value="cash_out_executed">{labels.primaryOutflow}</option>
                </NativeSelect>
              </ListTableFilterField>
              {advancedFilterFields}
            </div>
            <div className="mt-4 space-y-2">
              <p className="text-xs text-muted-foreground">{t("finance.steeringSingleView.layout.viewsLabel")}</p>
              {savedViewsPanel}
              {orgPresetCaps.canCreateTenant ? (
                <p className="text-xs text-muted-foreground">
                  <Link href="/dashboard/settings/finance/steering-ops" className="ui-link">
                    {t("finance.steeringSingleView.layout.opsLink")}
                  </Link>
                </p>
              ) : null}
            </div>
          </details>
        </form>
      </div>
    );
  }

  if (embedded) {
    const body = (
      <>
        {savedViewsPanel}
        {filterForm}
      </>
    );

    if (inModal) {
      return (
        <div id="steering-filters" className="space-y-4">
          {body}
        </div>
      );
    }

    return (
      <section id="steering-filters" className="ui-section space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold ui-text-strong">{labels.title}</h2>
          {displayCurrencyCode ? (
            <div className="flex items-center gap-1">
              <Badge variant="outline" className="tabular-nums">
                {displayCurrencyCode}
              </Badge>
              {currencyContextTitle ? (
                <FinanceSteeringCurrencyNoticesHint
                  title={currencyContextTitle}
                  notices={currencyNotices}
                />
              ) : null}
            </div>
          ) : null}
        </div>
        {body}
      </section>
    );
  }

  return (
    <section className="ui-section-muted p-4">
      <h2 className="mb-1 text-sm font-medium ui-text-strong">{labels.title}</h2>
      <p className="mb-3 text-xs ui-text-muted">{labels.coherenceHint}</p>
      {savedViewsPanel}
      {filterForm}
    </section>
  );
}
