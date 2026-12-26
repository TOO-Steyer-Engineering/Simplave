import type { SupabaseClient } from "@supabase/supabase-js";
import {
  BVA_NULL_EMPLOYEE_KEY,
  BVA_NULL_PROJECT_KEY,
  BVA_NULL_VENDOR_KEY,
  loadBvaDimensionalContext,
  type ProjectCurrencyMinor,
  type ProjectEmployeeCurrencyMinor,
  type ProjectVendorCurrencyMinor,
} from "@/lib/finance/budget-vs-actual-dimensional-loaders";
import type { BudgetVsActualFilters } from "@/lib/finance/budget-vs-actual-service";

export type BudgetVsActualProjectOption = {
  id: string;
  code: string | null;
  name: string | null;
};

export type BudgetVsActualDetailRow = {
  row_key: string;
  project_id: string | null;
  project_label: string;
  vendor_id: string | null;
  vendor_label: string;
  employee_id: string | null;
  employee_label: string;
  currency_code: string;
  plan_revenue_minor: bigint;
  plan_expense_minor: bigint;
  plan_revenue_note: string | null;
  plan_expense_note: string | null;
  actual_minor: bigint;
  pipeline_minor: bigint;
  cash_payment_minor: bigint;
  vendor_ap_cost_minor: bigint;
  variance_minor: bigint;
  variance_pct: number | null;
  /** rowspan für Projekt, Währung, Plan, Abweichung */
  group_row_span: number;
  show_group_cells: boolean;
};

type LabelContext = {
  allVendors: string;
  allEmployees: string;
  noVendor: string;
  noEmployee: string;
  noProject: string;
};

function projectLabelFromOption(p: BudgetVsActualProjectOption): string {
  return [p.code, p.name].filter(Boolean).join(" · ") || p.id;
}

function projectLabelForKey(
  projectKey: string,
  projects: BudgetVsActualProjectOption[],
  noProject: string,
): { id: string | null; label: string } {
  if (projectKey === BVA_NULL_PROJECT_KEY) {
    return { id: null, label: noProject };
  }
  const match = projects.find((p) => p.id === projectKey);
  return {
    id: projectKey,
    label: match ? projectLabelFromOption(match) : projectKey,
  };
}

function buildVariance(plan: bigint, actual: bigint) {
  const variance_minor = actual - plan;
  const variance_pct =
    plan !== BigInt(0) ? (Number(variance_minor) / Number(plan)) * 100 : null;
  return { variance_minor, variance_pct };
}

function planNotesForProjectCurrency(
  ctx: Pick<
    NonNullable<Awaited<ReturnType<typeof loadBvaDimensionalContext>>>,
    "planRevenueNotesByProject" | "planExpenseNotesByProject"
  >,
  projectKey: string,
  currency: string,
): { plan_revenue_note: string | null; plan_expense_note: string | null } {
  return {
    plan_revenue_note: ctx.planRevenueNotesByProject.get(projectKey)?.get(currency) ?? null,
    plan_expense_note: ctx.planExpenseNotesByProject.get(projectKey)?.get(currency) ?? null,
  };
}

function collectProjectKeys(
  planRevenueByProject: Map<string, ProjectCurrencyMinor>,
  planExpenseByProject: Map<string, ProjectCurrencyMinor>,
  actualByProject: Map<string, ProjectCurrencyMinor>,
  pipelineByProject: Map<string, ProjectCurrencyMinor>,
  cashByProject: Map<string, ProjectCurrencyMinor>,
  vendorApByProject: ProjectVendorCurrencyMinor,
  feprByProject: ProjectEmployeeCurrencyMinor,
): string[] {
  const keys = new Set<string>();
  for (const k of planRevenueByProject.keys()) keys.add(k);
  for (const k of planExpenseByProject.keys()) keys.add(k);
  for (const k of actualByProject.keys()) keys.add(k);
  for (const k of pipelineByProject.keys()) keys.add(k);
  for (const k of cashByProject.keys()) keys.add(k);
  for (const k of vendorApByProject.keys()) keys.add(k);
  for (const k of feprByProject.keys()) keys.add(k);
  return [...keys];
}

