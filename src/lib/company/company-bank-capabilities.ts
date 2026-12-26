/**
 * CBNX-02: Load/save company bank account capabilities.
 * Tenant-safe via FK to company_bank_accounts.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CompanyBankAccountCapabilities,
  CompanyBankAccountCapabilitiesInput,
} from "./company-bank-capabilities-types";
import {
  validateCapabilitiesInput,
  parseExportProfileCode,
  parsePaymentReferenceRule,
  parseRemittanceRule,
} from "./company-bank-capabilities-types";

type CapabilitiesRow = {
  id: string;
  bank_account_id: string;
  can_receive_incoming: boolean;
  can_send_outgoing: boolean;
  can_use_for_customer_documents: boolean;
  can_use_for_vendor_payments: boolean;
  supports_sepa_credit_transfer: boolean;
  supports_sepa_direct_debit: boolean;
  sepa_creditor_id: string | null;
  export_profile_code: string | null;
  payment_reference_rule: string | null;
  remittance_rule: string | null;
  created_at: string;
  updated_at: string;
};

function mapRowToCapabilities(row: CapabilitiesRow): CompanyBankAccountCapabilities {
  return {
    id: row.id,
    bankAccountId: row.bank_account_id,
    canReceiveIncoming: row.can_receive_incoming,
    canSendOutgoing: row.can_send_outgoing,
    canUseForCustomerDocuments: row.can_use_for_customer_documents,
    canUseForVendorPayments: row.can_use_for_vendor_payments,
    supportsSepaCreditTransfer: row.supports_sepa_credit_transfer,
    supportsSepaDirectDebit: row.supports_sepa_direct_debit,
    sepaCreditorId: row.sepa_creditor_id,
    exportProfileCode: parseExportProfileCode(row.export_profile_code),
    paymentReferenceRule: parsePaymentReferenceRule(row.payment_reference_rule),
    remittanceRule: parseRemittanceRule(row.remittance_rule),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getCapabilitiesForBankAccount(
  supabase: SupabaseClient,
  bankAccountId: string
): Promise<CompanyBankAccountCapabilities | null> {
  const { data, error } = await supabase
    .from("company_bank_account_capabilities")
    .select("*")
    .eq("bank_account_id", bankAccountId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;
  return mapRowToCapabilities(data as CapabilitiesRow);
}

export async function getCapabilitiesMapForAccounts(
  supabase: SupabaseClient,
  bankAccountIds: string[]
): Promise<Map<string, CompanyBankAccountCapabilities>> {
  if (bankAccountIds.length === 0) return new Map();
  const { data, error } = await supabase
    .from("company_bank_account_capabilities")
    .select("*")
    .in("bank_account_id", bankAccountIds);

  if (error) throw new Error(error.message);
  const map = new Map<string, CompanyBankAccountCapabilities>();
  for (const row of data ?? []) {
    const r = row as CapabilitiesRow;
    map.set(r.bank_account_id, mapRowToCapabilities(r));
  }
  return map;
}

const DEFAULT_CAPABILITIES: CompanyBankAccountCapabilitiesInput = {
  canReceiveIncoming: true,
  canSendOutgoing: true,
  canUseForCustomerDocuments: true,
  canUseForVendorPayments: false,
  supportsSepaCreditTransfer: false,
  supportsSepaDirectDebit: false,
  sepaCreditorId: null,
  exportProfileCode: null,
  paymentReferenceRule: null,
  remittanceRule: null,
};

/** Returns effective capabilities; if no row exists, returns defaults (customer docs allowed). */
export async function getEffectiveCapabilitiesForAccount(
  supabase: SupabaseClient,
  bankAccountId: string
): Promise<CompanyBankAccountCapabilities | null> {
  const cap = await getCapabilitiesForBankAccount(supabase, bankAccountId);
  return cap;
}

export function getDefaultCapabilities(): CompanyBankAccountCapabilitiesInput {
  return { ...DEFAULT_CAPABILITIES };
}

export async function upsertCapabilities(
  supabase: SupabaseClient,
  bankAccountId: string,
  input: CompanyBankAccountCapabilitiesInput
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supportsDirectDebit = input.supportsSepaDirectDebit ?? false;
  const validated = validateCapabilitiesInput(input, supportsDirectDebit);
  if (!validated.ok) return validated;

  const row = {
    bank_account_id: bankAccountId,
    can_receive_incoming: input.canReceiveIncoming ?? true,
    can_send_outgoing: input.canSendOutgoing ?? true,
    can_use_for_customer_documents: input.canUseForCustomerDocuments ?? true,
    can_use_for_vendor_payments: input.canUseForVendorPayments ?? false,
    supports_sepa_credit_transfer: input.supportsSepaCreditTransfer ?? false,
    supports_sepa_direct_debit: input.supportsSepaDirectDebit ?? false,
    sepa_creditor_id: input.sepaCreditorId?.trim() || null,
    export_profile_code:
      input.exportProfileCode != null && String(input.exportProfileCode).trim() !== ""
        ? String(input.exportProfileCode).trim()
        : null,
    payment_reference_rule:
      input.paymentReferenceRule != null && String(input.paymentReferenceRule).trim() !== ""
        ? String(input.paymentReferenceRule).trim()
        : null,
    remittance_rule:
      input.remittanceRule != null && String(input.remittanceRule).trim() !== ""
        ? String(input.remittanceRule).trim()
        : null,
  };

  const { error } = await supabase.from("company_bank_account_capabilities").upsert(row, {
    onConflict: "bank_account_id",
  });

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
