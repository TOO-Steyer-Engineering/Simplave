import type { SupabaseClient } from "@supabase/supabase-js";
import { loadProjectHoursRows } from "@/lib/projects/project-hours-daily";
import { isWidgetAllowed, filterAllowed } from "@/lib/dashboard/widget-access";
import { loadProjectsHubDashboardKpis } from "@/lib/projects/projects-dashboard-hub-kpis";
import { getFinanceOverviewAggregates } from "@/lib/finance/finance-overview-aggregates";
import {
  getAccountsPayableAggregates,
  getAccountsPayableAgingSummary,
} from "@/lib/finance/accounts-payable-service";
import { countDocumentAttachmentBlockers } from "@/lib/dashboard/document-attachment-blocker-count";
import { employeeDepartmentNameEmbed } from "@/lib/hr/employee-select-embeds";
import {
  getReceivablesStatusSummary,
  getAgingBuckets,
  getDunningEligibleSummary,
} from "@/lib/finance/open-items-service";
import type {
  MetricDefinition,
  MetricData,
  MetricSegment,
  MetricLoadContext,
} from "./metric-types";
import {
  aggregateHoursByProject,
  currentIsoWeekRange,
  type ProjectRow,
  type TimeEntryRow,
} from "@/lib/dashboard/aggregations/capacity";
import { upcomingRange } from "@/lib/dashboard/aggregations/date-horizon";
import {
  aggregateDealsByStage,
  type PipelineDealRow,
  type PipelineStageRow,
} from "@/lib/dashboard/aggregations/sales-pipeline";
import { apAgingToSegments, type ApAgingSummaryRow } from "@/lib/dashboard/aggregations/ap-cashflow";

const PROJECTS_PERMS = ["projects.read", "projects.write", "projects.manage"];
const FINANCE_PERMS = ["finance.read", "finance.write", "finance.manage"];
const HR_PERMS = ["hr.read", "hr.write", "hr.manage"];
const CRM_PERMS = ["crm.read", "crm.write", "crm.manage"];

/*
 * Übersicht-Dashboard: bewusst gedämpfte Segmentfarben (leichter fürs Auge).
 * Jeder Ton = Basisfarbe (Tailwind-500) zu 66 % + 34 % Neutralgrau #7d828a –
 * dieselbe Mischformel wie die gescopten --chart-* Tokens in globals.css.
 * Farbcode-Zuordnung (Status/Kategorie) bleibt identisch, nur weniger satt.
 */
const PROJECT_STATUS_ORDER = ["ACTIVE", "COMPLETED", "ON_HOLD", "CANCELLED", "ARCHIVED"] as const;
const PROJECT_STATUS_COLORS: Record<string, string> = {
  ACTIVE: "#5182d1",
  COMPLETED: "#35a684",
  ON_HOLD: "#cc9436",
  CANCELLED: "#c8595c",
  ARCHIVED: "#6d798b",
};

const AR_STATUS_COLORS: Record<string, string> = {
  open: "#5182d1",
  partial: "#cc9436",
  overdue: "#c8595c",
};

const AGING_COLORS: Record<string, string> = {
  current: "#35a684",
  "1_30": "#5182d1",
  "31_60": "#cc9436",
  "61_90": "#cf783d",
  "90_plus": "#c8595c",
};

const PRESENCE_COLORS = {
  present: "#35a684",
  vacation: "#cc9436",
  special: "#8669d1",
  unpaid: "#6d798b",
  other: "#c8595c",
} as const;

const DEPARTMENT_PALETTE = [
  "#5182d1",
  "#35a684",
  "#cc9436",
  "#8669d1",
  "#c8595c",
  "#2ea4bb",
  "#c65c94",
  "#82b33d",
  "#cf783d",
  "#6d798b",
];

async function safeCount(
  query: PromiseLike<{ count: number | null; error: unknown }>
): Promise<number> {
  try {
    const { count, error } = await query;
    return error ? 0 : count ?? 0;
  } catch {
    return 0;
  }
}

