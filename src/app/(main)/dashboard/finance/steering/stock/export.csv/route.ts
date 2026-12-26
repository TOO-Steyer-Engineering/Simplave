import { createClient } from "@/lib/database/server";
import { requireAnyPermissionOr403 } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { parseApLiabilitiesSteeringQuery } from "@/lib/finance/ap-liabilities-steering-query";
import { parseReceivablesVsLiabilitiesPhase2Query } from "@/lib/finance/receivables-vs-liabilities-phase-2-query";
import { loadReceivablesVsLiabilitiesPhase2Data } from "@/lib/finance/receivables-vs-liabilities-phase-2-service";
import {
  buildRvlPhase2TableRows,
  type RvlAmountCell,
} from "@/lib/finance/rvl-phase-2-table-rows";
import {
  RVL_EMPTY_AMOUNT_LABEL,
  type RvlPhase2BrowseColumnId,
} from "@/lib/finance/rvl-phase-2-ui-patterns";
import { formatOpenAmountMinorAggregateForDisplay } from "@/lib/finance/finance-currency-aggregation";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { toCsv } from "@/lib/hr/employeeRegistry";
import {
  parseRvlPhase2TableViewParams,
  resolveRvlPhase2DisplayRows,
} from "@/lib/finance/rvl-phase-2-client-query";

function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v);
}

function formatAmountForExport(
  cell: RvlAmountCell,
  formatCurrency: (minor: number, code: string) => string,
): string {
  if (cell.kind === "empty") return RVL_EMPTY_AMOUNT_LABEL;
  if (cell.kind === "openAggregate") {
    return formatOpenAmountMinorAggregateForDisplay(
      cell.aggregate,
      formatCurrency,
      RVL_EMPTY_AMOUNT_LABEL,
    );
  }
  if (cell.minor === 0) return RVL_EMPTY_AMOUNT_LABEL;
  return formatCurrency(cell.minor, cell.currencyCode);
}

const COLUMN_LABEL_KEYS: Record<RvlPhase2BrowseColumnId, string> = {
  section: "finance.receivablesVsLiabilitiesPhase2.colSection",
  metric: "finance.receivablesVsLiabilitiesPhase2.colMetric",
  receivables: "finance.receivablesVsLiabilitiesPhase2.colReceivables",
  liabilities: "finance.receivablesVsLiabilitiesPhase2.colLiabilities",
  count: "finance.receivablesVsLiabilitiesPhase2.colCount",
};

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const forbidden = await requireAnyPermissionOr403(supabase, [
    "finance.read",
    "finance.write",
    "finance.manage",
  ]);
  if (forbidden) return forbidden;

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) return new Response("Forbidden: no tenant", { status: 403 });

  const { t } = await getServerTranslator();
  const { searchParams } = new URL(request.url);
  const excelDe = searchParams.get("format") === "excel-de";
  const rawParams = Object.fromEntries(searchParams.entries());
  const query = parseReceivablesVsLiabilitiesPhase2Query(rawParams);
  const tableView = parseRvlPhase2TableViewParams(rawParams);

  const regionalSettings = await loadEffectiveRegionalSettings(supabase, tenantId);
  const fmt = regionalFormatters(regionalSettings);
  const formatCurrency = (minor: number, code: string) => fmt.currency(minor, code);
  const displayCurrencyCode = regionalSettings.defaultCurrencyCode;

  const data = await loadReceivablesVsLiabilitiesPhase2Data(supabase, tenantId, query);

  const agingLabelsAp = {
    current: t("financeAccountsPayable.agingCurrent"),
    "1_30": t("financeAccountsPayable.aging1_30"),
    "31_60": t("financeAccountsPayable.aging31_60"),
    "61_90": t("financeAccountsPayable.aging61_90"),
    "90_plus": t("financeAccountsPayable.aging90_plus"),
  } as const;

  const agingLabelsAr = {
    current: t("financeOpenItems.agingCurrent"),
    "1_30": t("financeOpenItems.aging1_30"),
    "31_60": t("financeOpenItems.aging31_60"),
    "61_90": t("financeOpenItems.aging61_90"),
    "90_plus": t("financeOpenItems.aging90_plus"),
  } as const;

  const labels = {
    sectionSnapshotReceivables: t("finance.receivablesVsLiabilitiesPhase2.sectionSnapshotReceivables"),
    sectionSnapshotLiabilities: t("finance.receivablesVsLiabilitiesPhase2.sectionSnapshotLiabilities"),
    sectionDue: t("finance.receivablesVsLiabilitiesPhase2.sectionDueTitle"),
    sectionAging: t("finance.receivablesVsLiabilitiesPhase2.sectionAgingTitle"),
    arOpenTotal: t("financeCentralSteering.arOpenTotal"),
    arDueToday: t("financeCentralSteering.arDueToday"),
    arOverdue: t("financeCentralSteering.arOverdue"),
    arNotDueYet: t("financeCentralSteering.arNotDueYet"),
    kpiNoDueDateReceivables: t("financeReceivablesVsLiabilitiesPhase2.kpiNoDueDateReceivables"),
    apOpenLiabilities: t("financeApKpi.openLiabilities"),
    apDueTodayLiabilities: t("financeApKpi.dueTodayLiabilities"),
    apOverdueLiabilities: t("financeApKpi.overdueLiabilities"),
    apNotDueLiabilities: t("financeApKpi.notDueLiabilities"),
    apNoDueDateLiabilities: t("financeApKpi.noDueDateLiabilities"),
    rowDueToday: t("financeReceivablesVsLiabilitiesPhase2.rowDueToday"),
    rowOverdue: t("financeReceivablesVsLiabilitiesPhase2.rowOverdue"),
    rowNotDueYet: t("financeReceivablesVsLiabilitiesPhase2.rowNotDueYet"),
    rowNoDueDate: t("financeReceivablesVsLiabilitiesPhase2.rowNoDueDate"),
    agingBucketLabel: (bucket: keyof typeof agingLabelsAp) =>
      `${agingLabelsAp[bucket]} / ${agingLabelsAr[bucket]}`,
  };

  const allRows = buildRvlPhase2TableRows(data, labels, displayCurrencyCode);
  const displayRows = resolveRvlPhase2DisplayRows(allRows, tableView);

  const header = tableView.visibleColumns.map((col) => t(COLUMN_LABEL_KEYS[col]));

  const body = displayRows.map((row) =>
    tableView.visibleColumns.map((col) => {
      switch (col) {
        case "section":
          return row.showSectionCell ? str(row.sectionLabel) : "";
        case "metric":
          return str(row.metricLabel);
        case "receivables":
          return formatAmountForExport(row.receivables, formatCurrency);
        case "liabilities":
          return formatAmountForExport(row.liabilities, formatCurrency);
        case "count": {
          if (row.receivablesCount != null && row.liabilitiesCount != null) {
            return `${row.receivablesCount} / ${row.liabilitiesCount}`;
          }
          const count = row.receivablesCount ?? row.liabilitiesCount;
          return count != null ? t("financeCentralSteering.kpiCount", { count }) : "—";
        }
        default:
          return "";
      }
    }),
  );

  const csv = toCsv([header, ...body], excelDe ? ";" : ",");
  const payload = excelDe ? `\uFEFF${csv}` : csv;

  return new Response(payload, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="receivables-vs-liabilities-phase-2.csv"',
    },
  });
}
