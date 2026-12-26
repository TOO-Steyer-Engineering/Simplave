/**
 * CB-04: Domain types for canonical company bank accounts (own company only).
 */

export type CompanyBankAccountScope = "company" | "legal_entity" | "location";

/** Maschinenlesbarer Resolver-Fehlercode (CB-05) */
export const COMPANY_BANK_NOT_FOUND_CODE = "COMPANY_BANK_NOT_FOUND" as const;

export type CompanyBankSelectionSourceLevel =
  | "explicit"
  | "location_primary"
  | "legal_entity_primary"
  | "company_primary"
  | "missing";

export type CompanyBankAccount = {
  id: string;
  tenantId: string;
  legalEntityId: string | null;
  locationId: string | null;
  code: string | null;
  accountLabel: string;
  accountHolder: string;
  bankName: string;
  iban: string;
  bic: string | null;
  currencyCode: string;
  countryCode: string | null;
  accountPurpose: string | null;
  isActive: boolean;
  isPrimaryCompany: boolean;
  isPrimaryLegalEntity: boolean;
  isPrimaryLocation: boolean;
  sortOrder: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  scope: CompanyBankAccountScope;
};

export type CompanyBankSelectionContext = {
  tenantId: string;
  /** Explizites Konto (Priorität 1) */
  explicitBankAccountId?: string | null;
  legalEntityId?: string | null;
  locationId?: string | null;
};

export type CompanyBankSelectionResult =
  | {
      ok: true;
      account: CompanyBankAccount;
      sourceLevel: Exclude<CompanyBankSelectionSourceLevel, "missing">;
    }
  | {
      ok: false;
      code: typeof COMPANY_BANK_NOT_FOUND_CODE;
      sourceLevel: "missing";
    };

/** Dokumentierte Fallback-Reihenfolge (CB-04 / CB-05 / TDS-01) */
export const COMPANY_BANK_RESOLUTION_PRIORITY_ORDER: readonly string[] = [
  "1. explicit bank_account_id",
  "2. active primary account for location_id (if context has location_id)",
  "3. active primary account for legal_entity_id (if context has legal_entity_id)",
  "4. active company-wide primary account (legal_entity_id and location_id null)",
] as const;

/**
 * TDS-01: Canonical document/template bank resolution result shape.
 * Used by all document/template consumers for deterministic, inspectable bank selection.
 */
export type CompanyBankResolutionResult = {
  accountId: string;
  accountLabel: string;
  accountHolder: string;
  iban: string;
  bic: string | null;
  bankName: string;
  countryCode: string | null;
  currencyCode: string;
  scope: CompanyBankAccountScope;
  selectionSourceLevel: Exclude<CompanyBankSelectionSourceLevel, "missing">;
  locationId: string | null;
  legalEntityId: string | null;
  isPrimary: boolean;
  isActive: boolean;
};

/**
 * CBUT-01: Canonical usage traceability – live vs snapshot split.
 * No single unqualified usageCount; all counts are non-negative integers.
 */
export type CompanyBankUsageBucket = {
  brandingLive: number;
  templateLive: number;
  invoiceLive: number;
  offerLive: number;
  invoiceSnapshot: number;
  offerSnapshot: number;
  /** VPER-07: Live = draft/validated; Snapshot = exported. */
  vendorPaymentRunsLive: number;
  vendorPaymentRunsSnapshot: number;
  /** VPEL-05: Runs with execution_status in submitted|partially_executed|executed|failed|reversed. */
  vendorPaymentRunsExecutionTracked: number;
  /** VPSR-07: Runs with approval_status=approved or bank_submission_status=submitted_manually – block account changes. */
  vendorPaymentRunsApprovedOrSubmitted: number;
  /** VPGH-07: Runs with SEPA export approval_status=pending (waiting 1st/2nd approval) – block account changes. */
  vendorPaymentRunsWithGovernancePending: number;
  /** VPBR-08: Runs with at least one reconciliation event – for guard/warning. */
  vendorPaymentRunsWithReconciliation: number;
  /** VPCR-06: Runs with failed/returned items (operativ blockierend). */
  vendorPaymentRunsWithFailedOrReturned: number;
  /** VPFO-07: Finalisierte Runs (finalized_at gesetzt) – historische Referenzen. */
  vendorPaymentRunsFinalized: number;
  /** VPFO-07: Nicht finalisierte Runs – live-operative Referenzen. */
  vendorPaymentRunsNonFinalized: number;
  /** VPSO-05: Export-Artefakte. Live = Run validated; Snapshot = Run exported. */
  vendorPaymentRunExportsLive: number;
  vendorPaymentRunExportsSnapshot: number;
  /** VPSR-08: Exports with approval_status=approved. */
  vendorPaymentRunExportsApproved: number;
};

export type CompanyBankUsageTraceability = {
  accountId: string;
  buckets: CompanyBankUsageBucket;
  liveDirectCount: number;
  snapshotFrozenCount: number;
  totalCount: number;
  isResolvedPrimaryForScope: boolean;
  wouldLeaveScopeWithoutPrimary: boolean;
  canDelete: boolean;
  canDeactivate: boolean;
  /** CBUT-03: Structured blocker reason for delete/deactivate. */
  deleteBlockerReason: "none" | "live_only" | "snapshot_only" | "mixed" | "primary";
  deactivateBlockerReason: "none" | "last_primary";
};

export type CompanyBankUsageUiSummary = {
  accountId: string;
  liveDirectCount: number;
  snapshotFrozenCount: number;
  totalCount: number;
  canDelete: boolean;
  canDeactivate: boolean;
  deleteBlockerReason: CompanyBankUsageTraceability["deleteBlockerReason"];
  deactivateBlockerReason: CompanyBankUsageTraceability["deactivateBlockerReason"];
  buckets: CompanyBankUsageBucket;
};

/** Deterministic total from buckets. (Approved/submitted are subsets, not additive.) */
export function computeTotalFromBuckets(b: CompanyBankUsageBucket): number {
  return (
    b.brandingLive +
    b.templateLive +
    b.invoiceLive +
    b.offerLive +
    b.invoiceSnapshot +
    b.offerSnapshot +
    b.vendorPaymentRunsLive +
    b.vendorPaymentRunsSnapshot +
    b.vendorPaymentRunExportsLive +
    b.vendorPaymentRunExportsSnapshot
  );
}

export function computeLiveFromBuckets(b: CompanyBankUsageBucket): number {
  return (
    b.brandingLive +
    b.templateLive +
    b.invoiceLive +
    b.offerLive +
    b.vendorPaymentRunsLive +
    b.vendorPaymentRunExportsLive
  );
}

export function computeSnapshotFromBuckets(b: CompanyBankUsageBucket): number {
  return (
    b.invoiceSnapshot +
    b.offerSnapshot +
    b.vendorPaymentRunsSnapshot +
    b.vendorPaymentRunExportsSnapshot
  );
}

/**
 * TDS-01: Human-readable source label for UI badges/tooltips.
 */
export function getCompanyBankSelectionSourceLabel(
  level: CompanyBankSelectionSourceLevel
): string {
  switch (level) {
    case "explicit":
      return "company.bank.source.explicit";
    case "location_primary":
      return "company.bank.source.location";
    case "legal_entity_primary":
      return "company.bank.source.legalEntity";
    case "company_primary":
      return "company.bank.source.company";
    case "missing":
      return "company.bank.source.missing";
    default:
      return "company.bank.source.unknown";
  }
}
