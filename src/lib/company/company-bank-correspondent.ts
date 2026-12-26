import { normalizeAndValidateBic } from "@/lib/validation/bank";

export type CompanyBankCorrespondent = {
  id: string;
  bankAccountId: string;
  currencyCode: string;
  bankName: string;
  swift: string;
  accountNumber: string;
};

export type CompanyBankCorrespondentInput = {
  id?: string | null;
  currency_code: string;
  bank_name: string;
  swift: string;
  account_number: string;
};

export type CompanyBankCorrespondentSnapshot = {
  currencyCode: string;
  bankName: string;
  swift: string;
  accountNumber: string;
};

export function parseCorrespondentInputs(
  rows: CompanyBankCorrespondentInput[],
):
  | {
      ok: true;
      rows: Array<
        CompanyBankCorrespondentInput & {
          currency_code: string;
          bank_name: string;
          swift: string;
          account_number: string;
        }
      >;
    }
  | {
      ok: false;
      error:
        | "empty_correspondent_account"
        | "empty_correspondent_bank"
        | "invalid_correspondent_swift"
        | "duplicate_correspondent_currency"
        | "invalid_correspondent_currency";
    } {
  const out: Array<
    CompanyBankCorrespondentInput & {
      currency_code: string;
      bank_name: string;
      swift: string;
      account_number: string;
    }
  > = [];
  const seen = new Set<string>();
  for (const raw of rows) {
    const currency_code = raw.currency_code.trim().toUpperCase();
    const bank_name = raw.bank_name.trim();
    const account_number = raw.account_number.trim();
    if (!bank_name) return { ok: false, error: "empty_correspondent_bank" };
    if (!account_number) return { ok: false, error: "empty_correspondent_account" };
    if (!/^[A-Z]{3}$/.test(currency_code)) {
      return { ok: false, error: "invalid_correspondent_currency" };
    }
    const bic = normalizeAndValidateBic(raw.swift);
    if (!bic.ok || !bic.bic) return { ok: false, error: "invalid_correspondent_swift" };
    if (seen.has(currency_code)) return { ok: false, error: "duplicate_correspondent_currency" };
    seen.add(currency_code);
    out.push({
      id: raw.id,
      currency_code,
      bank_name,
      swift: bic.bic,
      account_number,
    });
  }
  return { ok: true, rows: out };
}

export function pickCorrespondentForCurrency(
  rows: CompanyBankCorrespondentSnapshot[],
  currencyCode: string | null | undefined,
): CompanyBankCorrespondentSnapshot | null {
  const code = (currencyCode ?? "").trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) return null;
  return rows.find((r) => r.currencyCode === code) ?? null;
}

/** Belegvorschau: passende Währung, sonst das einzige Konto, sonst EUR, sonst das erste. */
export function pickCorrespondentForPreview(
  rows: CompanyBankCorrespondentSnapshot[],
  currencyCode: string | null | undefined,
): CompanyBankCorrespondentSnapshot | null {
  const exact = pickCorrespondentForCurrency(rows, currencyCode);
  if (exact) return exact;
  if (rows.length === 1) return rows[0] ?? null;
  return rows.find((row) => row.currencyCode === "EUR") ?? rows.find((row) => row.currencyCode === "USD") ?? rows[0] ?? null;
}
