import { createClient } from "@/lib/database/server";
import { requireAnyPermissionOr403 } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { loadReceivablesReportingPageData } from "@/lib/finance/receivables-reporting-loader";
import {
  buildReceivablesReportingTableRows,
  type ReceivablesReportingAmount,
} from "@/lib/finance/receivables-reporting-table-rows";
import {
  RR_EMPTY_AMOUNT_LABEL,
  type ReceivablesReportingBrowseColumnId,
} from "@/lib/finance/receivables-reporting-ui-patterns";
import { formatOpenAmountMinorAggregateForDisplay } from "@/lib/finance/finance-currency-aggregation";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { toCsv } from "@/lib/hr/employeeRegistry";
import {
  parseReceivablesReportingTableViewParams,
  resolveReceivablesReportingDisplayRows,
} from "../_lib/receivables-reporting-client-query";

function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v);
}

function formatAmountForExport(
  amount: ReceivablesReportingAmount,
  formatCurrency: (minor: number, code: string) => string,
): string {
  if (amount.kind === "empty") return RR_EMPTY_AMOUNT_LABEL;
  if (amount.kind === "minor") {
    if (amount.minor === 0) return RR_EMPTY_AMOUNT_LABEL;
    return formatCurrency(amount.minor, amount.currencyCode);
  }
  return formatOpenAmountMinorAggregateForDisplay(
    amount.aggregate,
    formatCurrency,
    RR_EMPTY_AMOUNT_LABEL,
  );
}

const COLUMN_LABEL_KEYS: Record<ReceivablesReportingBrowseColumnId, string> = {
  section: "finance.receivablesReporting.colSection",
  metric: "finance.receivablesReporting.colMetric",
  count: "finance.receivablesReporting.colCount",
  amount: "finance.receivablesReporting.colAmount",
  drill: "finance.receivablesReporting.colDrill",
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
  const tableView = parseReceivablesReportingTableViewParams(rawParams);

  const regionalSettings = await loadEffectiveRegionalSettings(supabase, tenantId);
  const fmt = regionalFormatters(regionalSettings);
  const formatCurrency = (minor: number, code: string) => fmt.currency(minor, code);
  const displayCurrencyCode = regionalSettings.defaultCurrencyCode;

  const data = await loadReceivablesReportingPageData(supabase, tenantId);

  const labels = {
    sectionSummary: t("finance.receivablesReporting.sectionSummary"),
    sectionTriage: t("finance.receivablesReporting.sectionTriage"),
    sectionDunning: t("finance.receivablesReporting.sectionDunning"),
    sectionAging: t("financeReceivablesReporting.agingTitle"),
    sectionStatus: t("financeReceivablesReporting.statusTitle"),
    sectionDrilldown: t("financeReceivablesReporting.drilldownsTitle"),
    totalOpenCount: t("financeReceivablesReporting.totalOpenCount"),
    overdueCount: t("financeReceivablesReporting.overdueCount"),
    priorityHigh: t("financeOpenItems.priorityHigh"),
    priorityMedium: t("financeOpenItems.priorityMedium"),
    priorityLow: t("financeOpenItems.priorityLow"),
    dunningEligibleSummary: t("financeReceivablesReporting.dunningFocusTitle"),
    dunningRowOpenItems: t("financeReceivablesReporting.dunningRowOpenItems"),
    dunningHandoverAction: t("financeOpenItems.actionHandoverLegacy"),
    agingBucketLabel: (bucket: string) =>
      t(`financeOpenItems.aging${bucket === "1_30" ? "1_30" : bucket === "31_60" ? "31_60" : bucket === "61_90" ? "61_90" : bucket === "90_plus" ? "90_plus" : "Current"}` as "financeOpenItems.agingCurrent"),
    statusOpen: t("financeOpenItems.statusOpen"),
    statusPartial: t("financeOpenItems.statusPartial"),
    statusOverdue: t("financeOpenItems.statusOverdue"),
    collectionsWorklist: t("financeReceivablesReporting.collectionsWorklist"),
    dunningQueueTitle: t("financeReceivablesReporting.dunningQueueTitle"),
    overdueOnly: t("financeReceivablesReporting.overdueOnly"),
    dunningHandover: t("financeReceivablesReporting.dunningHandover"),
    invoicesList: t("financeReceivablesReporting.invoicesList"),
  };

  const allRows = buildReceivablesReportingTableRows(data, labels, displayCurrencyCode);
  const displayRows = resolveReceivablesReportingDisplayRows(allRows, tableView);

  const header = tableView.visibleColumns.map((col) => t(COLUMN_LABEL_KEYS[col]));

  const body = displayRows.map((row) =>
    tableView.visibleColumns.map((col) => {
      switch (col) {
        case "section":
          return row.showSectionCell ? str(row.sectionLabel) : "";
        case "metric":
          return str(row.metricLabel);
        case "count":
          return row.count != null ? String(row.count) : RR_EMPTY_AMOUNT_LABEL;
        case "amount":
          return formatAmountForExport(row.amount, formatCurrency);
        case "drill":
          return row.href && row.drillLabel ? str(row.drillLabel) : RR_EMPTY_AMOUNT_LABEL;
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
      "Content-Disposition": 'attachment; filename="receivables-reporting.csv"',
    },
  });
}
