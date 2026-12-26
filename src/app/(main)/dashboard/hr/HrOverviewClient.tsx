"use client";

import type { ComponentType, ReactNode } from "react";
import Link from "next/link";
import {
  Bell,
  Building2,
  ClipboardList,
  MapPin,
  ScrollText,
  UserCheck,
  UserMinus,
  Users,
  Wallet,
} from "lucide-react";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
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
import { useT } from "@/i18n/useT";
import { employeesHubUrl } from "@/lib/hr/employees-hub-url";
import { personalHubHref } from "@/lib/nav/module-hub-tabs";
import { Routes } from "@/lib/routes";
import {
  LIST_TABLE_CELL_CLASS,
  LIST_TABLE_CELL_MONO_CLASS,
  LIST_TABLE_HEAD_CLASS,
  LIST_TABLE_HEADER_STICKY_CLASS,
  LIST_TABLE_PRIMARY_LINK_CLASS,
  LIST_TABLE_WIDTH_CLASS,
} from "@/lib/ui/list-table-patterns";
import {
  OVERVIEW_KPI_STRIP_CLASS,
  OVERVIEW_PANEL_CLASS,
  OVERVIEW_TABLE_PANEL_CLASS,
} from "@/lib/ui/overview-dashboard-patterns";
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";
import { payrollPeriodStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { cn } from "@/lib/utils";

export type HrOverviewData = {
  activeEmployees: number;
  totalEmployees: number;
  inactiveEmployees: number;
  departmentCount: number;
  locationCount: number;
  openPayPeriods: number;
  unreadNotifications: number;
  recentAuditCount: number;
  hrPlusEnabled: boolean;
  expiringQuals: number;
  activeCandidates: number;
  pendingOnboardings: number;
  recentEmployees: {
    id: string;
    label: string;
    number: string | null;
    department: string | null;
    isActive: boolean;
    createdAt: string | null;
  }[];
  openPayrollPeriods: {
    id: string;
    label: string;
    status: string;
  }[];
  recentAuditEntries: {
    id: string;
    scopeLabel: string;
    fieldLabel: string;
    changedAt: string | null;
    href: string;
  }[];
  headcountByDepartment: {
    departmentId: string | null;
    department: string;
    count: number;
  }[];
};

type Props = {
  data: HrOverviewData;
};

const KPI_CARD_CLASS = "ui-stat-card ui-card-hover flex h-full min-h-[5.5rem] flex-col justify-between";
const KPI_GRID_CLASS = "mt-2 grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4";

const OVERVIEW_NUM_HEAD_CLASS =
  "min-w-[6.5rem] w-[6.5rem] text-right text-xs font-medium leading-tight text-muted-foreground whitespace-normal";
const OVERVIEW_STATUS_COL_CLASS =
  "min-w-[10rem] w-[10rem] text-xs font-medium leading-tight text-muted-foreground whitespace-normal";

const PAYROLL_BASE = "dashboard.personnel.hrCore.payroll";

export function HrOverviewClient({ data }: Props) {
  const t = useT();

  const masterDataKpis = [
    {
      key: "active",
      label: t("dashboard.activeEmployees"),
      value: String(data.activeEmployees),
      icon: UserCheck,
      tone: "default" as const,
      href: Routes.hr.employees,
    },
    {
      key: "total",
      label: t("hr.dashboard.kpiEmployeesTotal"),
      value: String(data.totalEmployees),
      icon: Users,
      tone: "default" as const,
      href: Routes.hr.employees,
    },
    {
      key: "departments",
      label: t("dashboard.departments"),
      value: String(data.departmentCount),
      icon: Building2,
      tone: "default" as const,
      href: Routes.hr.employees,
    },
    {
      key: "locations",
      label: t("dashboard.locations"),
      value: String(data.locationCount),
      icon: MapPin,
      tone: "default" as const,
      href: Routes.hr.employees,
    },
  ];

  const operationsKpis = [
    {
      key: "payroll",
      label: t("dashboard.openPayrollPeriods"),
      value: String(data.openPayPeriods),
      icon: Wallet,
      tone: data.openPayPeriods > 0 ? ("warning" as const) : ("default" as const),
      href: Routes.hr.payroll,
    },
    {
      key: "notifications",
      label: t("dashboard.unreadNotifications"),
      value: String(data.unreadNotifications),
      icon: Bell,
      tone: data.unreadNotifications > 0 ? ("warning" as const) : ("default" as const),
    },
    {
      key: "audit",
      label: t("dashboard.recentChanges"),
      value: String(data.recentAuditCount),
      icon: ScrollText,
      tone: "default" as const,
      href: Routes.hr.audit,
    },
    {
      key: "inactive",
      label: t("hr.dashboard.kpiInactiveEmployees"),
      value: String(data.inactiveEmployees),
      icon: UserMinus,
      tone: data.inactiveEmployees > 0 ? ("warning" as const) : ("default" as const),
      href: Routes.hr.employees,
    },
  ];

  const hrPlusRows =
    data.hrPlusEnabled
      ? [
          {
            key: "quals",
            label: t("dashboard.expiringQualifications"),
            count: data.expiringQuals,
            href: `${Routes.hr.qualifications}?status=EXPIRING`,
          },
          {
            key: "candidates",
            label: t("dashboard.activeCandidates"),
            count: data.activeCandidates,
            href: Routes.hr.recruiting,
          },
          {
            key: "onboarding",
            label: t("dashboard.activeOnboardings"),
            count: data.pendingOnboardings,
            href: `${Routes.hr.onboarding}?status=IN_PROGRESS`,
          },
        ]
      : [];

  return (
    <div className="w-full min-w-0 space-y-4">
      <ShellPageTitle title={t("hr.dashboard.title")} description={t("hr.dashboard.description")} />

      <section className={OVERVIEW_KPI_STRIP_CLASS} aria-labelledby="hr-dashboard-kpi-strip">
        <h2 id="hr-dashboard-kpi-strip" className="text-sm font-semibold text-[var(--shell-text-primary)]">
          {t("hr.dashboard.kpiStripTitle")}
        </h2>

        <div>
          <h3 className="text-xs font-medium text-muted-foreground">{t("hr.dashboard.kpiMasterDataTitle")}</h3>
          <div className={KPI_GRID_CLASS}>
            {masterDataKpis.map(({ key: kpiKey, ...kpi }) => (
              <HrKpiCard key={kpiKey} {...kpi} />
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-medium text-muted-foreground">{t("hr.dashboard.kpiOperationsTitle")}</h3>
          <div className={KPI_GRID_CLASS}>
            {operationsKpis.map(({ key: kpiKey, ...kpi }) => (
              <HrKpiCard key={kpiKey} {...kpi} />
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <HrTablePanel
          title={t("hr.dashboard.recentEmployeesTitle")}
          icon={Users}
          viewAllHref={Routes.hr.employees}
          viewAllLabel={t("hr.dashboard.viewAll")}
        >
          <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("hr.dashboard.colName")}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("hr.dashboard.colDepartment")}</AppTableHead>
                <AppTableHead className={OVERVIEW_STATUS_COL_CLASS}>{t("hr.dashboard.colStatus")}</AppTableHead>
                <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>{t("hr.dashboard.colCreatedAt")}</AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {data.recentEmployees.length === 0 ? (
                <AppTableEmptyRow colSpan={4}>
                  <Link href={personalHubHref("employees")} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                    {t("hr.dashboard.emptyEmployees")}
                  </Link>
                </AppTableEmptyRow>
              ) : (
                data.recentEmployees.map((row) => (
                  <TableRow key={row.id}>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <Link href={Routes.hr.employee(row.id)} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                        {row.label}
                      </Link>
                      {row.number ? (
                        <span className="block truncate text-xs text-muted-foreground">{row.number}</span>
                      ) : null}
                    </AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <span className="block truncate text-muted-foreground">{row.department ?? "—"}</span>
                    </AppTableCell>
                    <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "overflow-visible")}>
                      <Badge variant={row.isActive ? "success" : "neutral"}>
                        {row.isActive ? t("hr.dashboard.statusActive") : t("hr.dashboard.statusInactive")}
                      </Badge>
                    </AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_MONO_CLASS}>{row.createdAt ?? "—"}</AppTableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </AppTable>
        </HrTablePanel>

        <HrTablePanel
          title={t("hr.dashboard.openPayrollTitle")}
          icon={Wallet}
          viewAllHref={Routes.hr.payroll}
          viewAllLabel={t("hr.dashboard.viewAll")}
        >
          <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("hr.dashboard.colPeriod")}</AppTableHead>
                <AppTableHead className={OVERVIEW_STATUS_COL_CLASS}>{t("hr.dashboard.colStatus")}</AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {data.openPayrollPeriods.length === 0 ? (
                <AppTableEmptyRow colSpan={2}>
                  <Link href={personalHubHref("periods")} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                    {t("hr.dashboard.emptyPayroll")}
                  </Link>
                </AppTableEmptyRow>
              ) : (
                data.openPayrollPeriods.map((row) => (
                  <TableRow key={row.id}>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <Link href={personalHubHref("periods", { period: row.id })} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                        {row.label}
                      </Link>
                    </AppTableCell>
                    <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "overflow-visible")}>
                      <Badge variant={payrollPeriodStatusBadgeVariant(row.status)}>
                        {t(`${PAYROLL_BASE}.statusLabels.${row.status}`) || row.status}
                      </Badge>
                    </AppTableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </AppTable>
        </HrTablePanel>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <HrTablePanel
          title={t("hr.dashboard.recentAuditTitle")}
          icon={ClipboardList}
          viewAllHref={Routes.hr.audit}
          viewAllLabel={t("hr.dashboard.viewAll")}
        >
          <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("hr.dashboard.colScope")}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("hr.dashboard.colField")}</AppTableHead>
                <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>{t("hr.dashboard.colChangedAt")}</AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {data.recentAuditEntries.length === 0 ? (
                <AppTableEmptyRow colSpan={3}>
                  <Link href={Routes.hr.audit} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                    {t("hr.dashboard.emptyAudit")}
                  </Link>
                </AppTableEmptyRow>
              ) : (
                data.recentAuditEntries.map((row) => (
                  <TableRow key={row.id}>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <Link href={row.href} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                        {row.scopeLabel}
                      </Link>
                    </AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <span className="block truncate text-muted-foreground">{row.fieldLabel}</span>
                    </AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_MONO_CLASS}>{row.changedAt ?? "—"}</AppTableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </AppTable>
        </HrTablePanel>

        <HrTablePanel
          title={t("hr.dashboard.headcountByDepartmentTitle")}
          icon={Building2}
          viewAllHref={Routes.hr.reports}
          viewAllLabel={t("hr.dashboard.viewAll")}
        >
          <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("hr.dashboard.colDepartment")}</AppTableHead>
                <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>{t("hr.dashboard.colCount")}</AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {data.headcountByDepartment.length === 0 ? (
                <AppTableEmptyRow colSpan={2}>
                  <Link href={Routes.hr.reports} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                    {t("common.noResults")}
                  </Link>
                </AppTableEmptyRow>
              ) : (
                data.headcountByDepartment.map((row) => (
                  <TableRow key={row.departmentId ?? row.department}>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <Link
                        href={
                          row.departmentId
                            ? employeesHubUrl({ dept: row.departmentId })
                            : personalHubHref("employees")
                        }
                        className={LIST_TABLE_PRIMARY_LINK_CLASS}
                      >
                        {row.department}
                      </Link>
                    </AppTableCell>
                    <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-right tabular-nums")}>
                      {row.count}
                    </AppTableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </AppTable>
        </HrTablePanel>
      </div>

      {data.hrPlusEnabled ? (
        <HrTablePanel title={t("hr.dashboard.hrPlusFocusTitle")} icon={UserCheck}>
          <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("hr.dashboard.colTopic")}</AppTableHead>
                <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>{t("hr.dashboard.colCount")}</AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {hrPlusRows.map((row) => (
                <TableRow key={row.key}>
                  <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                    <Link href={row.href} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                      {row.label}
                    </Link>
                  </AppTableCell>
                  <AppTableCell
                    className={cn(
                      LIST_TABLE_CELL_CLASS,
                      "text-right tabular-nums",
                      row.count > 0 && "font-medium text-[var(--status-warn-fg)]",
                    )}
                  >
                    {row.count}
                  </AppTableCell>
                </TableRow>
              ))}
            </TableBody>
          </AppTable>
        </HrTablePanel>
      ) : null}
    </div>
  );
}

function HrKpiCard({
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

function HrTablePanel({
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
      <div className="min-w-0">{children}</div>
    </section>
  );
}