function vendorApTotalForProject(
  projectKey: string,
  currency: string,
  vendorApByProject: ProjectVendorCurrencyMinor,
): bigint {
  const inner = vendorApByProject.get(projectKey);
  if (!inner) return BigInt(0);
  let sum = BigInt(0);
  for (const curMap of inner.values()) {
    sum += curMap.get(currency) ?? BigInt(0);
  }
  return sum;
}

function currenciesForProject(
  projectKey: string,
  planRevenueByProject: Map<string, ProjectCurrencyMinor>,
  planExpenseByProject: Map<string, ProjectCurrencyMinor>,
  actualByProject: Map<string, ProjectCurrencyMinor>,
  pipelineByProject: Map<string, ProjectCurrencyMinor>,
  cashByProject: Map<string, ProjectCurrencyMinor>,
  vendorApByProject: ProjectVendorCurrencyMinor,
  feprByProject: ProjectEmployeeCurrencyMinor,
): string[] {
  const cur = new Set<string>();
  const addFrom = (m: ProjectCurrencyMinor | undefined) => {
    if (!m) return;
    for (const c of m.keys()) cur.add(c);
  };
  addFrom(planRevenueByProject.get(projectKey));
  addFrom(planExpenseByProject.get(projectKey));
  addFrom(actualByProject.get(projectKey));
  addFrom(pipelineByProject.get(projectKey));
  addFrom(cashByProject.get(projectKey));

  const vendorInner = vendorApByProject.get(projectKey);
  if (vendorInner) {
    for (const curMap of vendorInner.values()) {
      for (const c of curMap.keys()) cur.add(c);
    }
  }
  const empInner = feprByProject.get(projectKey);
  if (empInner) {
    for (const curMap of empInner.values()) {
      for (const c of curMap.keys()) cur.add(c);
    }
  }
  return [...cur].sort();
}

function rowHasData(
  planRevenue: bigint,
  planExpense: bigint,
  actual: bigint,
  pipeline: bigint,
  cash: bigint,
  vendorAp: bigint,
): boolean {
  return (
    planRevenue !== BigInt(0) ||
    planExpense !== BigInt(0) ||
    actual !== BigInt(0) ||
    pipeline !== BigInt(0) ||
    cash !== BigInt(0) ||
    vendorAp !== BigInt(0)
  );
}

