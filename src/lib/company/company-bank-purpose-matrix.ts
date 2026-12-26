/**
 * CBNV-06: Zentrale Zweck-Matrix für Company Banking.
 * Dokumentiert und technisch absichert, welche Capabilities für welchen Zweck nötig sind.
 * Wiederverwendbar in Readiness, Guards, Resolver und künftigen Vendor-Payment-Flows.
 *
 * Zweck-Matrix:
 * - document consumers (Rechnungen, Angebote, etc.) → can_use_for_customer_documents
 * - vendor payment / payout / export readiness → can_use_for_vendor_payments
 * - sepa direct debit → supports_sepa_direct_debit + sepa_creditor_id
 * - sepa credit transfer → supports_sepa_credit_transfer (implizit: vendor payments möglich)
 */

import type { CompanyBankAccountCapabilities } from "./company-bank-capabilities-types";

/** Stabile Reason-Codes für Zweck-Verletzungen. */
export const PURPOSE_REASON_CODES = {
  not_allowed_for_customer_documents: "not_allowed_for_customer_documents",
  not_allowed_for_vendor_payments: "not_allowed_for_vendor_payments",
  missing_sepa_creditor_id: "missing_sepa_creditor_id",
  prepared_only_export_profile: "prepared_only_export_profile",
  sepa_credit_transfer_not_supported: "sepa_credit_transfer_not_supported",
  sepa_direct_debit_not_supported: "sepa_direct_debit_not_supported",
} as const;

export type BankPurpose =
  | "customer_documents"
  | "vendor_payments"
  | "sepa_credit_transfer"
  | "sepa_direct_debit"
  | "export_profile";

export type PurposeCheckResult =
  | { ok: true; preparedOnly?: boolean }
  | { ok: false; reason: (typeof PURPOSE_REASON_CODES)[keyof typeof PURPOSE_REASON_CODES] };

/**
 * Prüft, ob ein Konto mit den gegebenen Capabilities für Kundendokumente (Rechnungen, Angebote) nutzbar ist.
 */
export function checkAllowedForCustomerDocuments(
  capabilities: CompanyBankAccountCapabilities | null
): PurposeCheckResult {
  if (!capabilities) return { ok: false, reason: PURPOSE_REASON_CODES.not_allowed_for_customer_documents };
  if (!capabilities.canUseForCustomerDocuments) {
    return { ok: false, reason: PURPOSE_REASON_CODES.not_allowed_for_customer_documents };
  }
  return { ok: true };
}

/**
 * Prüft, ob ein Konto für Lieferantenzahlungen / Payout / Export-Readiness nutzbar ist.
 */
export function checkAllowedForVendorPayments(
  capabilities: CompanyBankAccountCapabilities | null
): PurposeCheckResult {
  if (!capabilities) return { ok: false, reason: PURPOSE_REASON_CODES.not_allowed_for_vendor_payments };
  if (!capabilities.canUseForVendorPayments) {
    return { ok: false, reason: PURPOSE_REASON_CODES.not_allowed_for_vendor_payments };
  }
  return { ok: true };
}

/**
 * Prüft, ob SEPA Credit Transfer unterstützt wird (setzt vendor_payments + supports_sepa_credit_transfer voraus).
 */
export function checkAllowedForSepaCreditTransfer(
  capabilities: CompanyBankAccountCapabilities | null
): PurposeCheckResult {
  const vendorOk = checkAllowedForVendorPayments(capabilities);
  if (!vendorOk.ok) return vendorOk;
  if (!capabilities!.supportsSepaCreditTransfer) {
    return { ok: false, reason: PURPOSE_REASON_CODES.sepa_credit_transfer_not_supported };
  }
  return { ok: true };
}

/**
 * Prüft, ob SEPA Direct Debit nutzbar ist (supports_sepa_direct_debit + sepa_creditor_id erforderlich).
 */
export function checkAllowedForSepaDirectDebit(
  capabilities: CompanyBankAccountCapabilities | null
): PurposeCheckResult {
  if (!capabilities) return { ok: false, reason: PURPOSE_REASON_CODES.sepa_direct_debit_not_supported };
  if (!capabilities.supportsSepaDirectDebit) {
    return { ok: false, reason: PURPOSE_REASON_CODES.sepa_direct_debit_not_supported };
  }
  const hasCreditorId = capabilities.sepaCreditorId != null && String(capabilities.sepaCreditorId).trim() !== "";
  if (!hasCreditorId) {
    return { ok: false, reason: PURPOSE_REASON_CODES.missing_sepa_creditor_id };
  }
  return { ok: true };
}

/**
 * Prüft, ob Exportprofil gesetzt ist. Hinweis: prepared_only gilt, solange kein aktiver Dateiexport existiert.
 */
export function checkExportProfileSet(
  capabilities: CompanyBankAccountCapabilities | null
): PurposeCheckResult {
  if (!capabilities) return { ok: false, reason: PURPOSE_REASON_CODES.prepared_only_export_profile };
  const hasProfile = capabilities.exportProfileCode != null && String(capabilities.exportProfileCode).trim() !== "";
  if (!hasProfile) return { ok: false, reason: PURPOSE_REASON_CODES.prepared_only_export_profile };
  /** Echter Dateiexport existiert noch nicht – immer prepared_only. */
  return { ok: true, preparedOnly: true };
}
