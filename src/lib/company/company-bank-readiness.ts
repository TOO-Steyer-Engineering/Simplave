/**
 * CBNV-05: Readiness-Reporting je Verwendungszweck.
 * VPGH-07: Governance-Integration über company-bank-usage (vendorPaymentRunsWithGovernancePending)
 * und company-bank-guards (evaluateGovernancePendingRunsBlockAccountChange).
 * Strikte typisierte Resultate pro Konto: customerDocuments, vendorPayments,
 * sepaCreditTransfer, sepaDirectDebit, exportProfile.
 * Status: ready | warning | blocked | not_applicable.
 * Exportprofil: warning/prepared_only solange kein aktiver Dateiexport existiert.
 */

import type { CompanyBankAccountCapabilities } from "./company-bank-capabilities-types";
import type { CompanyBankAccount } from "./company-bank-account-types";

export type ReadinessStatus = "ready" | "warning" | "blocked" | "not_applicable";

/** Stabile maschinenlesbare Reason-Codes für Readiness. */
export const READINESS_REASONS = {
  prepared_only: "prepared_only",
  not_applicable: "not_applicable",
  inactive_account: "inactive_account",
  customer_docs_disabled: "customer_docs_disabled",
  vendor_payments_disabled: "vendor_payments_disabled",
  sepa_ct_disabled: "sepa_ct_disabled",
  sepa_dd_disabled: "sepa_dd_disabled",
  missing_sepa_creditor_id: "missing_sepa_creditor_id",
  no_export_profile: "no_export_profile",
} as const;

export type ReadinessBucket = {
  status: ReadinessStatus;
  reasons: string[];
  summaryLabelKey?: string;
};

export type CompanyBankReadinessResult = {
  accountId: string;
  isActive: boolean;
  customerDocuments: ReadinessBucket;
  vendorPayments: ReadinessBucket;
  /** VPEL-05: Combined readiness for Vendor Payment Execution (prepared | warning | ready). */
  vendorPaymentExecution: ReadinessBucket;
  /** VPBR-08: Reconciliation available when vendor payments ready. */
  vendorPaymentReconciliation: ReadinessBucket;
  sepaCreditTransfer: ReadinessBucket;
  sepaDirectDebit: ReadinessBucket;
  exportProfile: ReadinessBucket;
};

/** CBNV-05: Echter Dateiexport existiert noch nicht – Exportprofil immer prepared_only. */
const HAS_ACTIVE_FILE_EXPORT = false;