function buildSimpleProjectRows(
  ctx: NonNullable<Awaited<ReturnType<typeof loadBvaDimensionalContext>>>,
  projects: BudgetVsActualProjectOption[],
  labels: LabelContext,
  vendorLabelMap: Map<string, string>,
  employeeLabelMap: Map<string, string>,
): BudgetVsActualDetailRow[] {
  const projectKeys = collectProjectKeys(
    ctx.planRevenueByProject,
    ctx.planExpenseByProject,
    ctx.actualByProject,
    ctx.pipelineByProject,
    ctx.cashByProject,
    ctx.vendorApByProject,
    ctx.feprByProject,
  );

  const sortedProjectKeys = [...projectKeys].sort((a, b) => {
    const la = projectLabelForKey(a, projects, labels.noProject).label;
    const lb = projectLabelForKey(b, projects, labels.noProject).label;
    return la.localeCompare(lb, undefined, { sensitivity: "base" });
  });

  const out: BudgetVsActualDetailRow[] = [];

  for (const pk of sortedProjectKeys) {
    const { id: projectId, label: projectLabel } = projectLabelForKey(pk, projects, labels.noProject);
    const currencies = currenciesForProject(
      pk,
      ctx.planRevenueByProject,
    ctx.planExpenseByProject,
      ctx.actualByProject,
      ctx.pipelineByProject,
      ctx.cashByProject,
      ctx.vendorApByProject,
      ctx.feprByProject,
    );

    for (const currency of currencies) {
      const plan_revenue_minor =
        ctx.planRevenueByProject.get(pk)?.get(currency) ?? BigInt(0);
      const plan_expense_minor =
        ctx.planExpenseByProject.get(pk)?.get(currency) ?? BigInt(0);
      const actual_minor = ctx.actualByProject.get(pk)?.get(currency) ?? BigInt(0);
      const pipeline_minor = ctx.pipelineByProject.get(pk)?.get(currency) ?? BigInt(0);
      const cash_payment_minor = ctx.cashByProject.get(pk)?.get(currency) ?? BigInt(0);
      const vendor_ap_cost_minor = vendorApTotalForProject(pk, currency, ctx.vendorApByProject);
      if (
        !rowHasData(
          plan_revenue_minor,
          plan_expense_minor,
          actual_minor,
          pipeline_minor,
          cash_payment_minor,
          vendor_ap_cost_minor,
        )
      ) {
        continue;
      }

      const { variance_minor, variance_pct } = buildVariance(plan_revenue_minor, actual_minor);
      const planNotes = planNotesForProjectCurrency(ctx, pk, currency);
      out.push({
        row_key: `${pk}:${currency}`,
        project_id: projectId,
        project_label: projectLabel,
        vendor_id: null,
        vendor_label: labels.noVendor,
        employee_id: null,
        employee_label: labels.noEmployee,
        currency_code: currency,
        plan_revenue_minor,
        plan_expense_minor,
        ...planNotes,
        actual_minor,
        pipeline_minor,
        cash_payment_minor,
        vendor_ap_cost_minor,
        variance_minor,
        variance_pct,
        group_row_span: 1,
        show_group_cells: true,
      });
    }
  }

  return out;
}

function buildVendorFanOutRows(
  ctx: NonNullable<Awaited<ReturnType<typeof loadBvaDimensionalContext>>>,
  projects: BudgetVsActualProjectOption[],
  labels: LabelContext,
  vendorLabelMap: Map<string, string>,
): BudgetVsActualDetailRow[] {
  const projectKeys = collectProjectKeys(
    ctx.planRevenueByProject,
    ctx.planExpenseByProject,
    ctx.actualByProject,
    ctx.pipelineByProject,
    ctx.cashByProject,
    ctx.vendorApByProject,
    ctx.feprByProject,
  );

  const sortedProjectKeys = [...projectKeys].sort((a, b) => {
    const la = projectLabelForKey(a, projects, labels.noProject).label;
    const lb = projectLabelForKey(b, projects, labels.noProject).label;
    return la.localeCompare(lb, undefined, { sensitivity: "base" });
  });

  const out: BudgetVsActualDetailRow[] = [];

  for (const pk of sortedProjectKeys) {
    const { id: projectId, label: projectLabel } = projectLabelForKey(pk, projects, labels.noProject);
    const currencies = currenciesForProject(
      pk,
      ctx.planRevenueByProject,
    ctx.planExpenseByProject,
      ctx.actualByProject,
      ctx.pipelineByProject,
      ctx.cashByProject,
      ctx.vendorApByProject,
      ctx.feprByProject,
    );

    for (const currency of currencies) {
      const plan_revenue_minor =
        ctx.planRevenueByProject.get(pk)?.get(currency) ?? BigInt(0);
      const plan_expense_minor =
        ctx.planExpenseByProject.get(pk)?.get(currency) ?? BigInt(0);
      const vendorInner = ctx.vendorApByProject.get(pk);
      const vendorEntries: { vendorKey: string; actual: bigint }[] = [];

      if (vendorInner) {
        for (const [vk, curMap] of vendorInner.entries()) {
          const actual = curMap.get(currency) ?? BigInt(0);
          if (actual !== BigInt(0)) {
            vendorEntries.push({ vendorKey: vk, actual });
          }
        }
      }

      vendorEntries.sort((a, b) => {
        const la =
          a.vendorKey === BVA_NULL_VENDOR_KEY
            ? labels.noVendor
            : vendorLabelMap.get(a.vendorKey) ?? a.vendorKey;
        const lb =
          b.vendorKey === BVA_NULL_VENDOR_KEY
            ? labels.noVendor
            : vendorLabelMap.get(b.vendorKey) ?? b.vendorKey;
        return la.localeCompare(lb, undefined, { sensitivity: "base" });
      });

      const totalActual = vendorEntries.reduce((s, e) => s + e.actual, BigInt(0));
      if (
        !rowHasData(
          plan_revenue_minor,
          plan_expense_minor,
          totalActual,
          BigInt(0),
          BigInt(0),
          BigInt(0),
        ) &&
        vendorEntries.length === 0
      ) {
        continue;
      }

      const subRows =
        vendorEntries.length > 0
          ? vendorEntries
          : [{ vendorKey: BVA_NULL_VENDOR_KEY, actual: BigInt(0) }];

      const { variance_minor, variance_pct } = buildVariance(plan_expense_minor, totalActual);
      const span = subRows.length;
      const planNotes = planNotesForProjectCurrency(ctx, pk, currency);

      subRows.forEach((entry, idx) => {
        const vendorId =
          entry.vendorKey === BVA_NULL_VENDOR_KEY ? null : entry.vendorKey;
        const vendorLabel =
          entry.vendorKey === BVA_NULL_VENDOR_KEY
            ? labels.noVendor
            : vendorLabelMap.get(entry.vendorKey) ?? entry.vendorKey;

        out.push({
          row_key: `${pk}:${currency}:${entry.vendorKey}`,
          project_id: projectId,
          project_label: projectLabel,
          vendor_id: vendorId,
          vendor_label: vendorLabel,
          employee_id: null,
          employee_label: labels.noEmployee,
          currency_code: currency,
          plan_revenue_minor,
          plan_expense_minor,
          ...planNotes,
          actual_minor: entry.actual,
          pipeline_minor: BigInt(0),
          cash_payment_minor: BigInt(0),
          vendor_ap_cost_minor: entry.actual,
          variance_minor,
          variance_pct,
          group_row_span: span,
          show_group_cells: idx === 0,
        });
      });
    }
  }

  return out;
}