function scalar(value: number): MetricData {
  return { kind: "scalar", value };
}

// ---------------------------------------------------------------------------
// Projekte
// ---------------------------------------------------------------------------

async function loadProjectStatusBreakdown(ctx: MetricLoadContext): Promise<MetricData> {
  const { supabase, tenantId, t } = ctx;
  let rows: { status: string | null; is_active: boolean | null }[] = [];
  try {
    const { data, error } = await supabase
      .from("projects")
      .select("status, is_active")
      .eq("tenant_id", tenantId)
      .limit(5000);
    if (!error) rows = (data ?? []) as typeof rows;
  } catch {
    rows = [];
  }

  const counts = new Map<string, number>();
  for (const row of rows) {
    const raw = (row.status ?? "").trim().toUpperCase();
    const bucket = raw || (row.is_active === false ? "ARCHIVED" : "ACTIVE");
    counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
  }

  const labelFor = (bucket: string): string => {
    switch (bucket) {
      case "ACTIVE":
        return t("dashboard.overview.projectStatus.active");
      case "COMPLETED":
        return t("dashboard.overview.projectStatus.completed");
      case "ON_HOLD":
        return t("dashboard.overview.projectStatus.onHold");
      case "CANCELLED":
        return t("dashboard.overview.projectStatus.cancelled");
      case "ARCHIVED":
        return t("dashboard.overview.projectStatus.archived");
      default:
        return bucket;
    }
  };

  const orderedKeys = [
    ...PROJECT_STATUS_ORDER.filter((k) => counts.has(k)),
    ...[...counts.keys()].filter((k) => !PROJECT_STATUS_ORDER.includes(k as never)).sort(),
  ];

  const segments: MetricSegment[] = orderedKeys.map((k) => ({
    label: labelFor(k),
    value: counts.get(k) ?? 0,
    color: PROJECT_STATUS_COLORS[k],
  }));

  return { kind: "breakdown", segments };
}

async function loadCapacityByProject(ctx: MetricLoadContext): Promise<MetricData> {
  const { supabase, tenantId } = ctx;
  const { start, end } = currentIsoWeekRange();
  const [entriesRes, projectsRes] = await Promise.all([
    loadProjectHoursRows(supabase, { tenantId, from: start, to: end }),
    supabase.from("projects").select("id, name").eq("tenant_id", tenantId),
  ]);
  const segments = aggregateHoursByProject(
    entriesRes as TimeEntryRow[],
    (projectsRes.data ?? []) as ProjectRow[]
  );
  return { kind: "breakdown", segments };
}

async function loadUpcomingMilestones({ supabase, tenantId }: MetricLoadContext): Promise<MetricData> {
  const { start, end } = upcomingRange(new Date(), 14);
  return scalar(
    await safeCount(
      supabase
        .from("project_milestones")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .is("completed_at", null)
        .not("due_date", "is", null)
        .gte("due_date", start)
        .lte("due_date", end)
    )
  );
}

// ---------------------------------------------------------------------------
// CRM & Vertrieb
// ---------------------------------------------------------------------------

async function loadPipelineByStage(ctx: MetricLoadContext): Promise<MetricData> {
  const { supabase, tenantId } = ctx;
  const [dealsRes, stagesRes] = await Promise.all([
    supabase
      .schema("crm")
      .from("opportunities")
      .select("stage_id")
      .eq("tenant_id", tenantId)
      .eq("status", "open"),
    supabase
      .schema("crm")
      .from("pipeline_stages")
      .select("id, label, sort_order")
      .eq("tenant_id", tenantId),
  ]);
  const segments = aggregateDealsByStage(
    (dealsRes.data ?? []) as PipelineDealRow[],
    (stagesRes.data ?? []) as PipelineStageRow[]
  );
  return { kind: "breakdown", segments };
}

