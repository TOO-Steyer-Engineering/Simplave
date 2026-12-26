const LEGACY_BANK_KEYS = new Set(["bank_iban", "bank_bic", "bank_name"]);
const SKIP_FORM_KEYS = new Set(["_id", "legal_form_code", "legal_form_other", ...LEGACY_BANK_KEYS]);

export type LegalEntityFormPayload = {
  editId: string | null;
  payload: Record<string, unknown>;
};

export function resolveLegalFormFields(
  legalFormCode: string | null | undefined,
  legalFormOther: string | null | undefined,
): { legal_form_code: string | null; legal_form_other: string | null } {
  const other = legalFormOther?.trim() || null;
  if (legalFormCode === "__other__" && other) {
    return { legal_form_code: null, legal_form_other: other };
  }
  if (legalFormCode && legalFormCode !== "__other__") {
    return { legal_form_code: legalFormCode, legal_form_other: null };
  }
  return { legal_form_code: null, legal_form_other: null };
}

/** Maps the legal-entity form to a DB row. Never includes `_id` — that is not a column. */
export function buildLegalEntityFormPayload(fd: FormData): LegalEntityFormPayload {
  const payload: Record<string, unknown> = {};
  for (const [key, value] of fd.entries()) {
    if (SKIP_FORM_KEYS.has(key)) continue;
    payload[key] = typeof value === "string" && value.trim() === "" ? null : value;
  }
  payload.is_active = fd.has("is_active");

  const legalForm = resolveLegalFormFields(
    fd.get("legal_form_code") as string | null,
    (fd.get("legal_form_other") as string) ?? null,
  );
  payload.legal_form_code = legalForm.legal_form_code;
  payload.legal_form_other = legalForm.legal_form_other;

  const rawId = fd.get("_id");
  const editId = typeof rawId === "string" && rawId.trim() !== "" ? rawId : null;
  return { editId, payload };
}
