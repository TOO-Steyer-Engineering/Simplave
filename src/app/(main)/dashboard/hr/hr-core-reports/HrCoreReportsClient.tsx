"use client";

import type { ComponentType, ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  Download,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { BarList } from "@/components/charts/BarList";
import { Badge } from "@/components/ui/badge";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import { buttonClasses } from "@/components/ui/button-classes";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import {
  LIST_TABLE_CELL_CLASS,
  LIST_TABLE_HEAD_CLASS,
  LIST_TABLE_HEADER_STICKY_CLASS,
  LIST_TABLE_WIDTH_CLASS,
} from "@/lib/ui/list-table-patterns";
import {
  OVERVIEW_KPI_STRIP_CLASS,
  OVERVIEW_PANEL_SURFACE_CLASS,
  OVERVIEW_TABLE_PANEL_CLASS,
} from "@/lib/ui/overview-dashboard-patterns";
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";
import { cn } from "@/lib/utils";

export type HrCoreReportsData = {
  employeeTotal: number;
  departmentCount: number;
  locationCount: number;
  qualCatalogCount: number;
  assignmentCount: number;
  validCount: number;
  expiringCount: number;
  expiredCount: number;
  missingSlots: number;
  headcountByDept: { id: string; name: string; count: number }[];
  headcountByLoc: { id: string; name: string; count: number }[];
  qualCatalog: { id: string; name: string }[];
  matrixData: {
    id: string;
    name: string;
    dept: string;
    quals: Record<string, { status: string; expires: string | null }>;
  }[];
  today: string;
};

type Props = {
  data: HrCoreReportsData;
};

const REPORTS_BASE = "dashboard.personnel.hrCore.reports";
const KPI_CARD_CLASS =
  "ui-stat-card ui-card-hover flex h-full min-h-[5.5rem] flex-col justify-between";
const KPI_GRID_CLASS = "mt-2 grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4";

export function HrCoreReportsClient({ data }: Props) {
  const t = useT();

  const headcountKpis = [
    {
      key: "employees",
      label: t(`${REPORTS_BASE}.kpi.employees`),
      value: String(data.employeeTotal),
      icon: Users,
      tone: "default" as const,
      href: Routes.hr.employees,
    },
    {
      key: "departments",
      label: t(`${REPORTS_BASE}.kpi.departments`),
      value: String(data.departmentCount),
      icon: Building2,
      tone: "default" as const,
    },
    {
      key: "locations",
      label: t(`${REPORTS_BASE}.kpi.locations`),
      value: String(data.locationCount),
      icon: MapPin,
      tone: "default" as const,
    },
    {
      key: "catalog",
      label: t(`${REPORTS_BASE}.kpi.catalog`),
      value: String(data.qualCatalogCount),
      icon: ShieldCheck,
      tone: "default" as const,
      href: Routes.hr.qualifications,
    },
  ];

  const qualKpis = [
    {
      key: "valid",
      label: t(`${REPORTS_BASE}.kpi.valid`),
      value: String(data.validCount),
      icon: ShieldCheck,
      tone: "default" as const,
    },
    {
      key: "expiring",
      label: t(`${REPORTS_BASE}.kpi.expiring`),
      value: String(data.expiringCount),
      icon: AlertTriangle,
      tone: data.expiringCount > 0 ? ("warning" as const) : ("default" as const),
      href: `${Routes.hr.qualifications}?status=EXPIRING`,
    },
    {
      key: "expired",
      label: t(`${REPORTS_BASE}.kpi.expired`),
      value: String(data.expiredCount),
      icon: ShieldAlert,
      tone: data.expiredCount > 0 ? ("warning" as const) : ("default" as const),
      href: `${Routes.hr.qualifications}?status=EXPIRED`,
    },
    {
      key: "missing",
      label: t(`${REPORTS_BASE}.kpi.missing`),
      value: String(data.missingSlots),
      icon: AlertTriangle,
      tone: data.missingSlots > 0 ? ("warning" as const) : ("default" as const),
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-4">
      <ShellPageTitle
        title={t(`${REPORTS_BASE}.title`)}
        description={t(`${REPORTS_BASE}.subtitle`)}
        trailing={
          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2">
            <Link
              href="/dashboard/hr/hr-core-employees/export.csv"
              className={buttonClasses({ variant: "outline", size: "sm", className: "gap-1.5" })}
            >
              <Download className="size-3.5" aria-hidden />
              {t(`${REPORTS_BASE}.csvEmployees`)}
            </Link>
            <Link
              href="/dashboard/hr/hr-core-reports/qual-matrix.csv"
              className={buttonClasses({ variant: "outline", size: "sm", className: "gap-1.5" })}
            >
              <Download className="size-3.5" aria-hidden />
              {t(`${REPORTS_BASE}.csvMatrix`)}
            </Link>
          </div>
        }
      />

      <section className={OVERVIEW_KPI_STRIP_CLASS} aria-labelledby="hr-reports-kpi-strip">
        <h2
          id="hr-reports-kpi-strip"
          className="text-sm font-semibold text-[var(--shell-text-primary)]"
        >
          {t(`${REPORTS_BASE}.kpi.stripTitle`)}
        </h2>

        <div>
          <h3 className="text-xs font-medium text-muted-foreground">
            {t(`${REPORTS_BASE}.kpi.groupHeadcount`)}
          </h3>
          <div className={KPI_GRID_CLASS}>
            {headcountKpis.map(({ key: kpiKey, ...kpi }) => (
              <ReportKpiCard key={kpiKey} {...kpi} />
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-medium text-muted-foreground">
            {t(`${REPORTS_BASE}.kpi.groupQualifications`)}
          </h3>
          <div className={KPI_GRID_CLASS}>
            {qualKpis.map(({ key: kpiKey, ...kpi }) => (
              <ReportKpiCard key={kpiKey} {...kpi} />
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ReportPanel
          title={t(`${REPORTS_BASE}.cards.headcountByDepartment`)}
          icon={Building2}
          viewAllHref={Routes.hr.employees}
          viewAllLabel={t(`${REPORTS_BASE}.viewAll`)}
        >
          <div className="space-y-2">
            {data.headcountByDept.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("common.noResults")}</p>
            ) : (
              <BarList items={data.headcountByDept.map((d) => ({ label: d.name, value: d.count }))} />
            )}
            <div className="mt-2 flex justify-between border-t border-[var(--shell-border-subtle)] pt-2 text-sm font-medium">
              <span>{t(`${REPORTS_BASE}.total`)}</span>
              <span className="tabular-nums">{data.employeeTotal}</span>
            </div>
          </div>
        </ReportPanel>

        <ReportPanel
          title={t(`${REPORTS_BASE}.cards.headcountByLocation`)}
          icon={MapPin}
          viewAllHref={Routes.hr.employees}
          viewAllLabel={t(`${REPORTS_BASE}.viewAll`)}
        >
          <div className="space-y-2">
            {data.headcountByLoc.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("common.noResults")}</p>
            ) : (
              <BarList items={data.headcountByLoc.map((l) => ({ label: l.name, value: l.count }))} />
            )}
            <div className="mt-2 flex justify-between border-t border-[var(--shell-border-subtle)] pt-2 text-sm font-medium">
              <span>{t(`${REPORTS_BASE}.total`)}</span>
              <span className="tabular-nums">{data.employeeTotal}</span>
            </div>
          </div>
        </ReportPanel>
      </div>

      <ReportPanel
        title={t(`${REPORTS_BASE}.sections.qualificationMatrix`)}
        icon={ShieldCheck}
        viewAllHref={Routes.hr.qualifications}
        viewAllLabel={t(`${REPORTS_BASE}.viewAll`)}
      >
        {data.qualCatalog.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t(`${REPORTS_BASE}.qualMatrix.noCatalog`)}</p>
        ) : data.matrixData.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t(`${REPORTS_BASE}.qualMatrix.noAssignments`)}</p>
        ) : (
          <AppTable scrollable className={LIST_TABLE_WIDTH_CLASS}>
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead
                  className={cn(LIST_TABLE_HEAD_CLASS, "sticky left-0 z-[1] bg-[var(--shell-card-bg)]")}
                >
                  {t(`${REPORTS_BASE}.employee`)}
                </AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                  {t(`${REPORTS_BASE}.department`)}
                </AppTableHead>
                {data.qualCatalog.map((q) => (
                  <AppTableHead
                    key={q.id}
                    className={cn(LIST_TABLE_HEAD_CLASS, "whitespace-nowrap text-center")}
                  >
                    {q.name}
                  </AppTableHead>
                ))}
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {data.matrixData.map((row) => (
                <TableRow key={row.id}>
                  <AppTableCell
                    className={cn(
                      LIST_TABLE_CELL_CLASS,
                      "sticky left-0 z-[1] bg-[var(--shell-card-bg)] font-medium whitespace-nowrap",
                    )}
                  >
                    <Link href={Routes.hr.employee(row.id)} className={shellInlineLinkClasses()}>
                      {row.name}
                    </Link>
                  </AppTableCell>
                  <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                    <span className="text-muted-foreground">{row.dept || "—"}</span>
                  </AppTableCell>
                  {data.qualCatalog.map((q) => {
                    const qual = row.quals[q.id];
                    if (!qual) {
                      return (
                        <AppTableCell key={q.id} className={cn(LIST_TABLE_CELL_CLASS, "text-center")}>
                          <span className="text-muted-foreground">—</span>
                        </AppTableCell>
                      );
                    }
                    const isExpired = Boolean(qual.expires && qual.expires < data.today);
                    const isExpiring =
                      Boolean(qual.expires) &&
                      !isExpired &&
                      new Date(qual.expires!).getTime() - Date.now() < 30 * 24 * 60 * 60 * 1000;
                    const label = isExpired ? "X" : isExpiring ? "!" : "OK";
                    return (
                      <AppTableCell
                        key={q.id}
                        className={cn(LIST_TABLE_CELL_CLASS, "overflow-visible text-center")}
                      >
                        <Badge
                          variant={isExpired ? "destructive" : isExpiring ? "outline" : "success"}
                          className={
                            isExpiring
                              ? "ui-status ui-status--warn"
                              : undefined
                          }
                        >
                          {label}
                        </Badge>
                      </AppTableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </AppTable>
        )}

        <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Badge variant="success">OK</Badge>
            {t(`${REPORTS_BASE}.qualMatrix.legend.valid`)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Badge
              variant="outline"
              className="ui-status ui-status--warn"
            >
              !
            </Badge>
            {t(`${REPORTS_BASE}.qualMatrix.legend.expiring30d`)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Badge variant="destructive">X</Badge>
            {t(`${REPORTS_BASE}.qualMatrix.legend.expired`)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="text-muted-foreground">—</span>
            {t(`${REPORTS_BASE}.qualMatrix.legend.missing`)}
          </span>
        </div>
      </ReportPanel>
    </div>
  );
}

function ReportKpiCard({
  label,
  value,
  icon: Icon,
  tone,
  href,
}: {
  label: string;
  value: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  tone: "default" | "warning";
  href?: string;
}) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="ui-stat-card-label line-clamp-2">{label}</span>
        <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </div>
      <p
        className={cn(
          "ui-stat-card-value mt-2 text-xl leading-none",
          tone === "warning" && "text-[var(--status-warn-fg)]",
        )}
      >
        {value}
      </p>
    </>
  );

  if (href) {
    return (
      <Link href={href} className={cn(KPI_CARD_CLASS, "cursor-pointer no-underline")}>
        {content}
      </Link>
    );
  }

  return <div className={KPI_CARD_CLASS}>{content}</div>;
}

function ReportPanel({
  title,
  icon: Icon,
  children,
  viewAllHref,
  viewAllLabel,
}: {
  title: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  children: ReactNode;
  viewAllHref?: string;
  viewAllLabel?: string;
}) {
  return (
    <section className={OVERVIEW_TABLE_PANEL_CLASS}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <h2 className="truncate text-sm font-semibold text-[var(--shell-text-primary)]">{title}</h2>
        </div>
        {viewAllHref && viewAllLabel ? (
          <Link href={viewAllHref} className={shellInlineLinkClasses("shrink-0 text-xs")}>
            {viewAllLabel}
          </Link>
        ) : null}
      </div>
      <div className={cn("min-w-0 p-4", OVERVIEW_PANEL_SURFACE_CLASS)}>{children}</div>
    </section>
  );
}