// ---------------------------------------------------------------------------
// Finanzen
// ---------------------------------------------------------------------------

async function loadArStatusBreakdown(ctx: MetricLoadContext): Promise<MetricData> {
  const { supabase, tenantId, t } = ctx;
  const rows = await getReceivablesStatusSummary(supabase, tenantId).catch(() => []);
  const labelFor: Record<string, string> = {
    open: t("dashboard.metrics.seg.arStatus.open"),
    partial: t("dashboard.metrics.seg.arStatus.partial"),
    overdue: t("dashboard.metrics.seg.arStatus.overdue"),
  };
  const segments: MetricSegment[] = rows.map((r) => ({
    label: labelFor[r.status] ?? r.status,
    value: r.count,
    color: AR_STATUS_COLORS[r.status],
  }));
  return { kind: "breakdown", segments };
}

async function loadAgingBreakdown(ctx: MetricLoadContext): Promise<MetricData> {
  const { supabase, tenantId, t } = ctx;
  const rows = await getAgingBuckets(supabase, tenantId).catch(() => []);
  const labelFor: Record<string, string> = {
    current: t("dashboard.metrics.seg.aging.current"),
    "1_30": t("dashboard.metrics.seg.aging.d1_30"),
    "31_60": t("dashboard.metrics.seg.aging.d31_60"),
    "61_90": t("dashboard.metrics.seg.aging.d61_90"),
    "90_plus": t("dashboard.metrics.seg.aging.d90_plus"),
  };
  const segments: MetricSegment[] = rows.map((r) => ({
    label: labelFor[r.bucket] ?? r.bucket,
    value: r.count,
    color: AGING_COLORS[r.bucket],
  }));
  return { kind: "breakdown", segments };
}

async function loadApAgingBreakdown(ctx: MetricLoadContext): Promise<MetricData> {
  const { supabase, tenantId, t } = ctx;
  const today = new Date().toISOString().slice(0, 10);
  const summary = await getAccountsPayableAgingSummary(supabase, tenantId, {
    evaluationDate: today,
  }).catch(() => [] as ApAgingSummaryRow[]);
  const labelFor: Record<string, string> = {
    current: t("dashboard.metrics.seg.aging.current"),
    "1_30": t("dashboard.metrics.seg.aging.d1_30"),
    "31_60": t("dashboard.metrics.seg.aging.d31_60"),
    "61_90": t("dashboard.metrics.seg.aging.d61_90"),
    "90_plus": t("dashboard.metrics.seg.aging.d90_plus"),
  };
  const segments = apAgingToSegments(
    summary as ApAgingSummaryRow[],
    (b) => labelFor[b] ?? b,
    (b) => AGING_COLORS[b],
  );
  return { kind: "breakdown", segments };
}

async function loadPaymentsMonthlyTimeseries(ctx: MetricLoadContext): Promise<MetricData> {
  const { supabase, tenantId } = ctx;
  const now = new Date();
  const months: { key: string; label: string }[] = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const label = `${String(d.getUTCMonth() + 1).padStart(2, "0")}/${String(d.getUTCFullYear()).slice(2)}`;
    months.push({ key, label });
  }
  const fromDate = `${months[0].key}-01`;

  let rows: { paid_at: string | null }[] = [];
  try {
    const { data, error } = await supabase
      .from("finance_payments")
      .select("paid_at")
      .eq("tenant_id", tenantId)
      .eq("status", "succeeded")
      .gte("paid_at", fromDate)
      .limit(5000);
    if (!error) rows = (data ?? []) as typeof rows;
  } catch {
    rows = [];
  }

  const byMonth = new Map<string, number>();
  for (const m of months) byMonth.set(m.key, 0);
  for (const row of rows) {
    if (!row.paid_at) continue;
    const key = row.paid_at.slice(0, 7);
    if (byMonth.has(key)) byMonth.set(key, (byMonth.get(key) ?? 0) + 1);
  }

  return {
    kind: "timeseries",
    points: months.map((m) => ({ label: m.label, value: byMonth.get(m.key) ?? 0 })),
  };
}

