/**
 * Expected vs. Forecast / Expected-Metrik-Verträge — Foundation (kein UI).
 * Siehe docs/finance/FINANCE_FORECAST_EXPECTED_CASH_FLOWS_AUDIT.md,
 * docs/finance/FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md,
 * finance_forecast_expected_cash_flows_foundation_implementation.json (v1.0.0).
 *
 * FFEC0/FFEC1 — Scope und produktive Lesart:
 * @see docs/finance/FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md
 * @see docs/finance/FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md
 */

/** Repo-pfad zur Phase-0-Alignment-Doku (Compile-Time-Referenz). */
export const FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT_DOC =
  "docs/finance/FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md" as const;

/** Repo-pfad zur Phase-1-Implementierungs-Doku. */
export const FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION_DOC =
  "docs/finance/FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md" as const;

/** Inhaltliche Schicht: was im Produkt als „Erwartungsnäherung“ vs. echter Forecast gilt. */
export type ExpectationConceptLayer =
  | "expected_nuance"
  | "observed_reference_only"
  | "forecast_proper_not_in_product"
  | "plan_budget_not_in_product";

/** Nuancen für due-/open-/planned-basierte Sichten (kein Szenario-Forecast). */
export type ExpectedNuanceKind =
  | "due_date_open_balance_window"
  | "process_planned_outflow_created_at_window"
  | "observed_executed_movement";

export function classifyExpectationConceptLayer(
  nuance: ExpectedNuanceKind
): { layer: ExpectationConceptLayer; requiresBoundaryCommunication: boolean; reasonCode: string } {
  switch (nuance) {
    case "due_date_open_balance_window":
      return {
        layer: "expected_nuance",
        requiresBoundaryCommunication: true,
        reasonCode: "due_slice_is_not_predicted_payment_date_partial_payments_possible",
      };
    case "process_planned_outflow_created_at_window":
      return {
        layer: "expected_nuance",
        requiresBoundaryCommunication: true,
        reasonCode: "created_at_is_not_payment_due_date_planned_outflow_semantics",
      };
    case "observed_executed_movement":
      return {
        layer: "observed_reference_only",
        requiresBoundaryCommunication: false,
        reasonCode: "observed_not_forward_looking",
      };
    default: {
      const _x: never = nuance;
      return _x;
    }
  }
}

/** Echter Forecast / Szenario / Budget-vs-Ist ist im Finance-Kern nicht vorgesehen (Audit). */
export function isForecastProperInProductScope(): false {
  return false;
}

/**
 * Foundation-Klassifikation je Metrik-Kontrakt (JSON: expected_candidate / expected_limited / forecast_not_supported).
 * - **expected_candidate:** due-/open-basierte Näherungen (AR/AP) als mögliche spätere Basic-Sichten.
 * - **expected_limited:** planned/process-Fenster, stärker eingeschränkt.
 * - **forecast_not_supported:** Ist-Referenzen — kein Forecast, keine forward-looking „Expected“-Engine.
 */
export type ExpectedForecastFoundationTier =
  | "expected_candidate"
  | "expected_limited"
  | "forecast_not_supported";

/** Spätere Basic-Kandidaten für erwartungsähnliche Metriken (nur Kontrakte, keine Daten-API). */
export type ExpectedMetricContractId =
  | "expected_ar_due_window_open_amounts"
  | "expected_ap_due_window_open_amounts"
  | "expected_planned_outflow_process_window"
  | "observed_cash_in_reference"
  | "observed_executed_outflow_reference";

export type ExpectedMetricReadiness = "belastbar_eingeschraenkt" | "nur_mit_hinweisen" | "nicht_sinnvoll_als_expected_kpi";

export type ExpectedMetricContract = {
  readonly id: ExpectedMetricContractId;
  readonly readiness: ExpectedMetricReadiness;
  readonly foundationTier: ExpectedForecastFoundationTier;
  readonly requiresNoDueDateDisclaimer: boolean;
  readonly requiresMultiCurrencyDisclaimer: boolean;
  readonly requiresAsymmetryDisclaimer: boolean;
  readonly reasonCode: string;
};

