import type { SupabaseClient } from "@supabase/supabase-js";
import {
  BVA_NULL_EMPLOYEE_KEY,
  BVA_NULL_PROJECT_KEY,
  BVA_NULL_VENDOR_KEY,
  loadActualFamiliesDimensionalContext,
  type ProjectEmployeeCurrencyMinor,
  type ProjectVendorCurrencyMinor,
} from "@/lib/finance/budget-vs-actual-dimensional-loaders";
import type { BudgetVsActualFilters } from "@/lib/finance/budget-vs-actual-service";

export type ActualFamiliesProjectOption = {
  id: string;
  code: string | null;
  name: string | null;
};

export type ActualFamiliesDetailRow = {
  row_key: string;
  project_id: string | null;
  project_label: string;
  vendor_id: string | null;
  vendor_label: string;
  employee_id: string | null;
  employee_label: string;
  currency_code: string;
  plan_minor: bigint;
  plan_revenue_note: string | null;
  plan_expense_note: string | null;
  invoice_issued_actual_minor: bigint;
  invoice_pipeline_minor: bigint;
  cash_payment_actual_minor: bigint;
  vendor_ap_cost_actual_minor: bigint;
  employee_payment_run_actual_minor: bigint;
  group_row_span: number;
  show_group_cells: boolean;
};

type LabelContext = {
  noVendor: string;
  noEmployee: string;
  noProject: string;
};

function projectLabelFromOption(p: ActualFamiliesProjectOption): string {
  return [p.code, p.name].filter(Boolean).join(" · ") || p.id;
}

