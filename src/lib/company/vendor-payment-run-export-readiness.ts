/**
 * VPSO-03 / VPSR-01: Zentrale Validierungslogik für Vendor-Payment-Exportfähigkeit.
 * Strukturierte Reason-Codes statt Freitext.
 * VPSR-01: Strikte SEPA-Validierung (debtor name/IBAN/BIC, vendor name/IBAN, amount>0, execution date, currency).
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { VendorPaymentRun, VendorPaymentRunItem } from "./vendor-payment-run-types";
import type { CompanyBankAccount } from "./company-bank-account-types";
import type { CompanyBankAccountCapabilities } from "./company-bank-capabilities-types";
import { getCapabilitiesForBankAccount } from "./company-bank-capabilities";
import { getCompanyBankAccountById } from "./company-banking";

/** VPSO-03 / VPSR-01: Strukturierte Blocker-/Warning-Codes für Export-Readiness. */
export const EXPORT_READINESS_REASON_CODES = {
  // Blocker
  accountMissing: "accountMissing",
  accountNotVendorPayments: "accountNotVendorPayments",
  accountNotSepaCt: "accountNotSepaCt",
  exportProfileMissing: "exportProfileMissing",
  statusNotValidatedOrExported: "statusNotValidatedOrExported",
  noItems: "noItems",
  vendorMissingIban: "vendorMissingIban",
  vendorMissingBic: "vendorMissingBic",
  currencyIncompatible: "currencyIncompatible",
  amountNotPositive: "amountNotPositive",
  // VPSR-01: SEPA strict
  debtorNameMissing: "debtorNameMissing",
  debtorIbanMissing: "debtorIbanMissing",
  debtorBicMissing: "debtorBicMissing",
  vendorNameMissing: "vendorNameMissing",
  executionDateMissing: "executionDateMissing",
  // Warnings
  bicOptional: "bicOptional",
} as const;

export type ExportReadinessReasonCode = (typeof EXPORT_READINESS_REASON_CODES)[keyof typeof EXPORT_READINESS_REASON_CODES];

export type ExportReadinessResult = {
  ready: boolean;
  blockers: ExportReadinessReasonCode[];
  warnings: ExportReadinessReasonCode[];
  /** Für UI: blocker/warning/ready. */
  level: "blocker" | "warning" | "ready";
};

/** Prüft Export-Readiness für internal_json_v1 (minimal: Run, Konto, Items mit Betrag > 0). */
export async function computeExportReadinessForInternalJson(
  supabase: SupabaseClient,
  tenantId: string,
  run: VendorPaymentRun,
  items: VendorPaymentRunItem[],
  bankAccount: CompanyBankAccount | null
): Promise<ExportReadinessResult> {
  const blockers: ExportReadinessReasonCode[] = [];
  const warnings: ExportReadinessReasonCode[] = [];

  if (!bankAccount) {
    blockers.push(EXPORT_READINESS_REASON_CODES.accountMissing);
  }
  if (run.status !== "validated" && run.status !== "exported") {
    blockers.push(EXPORT_READINESS_REASON_CODES.statusNotValidatedOrExported);
  }
  const includedItems = items.filter((i) => i.itemStatus === "included" || i.itemStatus === "exported");
  if (includedItems.length === 0) {
    blockers.push(EXPORT_READINESS_REASON_CODES.noItems);
  }
  for (const item of includedItems) {
    if (item.amountGross <= 0) blockers.push(EXPORT_READINESS_REASON_CODES.amountNotPositive);
    if (item.currencyCode !== run.currencyCode) blockers.push(EXPORT_READINESS_REASON_CODES.currencyIncompatible);
  }

  const level = blockers.length > 0 ? "blocker" : warnings.length > 0 ? "warning" : "ready";
  return {
    ready: blockers.length === 0,
    blockers,
    warnings,
    level,
  };
}

type VendorSepaRow = {
  id: string;
  name: string;
  legal_name: string | null;
  bank_iban: string | null;
  bank_bic: string | null;
};

