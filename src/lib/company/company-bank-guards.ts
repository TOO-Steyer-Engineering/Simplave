/**
 * CBH-04: Central guard helpers and stable error keys for company banking mutations.
 * CBNV-04: Capability-Konflikt-Prüfung für Delete/Deactivate.
 *
 * VPFO-06: Finalisierte vs. nicht finalisierte Runs –
 * Die Guards (evaluateApprovedOrSubmittedRunsBlockAccountChange, evaluateReconciliationActiveRunsBlockAccountChange,
 * evaluateUnresolvedVendorPaymentExceptionsBlockAccountChange) erhalten ihre Zählwerte aus company-bank-usage.ts,
 * wo nur NICHT finalisierte Runs gezählt werden. Finalisierte historische Referenzen blockieren Kontoänderungen
 * NICHT mehr. Wenn ein Konto nur noch in finalisierten Runs referenziert ist, blockieren Löschen/Deaktivieren
 * nur noch, wenn Capability-/Export-/Artefakt-Regeln (evaluateCapabilityConflictForDelete/Deactivate) es verlangen.
 *
 * VPCO-04: Die Zählkriterien in company-bank-usage.ts sind mit vendor-payment-run-lifecycle-summary.ts
 * und vendor-payment-run-finalization.ts abgestimmt: approved/submitted = lifecycle submitted|executed ohne finalized_at;
 * reconciliation-active = Runs mit Events, nur non-finalized; failed/returned = nur non-finalized.
 */

import type { CompanyBankAccountCapabilities } from "./company-bank-capabilities-types";
import type { CompanyBankReadinessResult } from "./company-bank-readiness";

export const COMPANY_BANK_ERROR_KEYS = {
  referencedCannotDelete: "referencedCannotDelete",
  /** CBUT-03: Live references block delete */
  referencedCannotDeleteLive: "referencedCannotDeleteLive",
  /** CBUT-03: Snapshot-only references block delete */
  referencedCannotDeleteSnapshot: "referencedCannotDeleteSnapshot",
  /** CBUT-03: Mixed live+snapshot references block delete */
  referencedCannotDeleteMixed: "referencedCannotDeleteMixed",
  primaryWithoutReplacementCannotDeactivate: "primaryWithoutReplacementCannotDeactivate",
  primaryDeleteForbidden: "primaryDeleteForbidden",
  scopePrimaryConflict: "scopePrimaryConflict",
  invalidScopeCombination: "invalidScopeCombination",
  notFound: "NOT_FOUND",
  inactiveAccount: "INACTIVE_ACCOUNT",
  invalidScope: "INVALID_SCOPE",
  cannotDeletePrimary: "CANNOT_DELETE_PRIMARY",
  /** CBNV-04: Capability conflict – customer documents */
  capabilityConflictCustomerDocuments: "capabilityConflictCustomerDocuments",
  /** CBNV-04: Capability conflict – vendor payments */
  capabilityConflictVendorPayments: "capabilityConflictVendorPayments",
  /** VPSO-06: Capability-Änderung blockiert bei offenen Vendor-Payment-Runs. */
  capabilityConflictVendorPaymentsOnUpdate: "capabilityConflictVendorPaymentsOnUpdate",
  /** VPSR-07: Konto-Änderung blockiert bei approved/submitted Runs. */
  approvedOrSubmittedRunsBlockAccountChange: "approvedOrSubmittedRunsBlockAccountChange",
  /** VPGH-07: Konto-Änderung blockiert bei Runs mit offener Governance-Freigabe (approval_status=pending). */
  governancePendingRunsBlockAccountChange: "governancePendingRunsBlockAccountChange",
  /** VPBR-08: Capability/Deactivate blockiert bei reconciliation-aktiven Runs. */
  reconciliationActiveRunsBlockAccountChange: "reconciliationActiveRunsBlockAccountChange",
  /** VPCR-07: Blockiert bei offenen/exceptions-behafteten Vendor-Payment-Runs. */
  reconciliationActiveRunConflict: "reconciliationActiveRunConflict",
  unresolvedVendorPaymentExceptions: "unresolvedVendorPaymentExceptions",
} as const;

export type CompanyBankErrorKey = (typeof COMPANY_BANK_ERROR_KEYS)[keyof typeof COMPANY_BANK_ERROR_KEYS];