export function computeReadinessForAccount(
  account: Pick<CompanyBankAccount, "id" | "isActive">,
  capabilities: CompanyBankAccountCapabilities | null
): CompanyBankReadinessResult {
  const cap = capabilities;
  const active = account.isActive;

  const customerDocuments: ReadinessBucket = (() => {
    if (!active) {
      return { status: "blocked", reasons: [READINESS_REASONS.inactive_account], summaryLabelKey: "company.banking.readiness.customerDocumentsBlocked" };
    }
    if (!cap?.canUseForCustomerDocuments) {
      return { status: "not_applicable", reasons: [READINESS_REASONS.customer_docs_disabled], summaryLabelKey: "company.banking.readiness.customerDocumentsDisabled" };
    }
    return { status: "ready", reasons: [], summaryLabelKey: "company.banking.readiness.customerDocumentsReady" };
  })();

  const vendorPayments: ReadinessBucket = (() => {
    if (!active) {
      return { status: "blocked", reasons: [READINESS_REASONS.inactive_account], summaryLabelKey: "company.banking.readiness.vendorPaymentsBlocked" };
    }
    if (!cap?.canUseForVendorPayments) {
      return { status: "not_applicable", reasons: [READINESS_REASONS.vendor_payments_disabled], summaryLabelKey: "company.banking.readiness.vendorPaymentsDisabled" };
    }
    return { status: "ready", reasons: [], summaryLabelKey: "company.banking.readiness.vendorPaymentsReady" };
  })();

  const sepaCreditTransfer: ReadinessBucket = (() => {
    if (vendorPayments.status !== "ready") {
      return { status: "not_applicable", reasons: [READINESS_REASONS.vendor_payments_disabled], summaryLabelKey: "company.banking.readiness.sepaCtDisabled" };
    }
    if (!cap?.supportsSepaCreditTransfer) {
      return { status: "not_applicable", reasons: [READINESS_REASONS.sepa_ct_disabled], summaryLabelKey: "company.banking.readiness.sepaCtDisabled" };
    }
    return { status: "ready", reasons: [], summaryLabelKey: "company.banking.readiness.sepaCtReady" };
  })();

  const sepaDirectDebit: ReadinessBucket = (() => {
    if (!cap?.supportsSepaDirectDebit) {
      return { status: "not_applicable", reasons: [READINESS_REASONS.sepa_dd_disabled], summaryLabelKey: "company.banking.readiness.sepaDdDisabled" };
    }
    const hasCreditorId = cap.sepaCreditorId != null && String(cap.sepaCreditorId).trim() !== "";
    if (!hasCreditorId) {
      return { status: "blocked", reasons: [READINESS_REASONS.missing_sepa_creditor_id], summaryLabelKey: "company.banking.readiness.sepaDdBlocked" };
    }
    return { status: "ready", reasons: [], summaryLabelKey: "company.banking.readiness.sepaDdReady" };
  })();

  const exportProfile: ReadinessBucket = (() => {
    const hasProfile = cap?.exportProfileCode != null && String(cap.exportProfileCode).trim() !== "";
    if (!hasProfile) {
      return { status: "not_applicable", reasons: [READINESS_REASONS.no_export_profile], summaryLabelKey: "company.banking.readiness.exportProfileNotSet" };
    }
    if (!HAS_ACTIVE_FILE_EXPORT) {
      return { status: "warning", reasons: [READINESS_REASONS.prepared_only], summaryLabelKey: "company.banking.readiness.exportProfilePreparedOnly" };
    }
    return { status: "ready", reasons: [], summaryLabelKey: "company.banking.readiness.exportProfileReady" };
  })();

  /** VPBR-08: Reconciliation readiness – mirrors vendor payments (reconciliation is part of VPR flow). */
  const vendorPaymentReconciliation: ReadinessBucket = (() => {
    if (!active) {
      return { status: "blocked", reasons: [READINESS_REASONS.inactive_account], summaryLabelKey: "company.banking.readiness.vendorPaymentsBlocked" };
    }
    if (!cap?.canUseForVendorPayments) {
      return { status: "not_applicable", reasons: [READINESS_REASONS.vendor_payments_disabled], summaryLabelKey: "company.banking.readiness.vendorPaymentsDisabled" };
    }
    return { status: "ready", reasons: [], summaryLabelKey: "company.banking.readiness.vendorPaymentsReady" };
  })();

  /** VPEL-05: Vendor Payment Execution readiness – prepared | warning | execution-ready. */
  const vendorPaymentExecution: ReadinessBucket = (() => {
    if (vendorPayments.status === "blocked" || vendorPayments.status === "not_applicable") {
      return { status: "not_applicable", reasons: vendorPayments.reasons, summaryLabelKey: vendorPayments.summaryLabelKey };
    }
    if (exportProfile.status === "warning" && exportProfile.reasons.includes(READINESS_REASONS.prepared_only)) {
      return { status: "warning", reasons: [READINESS_REASONS.prepared_only], summaryLabelKey: "company.banking.readiness.vendorPaymentExecutionPrepared" };
    }
    return { status: "ready", reasons: [], summaryLabelKey: "company.banking.readiness.vendorPaymentExecutionReady" };
  })();

  return {
    accountId: account.id,
    isActive: active,
    customerDocuments,
    vendorPayments,
    vendorPaymentExecution,
    vendorPaymentReconciliation,
    sepaCreditTransfer,
    sepaDirectDebit,
    exportProfile,
  };
}
