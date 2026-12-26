export const PAYROLL_ALLOWANCE_TYPES = [
  "HOUSING",
  "TRANSPORT",
  "MEAL",
  "CHILD",
  "SHIFT",
  "OVERTIME_FLAT",
  "HEALTH",
  "EDUCATION",
  "INTERNET",
  "PHONE",
  "OTHER",
] as const;

export type PayrollAllowanceType = (typeof PAYROLL_ALLOWANCE_TYPES)[number];

export type PayrollAllowanceInsertInput = {
  tenantId: string;
  employeeId: string;
  type: string;
  name: string;
  amount: string;
  isTaxable?: boolean;
  isSvRelevant?: boolean;
  validFrom?: string;
  validTo?: string | null;
  notes?: string | null;
};

export type PayrollAllowanceInsertRow = {
  tenant_id: string;
  employee_id: string;
  type: PayrollAllowanceType;
  name: string;
  amount: number;
  is_taxable: boolean;
  is_sv_relevant: boolean;
  valid_from: string;
  valid_to: string | null;
  notes: string | null;
};

export type PayrollAllowanceInsertResult =
  | { ok: true; row: PayrollAllowanceInsertRow }
  | { ok: false; error: "missing_employee" | "missing_name" | "invalid_type" | "invalid_amount" };

function isPayrollAllowanceType(value: string): value is PayrollAllowanceType {
  return (PAYROLL_ALLOWANCE_TYPES as readonly string[]).includes(value);
}

function parseAllowanceAmount(raw: string): number | null {
  const trimmed = raw.trim().replace(/\s/g, "");
  if (!trimmed) return null;
  const normalized =
    trimmed.includes(",") && !trimmed.includes(".")
      ? trimmed.replace(",", ".")
      : trimmed.replace(/,/g, "");
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

function defaultValidFrom(): string {
  return new Date().toISOString().slice(0, 10);
}

export function buildPayrollAllowanceInsert(
  input: PayrollAllowanceInsertInput,
): PayrollAllowanceInsertResult {
  const employeeId = input.employeeId.trim();
  if (!employeeId) return { ok: false, error: "missing_employee" };

  const name = input.name.trim();
  if (!name) return { ok: false, error: "missing_name" };

  if (!isPayrollAllowanceType(input.type)) return { ok: false, error: "invalid_type" };

  const amount = parseAllowanceAmount(input.amount);
  if (amount == null) return { ok: false, error: "invalid_amount" };

  const validFrom = (input.validFrom ?? "").trim() || defaultValidFrom();
  const validTo = input.validTo?.trim() ? input.validTo.trim() : null;
  const notes = input.notes?.trim() ? input.notes.trim() : null;

  return {
    ok: true,
    row: {
      tenant_id: input.tenantId,
      employee_id: employeeId,
      type: input.type,
      name,
      amount,
      is_taxable: input.isTaxable ?? true,
      is_sv_relevant: input.isSvRelevant ?? true,
      valid_from: validFrom,
      valid_to: validTo,
      notes,
    },
  };
}