function projectLabelForKey(
  projectKey: string,
  projects: ActualFamiliesProjectOption[],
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

function collectProjectKeys(
  ctx: NonNullable<Awaited<ReturnType<typeof loadActualFamiliesDimensionalContext>>>,
): string[] {
  const keys = new Set<string>();
  for (const k of ctx.planByProject.keys()) keys.add(k);
  for (const k of ctx.invoiceByProject.keys()) keys.add(k);
  for (const k of ctx.pipelineByProject.keys()) keys.add(k);
  for (const k of ctx.cashByProject.keys()) keys.add(k);
  for (const k of ctx.vendorApByProject.keys()) keys.add(k);
  for (const k of ctx.feprByProject.keys()) keys.add(k);
  return [...keys];
}

function currenciesForProject(
  pk: string,
  ctx: NonNullable<Awaited<ReturnType<typeof loadActualFamiliesDimensionalContext>>>,
): string[] {
  const cur = new Set<string>();
  const add = (m: Map<string, bigint> | undefined) => {
    if (!m) return;
    for (const c of m.keys()) cur.add(c);
  };
  add(ctx.planByProject.get(pk));
  add(ctx.invoiceByProject.get(pk));
  add(ctx.pipelineByProject.get(pk));
  add(ctx.cashByProject.get(pk));

  const vendorInner = ctx.vendorApByProject.get(pk);
  if (vendorInner) {
    for (const curMap of vendorInner.values()) {
      for (const c of curMap.keys()) cur.add(c);
    }
  }
  const empInner = ctx.feprByProject.get(pk);
  if (empInner) {
    for (const curMap of empInner.values()) {
      for (const c of curMap.keys()) cur.add(c);
    }
  }
  return [...cur].sort();
}

function rowHasData(r: {
  plan_minor: bigint;
  invoice_issued_actual_minor: bigint;
  invoice_pipeline_minor: bigint;
  cash_payment_actual_minor: bigint;
  vendor_ap_cost_actual_minor: bigint;
  employee_payment_run_actual_minor: bigint;
}): boolean {
  return (
    r.plan_minor !== BigInt(0) ||
    r.invoice_issued_actual_minor !== BigInt(0) ||
    r.invoice_pipeline_minor !== BigInt(0) ||
    r.cash_payment_actual_minor !== BigInt(0) ||
    r.vendor_ap_cost_actual_minor !== BigInt(0) ||
    r.employee_payment_run_actual_minor !== BigInt(0)
  );
}

function feprTotal(
  feprByProject: ProjectEmployeeCurrencyMinor,
  pk: string,
  currency: string,
): bigint {
  const byEmp = feprByProject.get(pk);
  if (!byEmp) return BigInt(0);
  let sum = BigInt(0);
  for (const curMap of byEmp.values()) {
    sum += curMap.get(currency) ?? BigInt(0);
  }
  return sum;
}

export async function loadActualFamiliesDetailRows(
  supabase: SupabaseClient,
  filters: BudgetVsActualFilters,
  projects: ActualFamiliesProjectOption[],
  labels: {
    noVendor?: string;
    noEmployee?: string;
    noProject?: string;
  },
  vendorLabelMap: Map<string, string> = new Map(),
  employeeLabelMap: Map<string, string> = new Map(),
): Promise<ActualFamiliesDetailRow[]> {
  const labelCtx: LabelContext = {
    noVendor: labels.noVendor ?? "—",
    noEmployee: labels.noEmployee ?? "—",
    noProject: labels.noProject ?? "—",
  };

  const ctx = await loadActualFamiliesDimensionalContext(supabase, filters);
  if (!ctx) return [];

  const projectKeys = collectProjectKeys(ctx).sort((a, b) => {
    const la = projectLabelForKey(a, projects, labelCtx.noProject).label;
    const lb = projectLabelForKey(b, projects, labelCtx.noProject).label;
    return la.localeCompare(lb, undefined, { sensitivity: "base" });
  });

  const out: ActualFamiliesDetailRow[] = [];

  for (const pk of projectKeys) {
    const { id: projectId, label: projectLabel } = projectLabelForKey(
      pk,
      projects,
      labelCtx.noProject,
    );

    for (const currency of currenciesForProject(pk, ctx)) {
      const plan_minor = ctx.planByProject.get(pk)?.get(currency) ?? BigInt(0);
      const plan_revenue_note =
        ctx.planRevenueNotesByProject.get(pk)?.get(currency) ?? null;
      const plan_expense_note =
        ctx.planExpenseNotesByProject.get(pk)?.get(currency) ?? null;
      const invoice_issued_actual_minor =
        ctx.invoiceByProject.get(pk)?.get(currency) ?? BigInt(0);
      const invoice_pipeline_minor = ctx.pipelineByProject.get(pk)?.get(currency) ?? BigInt(0);
      const cash_payment_actual_minor = ctx.cashByProject.get(pk)?.get(currency) ?? BigInt(0);
      const fepr_total = feprTotal(ctx.feprByProject, pk, currency);

      const vendorInner = ctx.vendorApByProject.get(pk);
      const vendorEntries: { vendorKey: string; ap: bigint }[] = [];
      if (vendorInner) {
        for (const [vk, curMap] of vendorInner.entries()) {
          const ap = curMap.get(currency) ?? BigInt(0);
          if (ap !== BigInt(0)) vendorEntries.push({ vendorKey: vk, ap });
        }
      }
      vendorEntries.sort((a, b) => {
        const la =
          a.vendorKey === BVA_NULL_VENDOR_KEY
            ? labelCtx.noVendor
            : vendorLabelMap.get(a.vendorKey) ?? a.vendorKey;
        const lb =
          b.vendorKey === BVA_NULL_VENDOR_KEY
            ? labelCtx.noVendor
            : vendorLabelMap.get(b.vendorKey) ?? b.vendorKey;
        return la.localeCompare(lb, undefined, { sensitivity: "base" });
      });

      const empInner = ctx.feprByProject.get(pk);
      const empEntries: { empKey: string; fepr: bigint }[] = [];
      if (vendorEntries.length === 0 && empInner) {
        for (const [ek, curMap] of empInner.entries()) {
          const fepr = curMap.get(currency) ?? BigInt(0);
          if (fepr !== BigInt(0)) empEntries.push({ empKey: ek, fepr });
        }
        empEntries.sort((a, b) => {
          const la =
            a.empKey === BVA_NULL_EMPLOYEE_KEY
              ? labelCtx.noEmployee
              : employeeLabelMap.get(a.empKey) ?? a.empKey;
          const lb =
            b.empKey === BVA_NULL_EMPLOYEE_KEY
              ? labelCtx.noEmployee
              : employeeLabelMap.get(b.empKey) ?? b.empKey;
          return la.localeCompare(lb, undefined, { sensitivity: "base" });
        });
      }

      type SubRow = {
        key: string;
        vendorKey: string;
        vendorAp: bigint;
        empKey: string;
        empFepr: bigint;
      };

      let subRows: SubRow[] = [];

      if (vendorEntries.length > 0) {
        subRows = vendorEntries.map((v) => ({
          key: `v:${v.vendorKey}`,
          vendorKey: v.vendorKey,
          vendorAp: v.ap,
          empKey: BVA_NULL_EMPLOYEE_KEY,
          empFepr: BigInt(0),
        }));
      } else if (empEntries.length > 0) {
        subRows = empEntries.map((e) => ({
          key: `e:${e.empKey}`,
          vendorKey: BVA_NULL_VENDOR_KEY,
          vendorAp: BigInt(0),
          empKey: e.empKey,
          empFepr: e.fepr,
        }));
      } else {
        const probe = {
          plan_minor,
          invoice_issued_actual_minor,
          invoice_pipeline_minor,
          cash_payment_actual_minor,
          vendor_ap_cost_actual_minor: BigInt(0),
          employee_payment_run_actual_minor: fepr_total,
        };
        if (!rowHasData(probe)) continue;
        subRows = [
          {
            key: "__single__",
            vendorKey: BVA_NULL_VENDOR_KEY,
            vendorAp: BigInt(0),
            empKey: BVA_NULL_EMPLOYEE_KEY,
            empFepr: fepr_total,
          },
        ];
      }

      const span = subRows.length;
      const groupFepr = vendorEntries.length > 0 ? fepr_total : BigInt(0);

      subRows.forEach((sub, idx) => {
        const vendorId =
          sub.vendorKey === BVA_NULL_VENDOR_KEY ? null : sub.vendorKey;
        const vendorLabel =
          sub.vendorKey === BVA_NULL_VENDOR_KEY
            ? labelCtx.noVendor
            : vendorLabelMap.get(sub.vendorKey) ?? sub.vendorKey;
        const employeeId =
          sub.empKey === BVA_NULL_EMPLOYEE_KEY ? null : sub.empKey;
        const employeeLabel =
          sub.empKey === BVA_NULL_EMPLOYEE_KEY
            ? labelCtx.noEmployee
            : employeeLabelMap.get(sub.empKey) ?? sub.empKey;

        const row = {
          row_key: `${pk}:${currency}:${sub.key}`,
          project_id: projectId,
          project_label: projectLabel,
          vendor_id: vendorId,
          vendor_label: vendorLabel,
          employee_id: employeeId,
          employee_label: employeeLabel,
          currency_code: currency,
          plan_minor,
          plan_revenue_note,
          plan_expense_note,
          invoice_issued_actual_minor,
          invoice_pipeline_minor,
          cash_payment_actual_minor,
          vendor_ap_cost_actual_minor: sub.vendorAp,
          employee_payment_run_actual_minor:
            vendorEntries.length > 0 ? groupFepr : sub.empFepr,
          group_row_span: span,
          show_group_cells: idx === 0,
        };

        if (!rowHasData(row)) return;
        out.push(row);
      });
    }
  }

  return out;
}