/** Prüft Export-Readiness für SEPA Credit Transfer (pain.001). VPSR-01: Strikte Validierung. */
export async function computeExportReadinessForSepaCt(
  supabase: SupabaseClient,
  tenantId: string,
  run: VendorPaymentRun,
  items: VendorPaymentRunItem[],
  bankAccount: CompanyBankAccount | null,
  capabilities: CompanyBankAccountCapabilities | null
): Promise<ExportReadinessResult> {
  const internal = await computeExportReadinessForInternalJson(
    supabase,
    tenantId,
    run,
    items,
    bankAccount
  );
  if (!internal.ready) return internal;

  const blockers = [...internal.blockers];
  const warnings = [...internal.warnings];

  if (!capabilities) {
    blockers.push(EXPORT_READINESS_REASON_CODES.accountNotVendorPayments);
  } else {
    if (!capabilities.canUseForVendorPayments) {
      blockers.push(EXPORT_READINESS_REASON_CODES.accountNotVendorPayments);
    }
    if (!capabilities.supportsSepaCreditTransfer) {
      blockers.push(EXPORT_READINESS_REASON_CODES.accountNotSepaCt);
    }
  }
  if (!run.exportProfileCode?.trim()) {
    blockers.push(EXPORT_READINESS_REASON_CODES.exportProfileMissing);
  }

  // VPSR-01: Debtor (company bank account) – name, IBAN, BIC mandatory
  if (bankAccount) {
    if (!bankAccount.accountHolder?.trim()) blockers.push(EXPORT_READINESS_REASON_CODES.debtorNameMissing);
    if (!bankAccount.iban?.trim()) blockers.push(EXPORT_READINESS_REASON_CODES.debtorIbanMissing);
    if (!bankAccount.bic?.trim()) blockers.push(EXPORT_READINESS_REASON_CODES.debtorBicMissing);
  }

  // VPSR-01: Execution date – required for pain.001
  if (!run.executionDate?.trim()) {
    blockers.push(EXPORT_READINESS_REASON_CODES.executionDateMissing);
  }

  const includedItems = items.filter((i) => i.itemStatus === "included" || i.itemStatus === "exported");
  const vendorIds = [...new Set(includedItems.map((i) => i.payeeVendorId))];
  const { data: vendors } = await supabase
    .schema("finance")
    .from("vendors")
    .select("id, name, legal_name, bank_iban, bank_bic")
    .in("id", vendorIds);
  const vendorMap = new Map((vendors ?? []).map((v) => [v.id, v as VendorSepaRow]));
  for (const item of includedItems) {
    const v = vendorMap.get(item.payeeVendorId);
    if (!v?.bank_iban?.trim()) blockers.push(EXPORT_READINESS_REASON_CODES.vendorMissingIban);
    if (!v?.bank_bic?.trim()) warnings.push(EXPORT_READINESS_REASON_CODES.vendorMissingBic);
    const vendorName = (v?.legal_name ?? v?.name ?? "").trim() || (v?.name ?? "").trim();
    if (!vendorName) blockers.push(EXPORT_READINESS_REASON_CODES.vendorNameMissing);
  }

  const level = blockers.length > 0 ? "blocker" : warnings.length > 0 ? "warning" : "ready";
  return {
    ready: blockers.length === 0,
    blockers,
    warnings,
    level,
  };
}

/** Einheitliche Readiness je Exporttyp – liefert Result für UI. */
export async function computeExportReadiness(
  supabase: SupabaseClient,
  tenantId: string,
  run: VendorPaymentRun,
  items: VendorPaymentRunItem[],
  artifactType: "internal_json_v1" | "sepa_credit_transfer_pain_001_001_03_prepared"
): Promise<ExportReadinessResult> {
  const bankAccount = await getCompanyBankAccountById(supabase, tenantId, run.bankAccountId);
  const capabilities = bankAccount ? await getCapabilitiesForBankAccount(supabase, bankAccount.id) : null;

  if (artifactType === "internal_json_v1") {
    return computeExportReadinessForInternalJson(supabase, tenantId, run, items, bankAccount);
  }
  return computeExportReadinessForSepaCt(supabase, tenantId, run, items, bankAccount, capabilities);
}