// ---------------------------------------------------------------------------
// Personal
// ---------------------------------------------------------------------------

type LeaveRow = {
  employee_id: string | null;
  hr_core_leave_types: { category: string | null } | { category: string | null }[] | null;
};

function leaveCategory(row: LeaveRow): string {
  const lt = row.hr_core_leave_types;
  const cat = Array.isArray(lt) ? lt[0]?.category : lt?.category;
  return (cat ?? "").trim().toUpperCase();
}

async function loadPresenceBreakdown(ctx: MetricLoadContext): Promise<MetricData> {
  const { supabase, t } = ctx;
  const today = new Date().toISOString().slice(0, 10);

  const [activeEmployees, leaveRows] = await Promise.all([
    safeCount(
      supabase.from("hr_core_employees").select("id", { count: "exact", head: true }).eq("is_active", true)
    ),
    (async () => {
      try {
        const { data, error } = await supabase
          .from("hr_core_leave_requests")
          .select("employee_id, hr_core_leave_types(category)")
          .eq("status", "APPROVED")
          .lte("start_date", today)
          .gte("end_date", today)
          .limit(2000);
        if (error) return [] as LeaveRow[];
        return (data ?? []) as LeaveRow[];
      } catch {
        return [] as LeaveRow[];
      }
    })(),
  ]);

  const seen = new Set<string>();
  const byCategory = { vacation: 0, special: 0, unpaid: 0, other: 0 };
  for (const row of leaveRows) {
    const empId = row.employee_id;
    if (!empId || seen.has(empId)) continue;
    seen.add(empId);
    switch (leaveCategory(row)) {
      case "PAID":
        byCategory.vacation += 1;
        break;
      case "SPECIAL":
        byCategory.special += 1;
        break;
      case "UNPAID":
        byCategory.unpaid += 1;
        break;
      default:
        byCategory.other += 1;
    }
  }
  const present = Math.max(0, activeEmployees - seen.size);

  const segments: MetricSegment[] = [
    { label: t("dashboard.overview.hr.present"), value: present, color: PRESENCE_COLORS.present },
    { label: t("dashboard.overview.hr.vacation"), value: byCategory.vacation, color: PRESENCE_COLORS.vacation },
    { label: t("dashboard.overview.hr.specialLeave"), value: byCategory.special, color: PRESENCE_COLORS.special },
    { label: t("dashboard.overview.hr.unpaidLeave"), value: byCategory.unpaid, color: PRESENCE_COLORS.unpaid },
    { label: t("dashboard.overview.hr.otherAbsence"), value: byCategory.other, color: PRESENCE_COLORS.other },
  ];
  return { kind: "breakdown", segments };
}

type DepartmentEmployeeRow = {
  departments: { name: string | null } | { name: string | null }[] | null;
};

function departmentName(row: DepartmentEmployeeRow): string | null {
  const d = row.departments;
  const name = Array.isArray(d) ? d[0]?.name : d?.name;
  return name ?? null;
}

async function loadHeadcountByDepartment(ctx: MetricLoadContext): Promise<MetricData> {
  const { supabase, t } = ctx;
  let rows: DepartmentEmployeeRow[] = [];
  try {
    const { data, error } = await supabase
      .from("hr_core_employees")
      .select(employeeDepartmentNameEmbed)
      .eq("is_active", true)
      .limit(5000);
    if (!error) rows = (data ?? []) as DepartmentEmployeeRow[];
  } catch {
    rows = [];
  }

  const counts = new Map<string, number>();
  const unassignedLabel = t("dashboard.metrics.seg.department.unassigned");
  for (const row of rows) {
    const name = departmentName(row) ?? unassignedLabel;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }

  const segments: MetricSegment[] = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([label, value], idx) => ({
      label,
      value,
      color: DEPARTMENT_PALETTE[idx % DEPARTMENT_PALETTE.length],
    }));
  return { kind: "breakdown", segments };
}

