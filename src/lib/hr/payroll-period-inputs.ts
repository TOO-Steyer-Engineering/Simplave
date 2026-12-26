export type PayrollInputEmployeeRef = { id: string };
export type PayrollInputEmployeeIdRef = { employee_id: string };

export function employeesMissingPayrollInput<T extends PayrollInputEmployeeRef>(
  employees: T[],
  existingInputs: PayrollInputEmployeeIdRef[],
): T[] {
  const have = new Set(existingInputs.map((row) => row.employee_id));
  return employees.filter((employee) => !have.has(employee.id));
}

export function payrollInputSeedRows(
  tenantId: string,
  payPeriodId: string,
  employees: PayrollInputEmployeeRef[],
): Array<{
  tenant_id: string;
  pay_period_id: string;
  employee_id: string;
  state: "DRAFT";
}> {
  return employees.map((employee) => ({
    tenant_id: tenantId,
    pay_period_id: payPeriodId,
    employee_id: employee.id,
    state: "DRAFT",
  }));
}

export function isPayrollInputUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const rec = error as { code?: unknown; message?: unknown; details?: unknown };
  if (rec.code === "23505") return true;
  const blob = `${String(rec.message ?? "")} ${String(rec.details ?? "")}`.toLowerCase();
  return blob.includes("duplicate key") || blob.includes("already exists");
}

export function payrollInputCodeOptionLabel(
  code: string,
  description?: string | null,
  translate?: (key: string) => string,
): string {
  const trimmed = description?.trim();
  if (trimmed) return trimmed;
  if (translate) {
    const key = `dashboard.personnel.hrCore.payroll.inputCodes.${code}`;
    const label = translate(key);
    if (label && label !== key) return label;
  }
  return code;
}

export type PayrollAggregateRow = {
  employee_id: string;
  code: string;
  quantity: number | string | null;
  unit: string | null;
};

export type PayrollMovementSeedLine = {
  payroll_input_id: string;
  line_type: string;
  code: string;
  quantity: number;
  unit: string | null;
};

function numericQuantity(value: number | string | null): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n === 0) return null;
  return n;
}

function lineTypeForCode(
  code: string,
  fallback: "time" | "absence",
  codes: { code: string; line_type: string }[] | undefined,
): string {
  return codes?.find((row) => row.code === code)?.line_type ?? fallback;
}

export function payrollMovementSeedLines(args: {
  inputs: { id: string; employee_id: string }[];
  timeAggregates: PayrollAggregateRow[];
  absenceAggregates: PayrollAggregateRow[];
  existingLines: { payroll_input_id: string; line_type: string; code: string }[];
  codes?: { code: string; line_type: string }[];
}): PayrollMovementSeedLine[] {
  const inputByEmployee = new Map(args.inputs.map((row) => [row.employee_id, row.id]));
  const have = new Set(
    args.existingLines.map((row) => `${row.payroll_input_id}|${row.line_type}|${row.code}`),
  );
  const out: PayrollMovementSeedLine[] = [];

  const push = (
    employeeId: string,
    code: string,
    quantity: number | string | null,
    unit: string | null,
    fallback: "time" | "absence",
  ) => {
    const payrollInputId = inputByEmployee.get(employeeId);
    if (!payrollInputId) return;
    const qty = numericQuantity(quantity);
    if (qty == null) return;
    const lineType = lineTypeForCode(code, fallback, args.codes);
    const key = `${payrollInputId}|${lineType}|${code}`;
    if (have.has(key)) return;
    have.add(key);
    out.push({
      payroll_input_id: payrollInputId,
      line_type: lineType,
      code,
      quantity: qty,
      unit,
    });
  };

  for (const row of args.timeAggregates) {
    push(row.employee_id, row.code, row.quantity, row.unit, "time");
  }
  for (const row of args.absenceAggregates) {
    push(row.employee_id, row.code, row.quantity, row.unit, "absence");
  }
  return out;
}

