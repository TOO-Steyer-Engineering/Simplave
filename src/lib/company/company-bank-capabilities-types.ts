/**
 * CBNX-02 / CBNV-02: Types for company bank account capabilities.
 * Payment, export and SEPA-specific operability flags.
 * CBNV-02: Strikte Union-/Enum-Typen für export_profile_code, payment_reference_rule, remittance_rule.
 */

/** CBNV-02/CBNV-03: Erlaubte Export-Profil-Codes. Keine Magic Strings. */
export const EXPORT_PROFILE_CODES = [
  "camptix_standard",
  "camptix_b2b",
  "camptix_custom",
  "manual",
] as const;
export type ExportProfileCode = (typeof EXPORT_PROFILE_CODES)[number];

/** CBNV-02/CBNV-03: Erlaubte Referenzregeln für Zahlungsreferenzen. */
export const PAYMENT_REFERENCE_RULES = [
  "invoice_number",
  "invoice_id",
  "custom",
  "none",
] as const;
export type PaymentReferenceRule = (typeof PAYMENT_REFERENCE_RULES)[number];

/** CBNV-02/CBNV-03: Erlaubte Verwendungszweck-/Remittance-Regeln. */
export const REMITTANCE_RULES = [
  "structured",
  "unstructured",
  "hybrid",
  "none",
] as const;
export type RemittanceRule = (typeof REMITTANCE_RULES)[number];

export function isExportProfileCode(v: string | null | undefined): v is ExportProfileCode {
  return v != null && (EXPORT_PROFILE_CODES as readonly string[]).includes(v);
}

export function isPaymentReferenceRule(v: string | null | undefined): v is PaymentReferenceRule {
  return v != null && (PAYMENT_REFERENCE_RULES as readonly string[]).includes(v);
}

export function isRemittanceRule(v: string | null | undefined): v is RemittanceRule {
  return v != null && (REMITTANCE_RULES as readonly string[]).includes(v);
}

export function parseExportProfileCode(v: string | null | undefined): ExportProfileCode | null {
  if (v == null || v.trim() === "") return null;
  const n = v.trim();
  return isExportProfileCode(n) ? n : null;
}

export function parsePaymentReferenceRule(v: string | null | undefined): PaymentReferenceRule | null {
  if (v == null || v.trim() === "") return null;
  const n = v.trim();
  return isPaymentReferenceRule(n) ? n : null;
}

export function parseRemittanceRule(v: string | null | undefined): RemittanceRule | null {
  if (v == null || v.trim() === "") return null;
  const n = v.trim();
  return isRemittanceRule(n) ? n : null;
}

export type CompanyBankAccountCapabilities = {
  id: string;
  bankAccountId: string;
  canReceiveIncoming: boolean;
  canSendOutgoing: boolean;
  canUseForCustomerDocuments: boolean;
  canUseForVendorPayments: boolean;
  supportsSepaCreditTransfer: boolean;
  supportsSepaDirectDebit: boolean;
  sepaCreditorId: string | null;
  exportProfileCode: ExportProfileCode | null;
  paymentReferenceRule: PaymentReferenceRule | null;
  remittanceRule: RemittanceRule | null;
  createdAt: string;
  updatedAt: string;
};

export type CompanyBankAccountCapabilitiesInput = {
  canReceiveIncoming?: boolean;
  canSendOutgoing?: boolean;
  canUseForCustomerDocuments?: boolean;
  canUseForVendorPayments?: boolean;
  supportsSepaCreditTransfer?: boolean;
  supportsSepaDirectDebit?: boolean;
  sepaCreditorId?: string | null;
  exportProfileCode?: ExportProfileCode | null;
  paymentReferenceRule?: PaymentReferenceRule | null;
  remittanceRule?: RemittanceRule | null;
};

const SEPA_CREDITOR_ID_PATTERN = /^[A-Z0-9]{2}[0-9]{2}[A-Z0-9]{4}[0-9]{7}([A-Z0-9]{0,20})?$/;

export function validateSepaCreditorId(
  value: string | null | undefined
): { ok: true; creditorId: string | null } | { ok: false; error: string } {
  if (value == null || value.trim() === "") return { ok: true, creditorId: null };
  const normalized = value.replace(/\s+/g, "").toUpperCase();
  if (normalized.length < 14 || normalized.length > 35) {
    return { ok: false, error: "INVALID_SEPA_CREDITOR_ID_LENGTH" };
  }
  if (!SEPA_CREDITOR_ID_PATTERN.test(normalized)) {
    return { ok: false, error: "INVALID_SEPA_CREDITOR_ID_FORMAT" };
  }
  return { ok: true, creditorId: normalized };
}

export function validateCapabilitiesInput(
  input: CompanyBankAccountCapabilitiesInput,
  supportsSepaDirectDebit: boolean
): { ok: true } | { ok: false; error: string } {
  if (supportsSepaDirectDebit) {
    const creditorId = input.sepaCreditorId ?? "";
    const validated = validateSepaCreditorId(creditorId);
    if (!validated.ok) return validated;
    if (validated.creditorId === null || validated.creditorId === "") {
      return { ok: false, error: "SEPA_CREDITOR_ID_REQUIRED_WHEN_DIRECT_DEBIT" };
    }
  } else if (
    input.sepaCreditorId != null &&
    typeof input.sepaCreditorId === "string" &&
    input.sepaCreditorId.trim() !== ""
  ) {
    const validated = validateSepaCreditorId(input.sepaCreditorId);
    if (!validated.ok) return validated;
  }
  const ep = input.exportProfileCode;
  if (ep != null && String(ep).trim() !== "" && !isExportProfileCode(ep)) {
    return { ok: false, error: "INVALID_EXPORT_PROFILE_CODE" };
  }
  const pr = input.paymentReferenceRule;
  if (pr != null && String(pr).trim() !== "" && !isPaymentReferenceRule(pr)) {
    return { ok: false, error: "INVALID_PAYMENT_REFERENCE_RULE" };
  }
  const rr = input.remittanceRule;
  if (rr != null && String(rr).trim() !== "" && !isRemittanceRule(rr)) {
    return { ok: false, error: "INVALID_REMITTANCE_RULE" };
  }
  return { ok: true };
}