function buildEmployeeFanOutRows(
  ctx: NonNullable<Awaited<ReturnType<typeof loadBvaDimensionalContext>>>,
  projects: BudgetVsActualProjectOption[],
  labels: LabelContext,
  employeeLabelMap: Map<string, string>,
): BudgetVsActualDetailRow[] {
  const projectKeys = collectProjectKeys(
    ctx.planRevenueByProject,
    ctx.planExpenseByProject,
    ctx.actualByProject,
    ctx.pipelineByProject,
    ctx.cashByProject,
    ctx.vendorApByProject,
    ctx.feprByProject,
  );

  const sortedProjectKeys = [...projectKeys].sort((a, b) => {
    const la = projectLabelForKey(a, projects, labels.noProject).label;
    const lb = projectLabelForKey(b, projects, labels.noProject).label;
    return la.localeCompare(lb, undefined, { sensitivity: "base" });
  });

  const out: BudgetVsActualDetailRow[] = [];

  for (const pk of sortedProjectKeys) {
    const { id: projectId, label: projectLabel } = projectLabelForKey(pk, projects, labels.noProject);
    const currencies = currenciesForProject(
      pk,
      ctx.planRevenueByProject,
    ctx.planExpenseByProject,
      ctx.actualByProject,
      ctx.pipelineByProject,
      ctx.cashByProject,
      ctx.vendorApByProject,
      ctx.feprByProject,
    );

    for (const currency of currencies) {
      const plan_revenue_minor =
        ctx.planRevenueByProject.get(pk)?.get(currency) ?? BigInt(0);
      const plan_expense_minor =
        ctx.planExpenseByProject.get(pk)?.get(currency) ?? BigInt(0);
      const empInner = ctx.feprByProject.get(pk);
      const empEntries: { empKey: string; actual: bigint }[] = [];

      if (empInner) {
        for (const [ek, curMap] of empInner.entries()) {
          const actual = curMap.get(currency) ?? BigInt(0);
          if (actual !== BigInt(0)) {
            empEntries.push({ empKey: ek, actual });
          }
        }
      }

      empEntries.sort((a, b) => {
        const la =
          a.empKey === BVA_NULL_EMPLOYEE_KEY
            ? labels.noEmployee
            : employeeLabelMap.get(a.empKey) ?? a.empKey;
        const lb =
          b.empKey === BVA_NULL_EMPLOYEE_KEY
            ? labels.noEmployee
            : employeeLabelMap.get(b.empKey) ?? b.empKey;
        return la.localeCompare(lb, undefined, { sensitivity: "base" });
      });

      const totalActual = empEntries.reduce((s, e) => s + e.actual, BigInt(0));
      if (
        !rowHasData(
          plan_revenue_minor,
          plan_expense_minor,
          totalActual,
          BigInt(0),
          BigInt(0),
          BigInt(0),
        ) &&
        empEntries.length === 0
      ) {
        continue;
      }

      const subRows =
        empEntries.length > 0
          ? empEntries
          : [{ empKey: BVA_NULL_EMPLOYEE_KEY, actual: BigInt(0) }];

      const { variance_minor, variance_pct } = buildVariance(plan_expense_minor, totalActual);
      const span = subRows.length;
      const planNotes = planNotesForProjectCurrency(ctx, pk, currency);

      subRows.forEach((entry, idx) => {
        const employeeId =
          entry.empKey === BVA_NULL_EMPLOYEE_KEY ? null : entry.empKey;
        const employeeLabel =
          entry.empKey === BVA_NULL_EMPLOYEE_KEY
            ? labels.noEmployee
            : employeeLabelMap.get(entry.empKey) ?? entry.empKey;

        out.push({
          row_key: `${pk}:${currency}:${entry.empKey}`,
          project_id: projectId,
          project_label: projectLabel,
          vendor_id: null,
          vendor_label: labels.noVendor,
          employee_id: employeeId,
          employee_label: employeeLabel,
          currency_code: currency,
          plan_revenue_minor,
          plan_expense_minor,
          ...planNotes,
          actual_minor: entry.actual,
          pipeline_minor: BigInt(0),
          cash_payment_minor: BigInt(0),
          vendor_ap_cost_minor: BigInt(0),
          variance_minor,
          variance_pct,
          group_row_span: span,
          show_group_cells: idx === 0,
        });
      });
    }
  }

  return out;
}