// ---------------------------------------------------------------------------
// Katalog
// ---------------------------------------------------------------------------

export const METRIC_CATALOG: MetricDefinition[] = [
  // Projekte
  {
    id: "projects.active",
    labelKey: "dashboard.metrics.projects.active",
    domain: "projects",
    permissions: PROJECTS_PERMS,
    kind: "scalar",
    defaultChart: "kpi",
    supportedCharts: ["kpi"],
    load: async ({ supabase, tenantId }) =>
      scalar(
        await safeCount(
          supabase
            .from("projects")
            .select("id", { count: "exact", head: true })
            .eq("tenant_id", tenantId)
            .eq("is_active", true)
        )
      ),
  },
  {
    id: "projects.total",
    labelKey: "dashboard.metrics.projects.total",
    domain: "projects",
    permissions: PROJECTS_PERMS,
    kind: "scalar",
    defaultChart: "kpi",
    supportedCharts: ["kpi"],
    load: async ({ supabase, tenantId }) =>
      scalar(
        await safeCount(
          supabase.from("projects").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId)
        )
      ),
  },
  {
    id: "projects.status",
    labelKey: "dashboard.metrics.projects.status",
    domain: "projects",
    permissions: PROJECTS_PERMS,
    kind: "breakdown",
    defaultChart: "pie",
    supportedCharts: ["pie", "bar", "column"],
    load: loadProjectStatusBreakdown,
  },
  {
    id: "projects.capacity",
    labelKey: "dashboard.metrics.projects.capacity",
    domain: "projects",
    permissions: PROJECTS_PERMS,
    kind: "breakdown",
    defaultChart: "column",
    supportedCharts: ["column", "bar", "pie"],
    load: loadCapacityByProject,
  },
  {
    id: "projects.overdueMilestones",
    labelKey: "dashboard.metrics.projects.overdueMilestones",
    domain: "projects",
    permissions: PROJECTS_PERMS,
    kind: "scalar",
    defaultChart: "kpi",
    supportedCharts: ["kpi"],
    load: async ({ supabase, tenantId }) => {
      const k = await loadProjectsHubDashboardKpis(supabase, tenantId).catch(() => ({
        overdueOpenMilestones: 0,
        pendingInvoiceApprovals: 0,
      }));
      return scalar(k.overdueOpenMilestones);
    },
  },
  {
    id: "projects.upcomingMilestones",
    labelKey: "dashboard.metrics.projects.upcomingMilestones",
    domain: "projects",
    permissions: PROJECTS_PERMS,
    kind: "scalar",
    defaultChart: "kpi",
    supportedCharts: ["kpi"],
    load: loadUpcomingMilestones,
  },
  {
    id: "projects.pendingApprovals",
    labelKey: "dashboard.metrics.projects.pendingApprovals",
    domain: "projects",
    permissions: PROJECTS_PERMS,
    kind: "scalar",
    defaultChart: "kpi",
    supportedCharts: ["kpi"],
    load: async ({ supabase, tenantId }) => {
      const k = await loadProjectsHubDashboardKpis(supabase, tenantId).catch(() => ({
        overdueOpenMilestones: 0,
        pendingInvoiceApprovals: 0,
      }));
      return scalar(k.pendingInvoiceApprovals);
    },
  },

  // CRM & Vertrieb
  {
    id: "crm.pipeline",
    labelKey: "dashboard.metrics.crm.pipeline",
    domain: "crm",
    permissions: CRM_PERMS,
    kind: "breakdown",
    defaultChart: "column",
    supportedCharts: ["column", "bar", "pie"],
    load: loadPipelineByStage,
  },

  // Finanzen
  {
    id: "finance.openInvoices",
    labelKey: "dashboard.metrics.finance.openInvoices",
    domain: "finance",
    permissions: FINANCE_PERMS,
    kind: "scalar",
    defaultChart: "kpi",
    supportedCharts: ["kpi"],
    load: async ({ supabase, tenantId }) => {
      const a = await getFinanceOverviewAggregates(supabase, tenantId);
      return scalar(a.invoices.openCount);
    },
  },
  {
    id: "finance.overdueInvoices",
    labelKey: "dashboard.metrics.finance.overdueInvoices",
    domain: "finance",
    permissions: FINANCE_PERMS,
    kind: "scalar",
    defaultChart: "kpi",
    supportedCharts: ["kpi"],
    load: async ({ supabase, tenantId }) => {
      const a = await getFinanceOverviewAggregates(supabase, tenantId);
      return scalar(a.invoices.overdueCount);
    },
  },
  {
    id: "finance.openDunning",
    labelKey: "dashboard.metrics.finance.openDunning",
    domain: "finance",
    permissions: FINANCE_PERMS,
    kind: "scalar",
    defaultChart: "kpi",
    supportedCharts: ["kpi"],
    load: async ({ supabase, tenantId }) => {
      const a = await getFinanceOverviewAggregates(supabase, tenantId);
      return scalar(a.dunning.openCount);
    },
  },
  {
    id: "finance.dunningEligible",
    labelKey: "dashboard.metrics.finance.dunningEligible",
    domain: "finance",
    permissions: FINANCE_PERMS,
    kind: "scalar",
    defaultChart: "kpi",
    supportedCharts: ["kpi"],
    load: async ({ supabase, tenantId }) => {
      const s = await getDunningEligibleSummary(supabase, tenantId).catch(() => ({ eligibleCount: 0 }));
      return scalar(s.eligibleCount);
    },
  },
  {
    id: "finance.paymentsLast30Days",
    labelKey: "dashboard.metrics.finance.paymentsLast30Days",
    domain: "finance",
    permissions: FINANCE_PERMS,
    kind: "scalar",
    defaultChart: "kpi",
    supportedCharts: ["kpi"],
    load: async ({ supabase, tenantId }) => {
      const a = await getFinanceOverviewAggregates(supabase, tenantId);
      return scalar(a.payments.countLast30Days);
    },
  },
  {
    id: "finance.arStatus",
    labelKey: "dashboard.metrics.finance.arStatus",
    domain: "finance",
    permissions: FINANCE_PERMS,
    kind: "breakdown",
    defaultChart: "pie",
    supportedCharts: ["pie", "bar", "column"],
    load: loadArStatusBreakdown,
  },
  {
    id: "finance.arAging",
    labelKey: "dashboard.metrics.finance.arAging",
    domain: "finance",
    permissions: FINANCE_PERMS,
    kind: "breakdown",
    defaultChart: "bar",
    supportedCharts: ["bar", "pie", "column"],
    load: loadAgingBreakdown,
  },
  {
    id: "finance.paymentsMonthly",
    labelKey: "dashboard.metrics.finance.paymentsMonthly",
    domain: "finance",
    permissions: FINANCE_PERMS,
    kind: "timeseries",
    defaultChart: "column",
    supportedCharts: ["column", "bar"],
    load: loadPaymentsMonthlyTimeseries,
  },
  {
    id: "finance.apOpenLiabilities",
    labelKey: "dashboard.metrics.finance.apOpenLiabilities",
    domain: "finance",
    permissions: FINANCE_PERMS,
    kind: "scalar",
    defaultChart: "kpi",
    supportedCharts: ["kpi"],
    load: async ({ supabase, tenantId }) => {
      const today = new Date().toISOString().slice(0, 10);
      const agg = await getAccountsPayableAggregates(supabase, tenantId, { evaluationDate: today }).catch(
        () => null
      );
      return scalar(agg?.openCount ?? 0);
    },
  },
  {
    id: "finance.apOverdueLiabilities",
    labelKey: "dashboard.metrics.finance.apOverdueLiabilities",
    domain: "finance",
    permissions: FINANCE_PERMS,
    kind: "scalar",
    defaultChart: "kpi",
    supportedCharts: ["kpi"],
    load: async ({ supabase, tenantId }) => {
      const today = new Date().toISOString().slice(0, 10);
      const agg = await getAccountsPayableAggregates(supabase, tenantId, { evaluationDate: today }).catch(
        () => null
      );
      return scalar(agg?.overdueCount ?? 0);
    },
  },
  {
    id: "finance.apAging",
    labelKey: "dashboard.metrics.finance.apAging",
    domain: "finance",
    permissions: FINANCE_PERMS,
    kind: "breakdown",
    defaultChart: "bar",
    supportedCharts: ["bar", "pie", "column"],
    load: loadApAgingBreakdown,
  },
  {
    id: "finance.documentAttachmentBlockers",
    labelKey: "dashboard.metrics.finance.documentAttachmentBlockers",
    domain: "finance",
    permissions: FINANCE_PERMS,
    kind: "scalar",
    defaultChart: "kpi",
    supportedCharts: ["kpi"],
    load: async ({ supabase, tenantId }) =>
      scalar(await countDocumentAttachmentBlockers(supabase, tenantId).catch(() => 0)),
  },

  // Personal
  {
    id: "hr.activeEmployees",
    labelKey: "dashboard.metrics.hr.activeEmployees",
    domain: "hr",
    permissions: HR_PERMS,
    kind: "scalar",
    defaultChart: "kpi",
    supportedCharts: ["kpi"],
    load: async ({ supabase }) =>
      scalar(
        await safeCount(
          supabase.from("hr_core_employees").select("id", { count: "exact", head: true }).eq("is_active", true)
        )
      ),
  },
  {
    id: "hr.openPayrollPeriods",
    labelKey: "dashboard.metrics.hr.openPayrollPeriods",
    domain: "hr",
    permissions: HR_PERMS,
    kind: "scalar",
    defaultChart: "kpi",
    supportedCharts: ["kpi"],
    load: async ({ supabase }) =>
      scalar(
        await safeCount(
          supabase.from("hr_core_pay_periods").select("id", { count: "exact", head: true }).eq("status", "OPEN")
        )
      ),
  },
  {
    id: "hr.presence",
    labelKey: "dashboard.metrics.hr.presence",
    domain: "hr",
    permissions: HR_PERMS,
    kind: "breakdown",
    defaultChart: "pie",
    supportedCharts: ["pie", "bar", "column"],
    load: loadPresenceBreakdown,
  },
  {
    id: "hr.headcountByDepartment",
    labelKey: "dashboard.metrics.hr.headcountByDepartment",
    domain: "hr",
    permissions: HR_PERMS,
    kind: "breakdown",
    defaultChart: "bar",
    supportedCharts: ["bar", "pie", "column"],
    load: loadHeadcountByDepartment,
  },
];

export function getMetricById(id: string): MetricDefinition | undefined {
  return METRIC_CATALOG.find((m) => m.id === id);
}

/** Berechtigungssicher: nur Metriken, für die der User die nötige Permission hat. */
export async function getAvailableMetrics(supabase: SupabaseClient): Promise<MetricDefinition[]> {
  const ctx = { supabase, tenantId: null, userId: null };
  return filterAllowed(ctx, METRIC_CATALOG);
}

/** Einzelne Metrik laden, nachdem das Permission-Gate geprüft wurde. */
export async function isMetricAllowed(supabase: SupabaseClient, metric: MetricDefinition): Promise<boolean> {
  return isWidgetAllowed({ supabase, tenantId: null, userId: null }, { permissions: metric.permissions });
}