const EXPECTED_METRIC_CONTRACTS: Record<ExpectedMetricContractId, ExpectedMetricContract> = {
  expected_ar_due_window_open_amounts: {
    id: "expected_ar_due_window_open_amounts",
    readiness: "nur_mit_hinweisen",
    foundationTier: "expected_candidate",
    requiresNoDueDateDisclaimer: true,
    requiresMultiCurrencyDisclaimer: true,
    requiresAsymmetryDisclaimer: false,
    reasonCode: "open_items_due_slice_not_cash_forecast",
  },
  expected_ap_due_window_open_amounts: {
    id: "expected_ap_due_window_open_amounts",
    readiness: "nur_mit_hinweisen",
    foundationTier: "expected_candidate",
    requiresNoDueDateDisclaimer: true,
    requiresMultiCurrencyDisclaimer: true,
    requiresAsymmetryDisclaimer: false,
    reasonCode: "ap_open_slice_not_bank_payment_forecast",
  },
  expected_planned_outflow_process_window: {
    id: "expected_planned_outflow_process_window",
    readiness: "nur_mit_hinweisen",
    foundationTier: "expected_limited",
    requiresNoDueDateDisclaimer: false,
    requiresMultiCurrencyDisclaimer: true,
    requiresAsymmetryDisclaimer: true,
    reasonCode: "planned_outflow_is_process_not_due_calendar",
  },
  observed_cash_in_reference: {
    id: "observed_cash_in_reference",
    readiness: "belastbar_eingeschraenkt",
    foundationTier: "forecast_not_supported",
    requiresNoDueDateDisclaimer: false,
    requiresMultiCurrencyDisclaimer: false,
    requiresAsymmetryDisclaimer: true,
    reasonCode: "paid_at_observed_not_all_bank_inflows",
  },
  observed_executed_outflow_reference: {
    id: "observed_executed_outflow_reference",
    readiness: "belastbar_eingeschraenkt",
    foundationTier: "forecast_not_supported",
    requiresNoDueDateDisclaimer: false,
    requiresMultiCurrencyDisclaimer: true,
    requiresAsymmetryDisclaimer: true,
    reasonCode: "vendor_run_executed_only_gap_outside_runs",
  },
};

export function getExpectedMetricContract(id: ExpectedMetricContractId): ExpectedMetricContract {
  return EXPECTED_METRIC_CONTRACTS[id];
}

export function classifyExpectedForecastFoundationTier(
  id: ExpectedMetricContractId
): ExpectedForecastFoundationTier {
  return EXPECTED_METRIC_CONTRACTS[id].foundationTier;
}

export const ALL_EXPECTED_METRIC_CONTRACT_IDS = Object.keys(
  EXPECTED_METRIC_CONTRACTS
) as ExpectedMetricContractId[];

/** Zeitachsen, die für erwartungsähnliche Sichten zulässig sind (Doku/Guard). */
export type ExpectationTimeAxisKind =
  | "calendar_due_date"
  | "evaluation_as_of_snapshot"
  | "process_window_created_at"
  | "movement_window_executed_or_paid";

/** Kanonische Zeitachse pro Metrik-Kontrakt (unterschiedliche Logiken explizit). */
export function expectationTimeAxisForContract(id: ExpectedMetricContractId): ExpectationTimeAxisKind {
  switch (id) {
    case "expected_ar_due_window_open_amounts":
    case "expected_ap_due_window_open_amounts":
      return "calendar_due_date";
    case "expected_planned_outflow_process_window":
      return "process_window_created_at";
    case "observed_cash_in_reference":
    case "observed_executed_outflow_reference":
      return "movement_window_executed_or_paid";
    default: {
      const _n: never = id;
      return _n;
    }
  }
}

/**
 * Zwei Kontrakte auf **einer** unbeschrifteten Achse ohne Trennung — problematisch, wenn Zeitachsen-Typen kollidieren.
 */
export function expectationTimeAxisPairMismatches(
  a: ExpectedMetricContractId,
  b: ExpectedMetricContractId
): boolean {
  if (a === b) return false;
  return expectationTimeAxisForContract(a) !== expectationTimeAxisForContract(b);
}

export function expectationTimeAxisRequiresUncertaintyCopy(axis: ExpectationTimeAxisKind): boolean {
  return axis !== "movement_window_executed_or_paid";
}

/**
 * Guard: unzulässige Überdehnung von Begriffen („Forecast“/garantierter Cash-Termin vs. due-/open-/planned-Nuance).
 * Kein UI — nur typisierte Prüfung für Copy/Module.
 */
export type ForecastTerminologyClaim =
  | { kind: "labels_product_as_forecast_engine" }
  | { kind: "labels_due_slice_as_predicted_cash_date" }
  | { kind: "neutral_expected_nuance_copy" }
  | { kind: "implies_guaranteed_cash_timing_from_due_or_open" }
  | { kind: "labels_observed_movement_as_forecast_or_scenario" }
  | { kind: "implies_canonical_forecast_engine_in_repo" };

