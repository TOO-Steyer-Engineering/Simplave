/**
 * FPBF1 — Eingabevalidierung für kanonische Plan-/Budget-Zeilen.
 * @see docs/finance/FPBF1_FINANCE_PLAN_BUDGET_FOUNDATION.md
 */

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_RE.test(value.trim());
}

/** Normalisiert auf ersten Tag des Kalendermonats (UTC-Datum als YYYY-MM-DD). */
export function normalizePeriodStartFromYearMonth(yearMonth: string): string | null {
  const t = yearMonth.trim();
  const m = /^(\d{4})-(\d{2})$/.exec(t);
  if (!m) return null;
  const y = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10);
  if (mo < 1 || mo > 12 || y < 1970 || y > 2100) return null;
  return `${String(y).padStart(4, "0")}-${String(mo).padStart(2, "0")}-01`;
}

/** ISO 4217 — drei Großbuchstaben (häufigste Nutzung im Repo: EUR). */
export function normalizeCurrencyCode(raw: string): string | null {
  const c = raw.trim().toUpperCase();
  if (c.length !== 3 || !/^[A-Z]{3}$/.test(c)) return null;
  return c;
}

/**
 * Normalisiert Benutzereingaben (DE: 1.234,56 / 5000,00; EN: 1,234.56).
 * Liefert Dezimalstring mit Punkt oder leer/ungültig-Marker.
 */
function normalizeDecimalAmountString(amountStr: string): string | null {
  let s = amountStr.trim().replace(/\s/g, "");
  if (s === "" || s === "-" || s === "+") return null;

  const sign = s.startsWith("-") ? "-" : s.startsWith("+") ? "+" : "";
  if (sign) s = s.slice(1);

  const hasComma = s.includes(",");
  const hasDot = s.includes(".");

  if (hasComma && hasDot) {
    const lastComma = s.lastIndexOf(",");
    const lastDot = s.lastIndexOf(".");
    if (lastComma > lastDot) {
      s = s.replace(/\./g, "").replace(",", ".");
    } else {
      s = s.replace(/,/g, "");
    }
  } else if (hasComma) {
    s = s.replace(",", ".");
  }

  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return sign === "-" ? `-${s}` : s;
}

/**
 * Parst einen Dezimalbetrag (Major Units) in Minor Units (z. B. EUR: 2 Nachkommastellen).
 * Unterstützt Komma/Punkt und Tausendertrenner (1.234,56 bzw. 1,234.56).
 */
export function parseMajorAmountToMinor(amountStr: string, fractionDigits: number): bigint | null {
  const normalized = normalizeDecimalAmountString(amountStr);
  if (normalized === null) return null;
  const n = Number(normalized);
  if (!Number.isFinite(n)) return null;
  const mult = 10 ** fractionDigits;
  const minor = Math.round(n * mult);
  if (!Number.isSafeInteger(minor)) return null;
  return BigInt(minor);
}

/** Nur positive Beträge (Major Units → Minor). Leerstring → null. */
export function parsePositiveMajorAmountToMinor(
  amountStr: string,
  fractionDigits: number,
): bigint | null {
  const minor = parseMajorAmountToMinor(amountStr, fractionDigits);
  if (minor === null || minor <= BigInt(0)) return null;
  return minor;
}

/**
 * Planausgabe: Feld immer positiv eingeben; Minus in der Eingabe wird ignoriert.
 * Liefert negativen Minor-Wert für die Speicherung.
 */
export function parsePlanExpenseMajorToMinor(
  amountStr: string,
  fractionDigits: number,
): bigint | null {
  const positive = parsePositiveMajorAmountToMinor(amountStr, fractionDigits);
  if (positive !== null) return -positive;

  const normalized = normalizeDecimalAmountString(amountStr);
  if (normalized === null || !normalized.startsWith("-")) return null;
  const absMinor = parsePositiveMajorAmountToMinor(normalized.slice(1), fractionDigits);
  if (absMinor === null) return null;
  return -absMinor;
}

export type PlanBudgetLineInputValidated = {
  periodStart: string;
  legalEntityId: string;
  projectId: string | null;
  costCenterId: string | null;
  planAmountMinor: bigint;
  currencyCode: string;
  notes: string | null;
};

export type PlanBudgetValidationErrorCode =
  | "invalid_period"
  | "invalid_legal_entity"
  | "invalid_project"
  | "invalid_cost_center"
  | "invalid_amount"
  | "invalid_currency";

export function validatePlanBudgetLineInput(params: {
  periodYearMonth: string;
  legalEntityId: string;
  projectId: string | null | undefined;
  costCenterId: string | null | undefined;
  amountRevenueMajorStr: string;
  amountExpenseMajorStr: string;
  currencyCode: string;
  notes: string | null | undefined;
  currencyFractionDigits: number;
}):
  | { ok: true; value: PlanBudgetLineInputValidated }
  | { ok: false; code: PlanBudgetValidationErrorCode } {
  const periodStart = normalizePeriodStartFromYearMonth(params.periodYearMonth);
  if (!periodStart) return { ok: false, code: "invalid_period" };
  if (!isValidUuid(params.legalEntityId)) return { ok: false, code: "invalid_legal_entity" };

  let projectId: string | null = null;
  if (params.projectId != null && String(params.projectId).trim() !== "") {
    const p = String(params.projectId).trim();
    if (!isValidUuid(p)) return { ok: false, code: "invalid_project" };
    projectId = p;
  }

  let costCenterId: string | null = null;
  if (params.costCenterId != null && String(params.costCenterId).trim() !== "") {
    const c = String(params.costCenterId).trim();
    if (!isValidUuid(c)) return { ok: false, code: "invalid_cost_center" };
    costCenterId = c;
  }

  const currencyCode = normalizeCurrencyCode(params.currencyCode);
  if (!currencyCode) return { ok: false, code: "invalid_currency" };

  const revenueStr = params.amountRevenueMajorStr.trim();
  const expenseStr = params.amountExpenseMajorStr.trim();
  const hasRevenue = revenueStr.length > 0;
  const hasExpense = expenseStr.length > 0;
  if (!hasRevenue && !hasExpense) return { ok: false, code: "invalid_amount" };
  if (hasRevenue && hasExpense) return { ok: false, code: "invalid_amount" };

  let planAmountMinor: bigint;
  if (hasRevenue) {
    const minor = parsePositiveMajorAmountToMinor(revenueStr, params.currencyFractionDigits);
    if (minor === null) return { ok: false, code: "invalid_amount" };
    planAmountMinor = minor;
  } else {
    const minor = parsePlanExpenseMajorToMinor(expenseStr, params.currencyFractionDigits);
    if (minor === null) return { ok: false, code: "invalid_amount" };
    planAmountMinor = minor;
  }

  const notesRaw = params.notes?.trim();
  const notes = notesRaw && notesRaw.length > 0 ? notesRaw.slice(0, 4000) : null;

  return {
    ok: true,
    value: {
      periodStart,
      legalEntityId: params.legalEntityId.trim(),
      projectId,
      costCenterId,
      planAmountMinor,
      currencyCode,
      notes,
    },
  };
}
