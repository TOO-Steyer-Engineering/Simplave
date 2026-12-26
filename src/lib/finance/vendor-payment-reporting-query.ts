import { Routes } from "@/lib/routes";
import type {
  AgingBucket,
  ReportingLifecycleBucket,
  VendorPaymentRunGovernanceFilter,
  VendorPaymentRunReportingFilters,
} from "@/lib/company/vendor-payment-run-reporting-shared";
import type { ReconciliationClosureStatus } from "@/lib/company/vendor-payment-run-reconciliation-closure";
import type { VendorPaymentRunFinalizationStatus } from "@/lib/company/vendor-payment-run-finalization";

export type VendorPaymentReportingQuery = VendorPaymentRunReportingFilters;

export function parseVendorPaymentReportingQuery(params: {
  lifecycle?: string;
  lifecycle_bucket?: string;
  closure?: string;
  finalization_status?: string;
  aging_bucket?: string;
  has_open_exceptions?: string;
  ready_for_finalization?: string;
  submission_gap?: string;
  execution_gap?: string;
  reconciliation_gap?: string;
  bank?: string;
  export_profile?: string;
  date_from?: string;
  date_to?: string;
  only_exceptions?: string;
  governance_status?: string;
  approval_gap?: string;
}): VendorPaymentReportingQuery {
  return {
    lifecycleStatus: params.lifecycle || undefined,
    lifecycleBucket: (params.lifecycle_bucket as ReportingLifecycleBucket) || undefined,
    closureStatus: (params.closure as ReconciliationClosureStatus) || undefined,
    finalizationStatus: (params.finalization_status as VendorPaymentRunFinalizationStatus) || undefined,
    agingBucket: (params.aging_bucket as AgingBucket) || undefined,
    hasOpenExceptions: params.has_open_exceptions === "1",
    readyForFinalization: params.ready_for_finalization === "1",
    submissionGap: params.submission_gap === "1",
    executionGap: params.execution_gap === "1",
    reconciliationGap: params.reconciliation_gap === "1",
    bankAccountId: params.bank || undefined,
    exportProfileCode: params.export_profile || undefined,
    dateFrom: params.date_from || undefined,
    dateTo: params.date_to || undefined,
    onlyOpenExceptions: params.only_exceptions === "1",
    governanceStatus: (params.governance_status as VendorPaymentRunGovernanceFilter) || undefined,
    approvalGap: params.approval_gap === "1",
  };
}

export function vendorPaymentReportingFiltersActive(q: VendorPaymentReportingQuery): boolean {
  return Boolean(
    q.lifecycleStatus ||
      q.lifecycleBucket ||
      q.closureStatus ||
      q.finalizationStatus ||
      q.agingBucket ||
      q.hasOpenExceptions ||
      q.readyForFinalization ||
      q.submissionGap ||
      q.executionGap ||
      q.reconciliationGap ||
      q.bankAccountId ||
      q.exportProfileCode ||
      q.dateFrom ||
      q.dateTo ||
      q.onlyOpenExceptions ||
      q.governanceStatus ||
      q.approvalGap,
  );
}

export function buildVendorPaymentReportingHref(q: VendorPaymentReportingQuery): string {
  const sp = new URLSearchParams();
  if (q.lifecycleStatus) sp.set("lifecycle", q.lifecycleStatus);
  if (q.lifecycleBucket) sp.set("lifecycle_bucket", q.lifecycleBucket);
  if (q.closureStatus) sp.set("closure", q.closureStatus);
  if (q.finalizationStatus) sp.set("finalization_status", q.finalizationStatus);
  if (q.agingBucket) sp.set("aging_bucket", q.agingBucket);
  if (q.hasOpenExceptions) sp.set("has_open_exceptions", "1");
  if (q.readyForFinalization) sp.set("ready_for_finalization", "1");
  if (q.submissionGap) sp.set("submission_gap", "1");
  if (q.executionGap) sp.set("execution_gap", "1");
  if (q.reconciliationGap) sp.set("reconciliation_gap", "1");
  if (q.bankAccountId) sp.set("bank", q.bankAccountId);
  if (q.exportProfileCode) sp.set("export_profile", q.exportProfileCode);
  if (q.dateFrom) sp.set("date_from", q.dateFrom);
  if (q.dateTo) sp.set("date_to", q.dateTo);
  if (q.onlyOpenExceptions) sp.set("only_exceptions", "1");
  if (q.governanceStatus) sp.set("governance_status", q.governanceStatus);
  if (q.approvalGap) sp.set("approval_gap", "1");
  const qs = sp.toString();
  return qs ? `${Routes.finance.vendorPaymentReporting}?${qs}` : Routes.finance.vendorPaymentReporting;
}

export function vendorPaymentReportingGapFiltersActive(q: VendorPaymentReportingQuery): boolean {
  return Boolean(
    q.hasOpenExceptions ||
      q.readyForFinalization ||
      q.submissionGap ||
      q.executionGap ||
      q.reconciliationGap ||
      q.onlyOpenExceptions ||
      q.approvalGap,
  );
}