export type ForecastTerminologyEvaluation = {
  readonly allowed: boolean;
  readonly reasonCode: string;
};

export function evaluateForecastTerminologyGuard(claim: ForecastTerminologyClaim): ForecastTerminologyEvaluation {
  switch (claim.kind) {
    case "neutral_expected_nuance_copy":
      return { allowed: true, reasonCode: "within_expected_nuance_boundary" };
    case "labels_product_as_forecast_engine":
      return { allowed: false, reasonCode: "forecast_proper_outside_product_scope" };
    case "labels_due_slice_as_predicted_cash_date":
      return { allowed: false, reasonCode: "due_open_slice_not_predicted_cash_communication_required" };
    case "implies_guaranteed_cash_timing_from_due_or_open":
      return { allowed: false, reasonCode: "due_open_balances_are_not_guaranteed_cash_events" };
    case "labels_observed_movement_as_forecast_or_scenario":
      return { allowed: false, reasonCode: "observed_reference_only_not_forward_forecast" };
    case "implies_canonical_forecast_engine_in_repo":
      return { allowed: false, reasonCode: "no_canonical_forecast_engine_in_finance_core" };
    default: {
      const _e: never = claim;
      return _e;
    }
  }
}

/** Multi-Currency-Policy für expected-nahe Aggregationen: keine stille Summe über ISO-Codes ohne Partition/Banner. */
export type ExpectationMultiCurrencyEvaluation = {
  readonly allowed: boolean;
  readonly reasonCode: string;
};

export function evaluateExpectationMixedCurrencySum(
  distinctCurrencyCodes: readonly string[]
): ExpectationMultiCurrencyEvaluation {
  const normalized = distinctCurrencyCodes
    .map((c) => c.trim().toUpperCase())
    .filter((c) => c.length === 3);
  const unique = new Set(normalized);
  if (unique.size <= 1) {
    return { allowed: true, reasonCode: "single_currency_or_empty_ok_for_expected_aggregate" };
  }
  return {
    allowed: false,
    reasonCode: "mixed_currency_partition_or_banner_required_expected_near_metrics",
  };
}

/** Scope-/Semantik-Claims (kein vollständiger Daten-API-Check). */
export type ExpectedFoundationScopeClaim =
  | "planned_outflow_created_at_process_only"
  | "implies_repo_has_forecast_engine"
  | "observed_executed_outflow_vendor_run_scope_only";

export type ExpectedFoundationScopeEvaluation = {
  readonly valid: boolean;
  readonly reasonCode: string;
};

export function evaluateExpectedFoundationScopeClaim(
  claim: ExpectedFoundationScopeClaim
): ExpectedFoundationScopeEvaluation {
  switch (claim) {
    case "implies_repo_has_forecast_engine":
      return { valid: false, reasonCode: "forecast_engine_not_in_product_scope" };
    case "planned_outflow_created_at_process_only":
      return {
        valid: true,
        reasonCode: "created_at_process_window_boundary_documented_asymmetric_to_due_and_executed",
      };
    case "observed_executed_outflow_vendor_run_scope_only":
      return { valid: true, reasonCode: "aligned_with_documented_run_scope_non_run_payments_outside" };
    default: {
      const _c: never = claim;
      return _c;
    }
  }
}

export type ObservedContractPresentation = "forecast_or_expected_cash_flow_headline" | "observed_reference_copy";

export type ObservedAsForecastEvaluation = {
  readonly forbidden: boolean;
  readonly reasonCode: string;
};

/**
 * Ist-Referenz-Kontrakte dürfen nicht als Forecast oder sichere Erwartungs-Engine verkauft werden.
 */
export function evaluateObservedContractMustNotBeForecastLabeled(
  id: ExpectedMetricContractId,
  presentation: ObservedContractPresentation
): ObservedAsForecastEvaluation {
  const tier = classifyExpectedForecastFoundationTier(id);
  if (tier !== "forecast_not_supported") {
    return { forbidden: false, reasonCode: "not_observed_only_contract" };
  }
  if (presentation === "observed_reference_copy") {
    return { forbidden: false, reasonCode: "observed_reference_labeling_ok" };
  }
  return {
    forbidden: true,
    reasonCode: "observed_metrics_are_not_forecast_or_expected_engine_headline",
  };
}