/** Detailzeilen: je Projekt (Filter schränkt ein), Lieferanten/Mitarbeitende untereinander, Plan mit rowspan. */
export async function loadBudgetVsActualDetailRows(
  supabase: SupabaseClient,
  filters: BudgetVsActualFilters,
  projects: BudgetVsActualProjectOption[],
  labels: {
    allVendors: string;
    allEmployees: string;
    noVendor?: string;
    noEmployee?: string;
    noProject?: string;
  },
  vendorLabelMap: Map<string, string> = new Map(),
  employeeLabelMap: Map<string, string> = new Map(),
): Promise<BudgetVsActualDetailRow[]> {
  const labelCtx: LabelContext = {
    allVendors: labels.allVendors,
    allEmployees: labels.allEmployees,
    noVendor: labels.noVendor ?? "—",
    noEmployee: labels.noEmployee ?? "—",
    noProject: labels.noProject ?? "—",
  };

  const ctx = await loadBvaDimensionalContext(supabase, filters);
  if (!ctx) return [];

  if (ctx.actualMode === "vendor_ap_cost") {
    return buildVendorFanOutRows(ctx, projects, labelCtx, vendorLabelMap);
  }
  if (ctx.actualMode === "employee_payment_run") {
    return buildEmployeeFanOutRows(ctx, projects, labelCtx, employeeLabelMap);
  }
  return buildSimpleProjectRows(ctx, projects, labelCtx, vendorLabelMap, employeeLabelMap);
}