/** CBNV-04: Prüft Capability-Konflikte für Delete. Gibt Error-Key zurück wenn blockiert. */
export function evaluateCapabilityConflictForDelete(
  capabilities: CompanyBankAccountCapabilities | null,
  readiness: CompanyBankReadinessResult | null,
  hasDocumentRefs: boolean
): CompanyBankErrorKey | null {
  if (capabilities?.canUseForCustomerDocuments && hasDocumentRefs) {
    return COMPANY_BANK_ERROR_KEYS.capabilityConflictCustomerDocuments;
  }
  if (
    capabilities?.canUseForVendorPayments &&
    (capabilities.exportProfileCode || capabilities.supportsSepaCreditTransfer || capabilities.supportsSepaDirectDebit) &&
    readiness &&
    (readiness.vendorPayments.status === "ready" || readiness.exportProfile.status === "ready" || readiness.exportProfile.status === "warning")
  ) {
    return COMPANY_BANK_ERROR_KEYS.capabilityConflictVendorPayments;
  }
  return null;
}

/** CBNV-04: Prüft Capability-Konflikte für Deactivate. Gibt Error-Key zurück wenn blockiert. */
export function evaluateCapabilityConflictForDeactivate(
  capabilities: CompanyBankAccountCapabilities | null,
  readiness: CompanyBankReadinessResult | null,
  hasDocumentRefs: boolean
): CompanyBankErrorKey | null {
  if (capabilities?.canUseForCustomerDocuments && hasDocumentRefs) {
    return COMPANY_BANK_ERROR_KEYS.capabilityConflictCustomerDocuments;
  }
  if (
    capabilities?.canUseForVendorPayments &&
    (capabilities.exportProfileCode || capabilities.supportsSepaCreditTransfer || capabilities.supportsSepaDirectDebit) &&
    readiness &&
    (readiness.vendorPayments.status === "ready" || readiness.exportProfile.status === "ready" || readiness.exportProfile.status === "warning")
  ) {
    return COMPANY_BANK_ERROR_KEYS.capabilityConflictVendorPayments;
  }
  return null;
}

/** VPSR-07: Blockiert Konto-Änderungen (IBAN, BIC, account_holder, delete, deactivate) bei approved/submitted Runs. */
export function evaluateApprovedOrSubmittedRunsBlockAccountChange(
  vendorPaymentRunsApprovedOrSubmitted: number
): CompanyBankErrorKey | null {
  if (vendorPaymentRunsApprovedOrSubmitted > 0) {
    return COMPANY_BANK_ERROR_KEYS.approvedOrSubmittedRunsBlockAccountChange;
  }
  return null;
}

/** VPGH-07: Blockiert Konto-Änderungen bei Runs mit SEPA-Export approval_status=pending (offene Freigabe). Nur aktive Governance-Fälle; finalisierte Runs blockieren nicht. */
export function evaluateGovernancePendingRunsBlockAccountChange(
  vendorPaymentRunsWithGovernancePending: number
): CompanyBankErrorKey | null {
  if (vendorPaymentRunsWithGovernancePending > 0) {
    return COMPANY_BANK_ERROR_KEYS.governancePendingRunsBlockAccountChange;
  }
  return null;
}

/** VPBR-08: Blockiert Capability-Änderung/Deaktivierung bei Runs mit Reconciliation-Events. */
export function evaluateReconciliationActiveRunsBlockAccountChange(
  vendorPaymentRunsWithReconciliation: number
): CompanyBankErrorKey | null {
  if (vendorPaymentRunsWithReconciliation > 0) {
    return COMPANY_BANK_ERROR_KEYS.reconciliationActiveRunsBlockAccountChange;
  }
  return null;
}

/** VPCR-07: Blockiert bei Runs mit failed/returned Items (operativ blockierend). */
export function evaluateUnresolvedVendorPaymentExceptionsBlockAccountChange(
  vendorPaymentRunsWithFailedOrReturned: number
): CompanyBankErrorKey | null {
  if (vendorPaymentRunsWithFailedOrReturned > 0) {
    return COMPANY_BANK_ERROR_KEYS.unresolvedVendorPaymentExceptions;
  }
  return null;
}

/** VPSO-06: Prüft ob Capability-Änderung bei offenen Vendor-Payment-Runs blockiert werden muss. */
export function evaluateCapabilityConflictForCapabilityUpdate(
  hasVendorPaymentRunRefs: boolean,
  newCanUseForVendorPayments: boolean,
  newSupportsSepaCreditTransfer: boolean,
  newExportProfileCode: string | null
): CompanyBankErrorKey | null {
  if (!hasVendorPaymentRunRefs) return null;
  const wouldDisableVendorPayments =
    !newCanUseForVendorPayments ||
    (!newSupportsSepaCreditTransfer && !newExportProfileCode?.trim());
  if (wouldDisableVendorPayments) {
    return COMPANY_BANK_ERROR_KEYS.capabilityConflictVendorPaymentsOnUpdate;
  }
  return null;
}
