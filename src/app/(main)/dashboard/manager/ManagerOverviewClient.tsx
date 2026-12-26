"use client";

import type { ComponentType, ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Award,
  CalendarClock,
  ClipboardList,
  Clock,
  Users,
} from "lucide-react";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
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
import { employeeDetailHref } from "@/lib/hr/employee-detail-href";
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
import { cn } from "@/lib/utils";
import { decideFlextimeRequest, decideLeaveRequest } from "./actions";

export type ManagerOverviewData = {
  activeTeamCount: number;
  openTasksCount: number;
  overdueTasksCount: number;
  expiringQualsCount: number;
  leaveRequestsCount: number;
  flextimeRequestsCount: number;
  team: {
    id: string;
    label: string;
    jobTitle: string | null;
    department: string | null;
    isActive: boolean;
  }[];
  teamTotal: number;
  pendingLeave: {
    id: string;
    employeeLabel: string;
    leaveTypeLabel: string;
    leaveCategory: string | null;
    periodLabel: string;
    daysCount: number;
    reason: string | null;
    specialReason: string | null;
  }[];
  pendingFlextime: {
    id: string;
    employeeLabel: string;
    requestDate: string;
    hoursRequested: number;
    reason: string | null;
  }[];
  openTasks: {
    id: string;
    title: string;
    employeeLabel: string;
    checklistId: string | null;
    checklistName: string | null;
    dueDate: string | null;
    daysUntil: number | null;
    isOverdue: boolean;
  }[];
  expiringQuals: {
    id: string;
    qualificationName: string;
    employeeId: string | null;
    employeeLabel: string;
    expiresAt: string;
    daysUntil: number;
    isUrgent: boolean;
  }[];
};

type Props = {
  data: ManagerOverviewData;
};

const KPI_CARD_CLASS = "ui-stat-card ui-card-hover flex h-full min-h-[5.5rem] flex-col justify-between";
const KPI_GRID_CLASS = "mt-2 grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4";

const OVERVIEW_NUM_HEAD_CLASS =
  "min-w-[6.5rem] w-[6.5rem] text-right text-xs font-medium leading-tight text-muted-foreground whitespace-normal";
const OVERVIEW_STATUS_COL_CLASS =
  "min-w-[10rem] w-[10rem] text-xs font-medium leading-tight text-muted-foreground whitespace-normal";
const OVERVIEW_ACTIONS_COL_CLASS =
  "min-w-[11rem] w-[11rem] text-right text-xs font-medium leading-tight text-muted-foreground whitespace-normal";

export function ManagerOverviewClient({ data }: Props) {
  const t = useT();

  const teamKpis = [
    {
      key: "team",
      label: t("dashboard.manager.dashboard.kpiActiveTeam"),
      value: String(data.activeTeamCount),
      icon: Users,
      tone: "default" as const,
      href: Routes.hr.employees,
    },
    {
      key: "tasks",
      label: t("dashboard.manager.sections.openTasks"),
      value: String(data.openTasksCount),
      icon: ClipboardList,
      tone: data.openTasksCount > 0 ? ("warning" as const) : ("default" as const),
      href: Routes.hr.onboarding,
    },
    {
      key: "overdue",
      label: t("dashboard.manager.dashboard.kpiOverdueTasks"),
      value: String(data.overdueTasksCount),
      icon: AlertTriangle,
      tone: data.overdueTasksCount > 0 ? ("warning" as const) : ("default" as const),
      href: Routes.hr.onboarding,
    },
    {
      key: "quals",
      label: t("dashboard.manager.sections.expiringQualifications"),
      value: String(data.expiringQualsCount),
      icon: Award,
      tone: data.expiringQualsCount > 0 ? ("warning" as const) : ("default" as const),
      href: `${Routes.hr.qualifications}?status=EXPIRING`,
    },
  ];

  const approvalKpis = [
    {
      key: "leave",
      label: t("dashboard.manager.sections.leaveRequests"),
      value: String(data.leaveRequestsCount),
      icon: CalendarClock,
      tone: data.leaveRequestsCount > 0 ? ("warning" as const) : ("default" as const),
    },
    {
      key: "flextime",
      label: t("dashboard.manager.sections.flexTimeRequests"),
      value: String(data.flextimeRequestsCount),
      icon: Clock,
      tone: data.flextimeRequestsCount > 0 ? ("warning" as const) : ("default" as const),
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-4">
      <ShellPageTitle
        title={t("dashboard.manager.dashboard.title")}
        description={t("dashboard.manager.dashboard.description", { count: String(data.activeTeamCount) })}
      />

      <section className={OVERVIEW_KPI_STRIP_CLASS} aria-labelledby="manager-dashboard-kpi-strip">
        <h2 id="manager-dashboard-kpi-strip" className="text-sm font-semibold text-[var(--shell-text-primary)]">
          {t("dashboard.manager.dashboard.kpiStripTitle")}
        </h2>

        <div>
          <h3 className="text-xs font-medium text-muted-foreground">{t("dashboard.manager.dashboard.kpiTeamTitle")}</h3>
          <div className={KPI_GRID_CLASS}>
            {teamKpis.map(({ key: kpiKey, ...kpi }) => (
              <ManagerKpiCard key={kpiKey} {...kpi} />
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-medium text-muted-foreground">
            {t("dashboard.manager.dashboard.kpiApprovalsTitle")}
          </h3>
          <div className={KPI_GRID_CLASS}>
            {approvalKpis.map(({ key: kpiKey, ...kpi }) => (
              <ManagerKpiCard key={kpiKey} {...kpi} />
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ManagerTablePanel
          title={t("dashboard.manager.myTeam")}
          icon={Users}
          viewAllHref={Routes.hr.employees}
          viewAllLabel={t("dashboard.manager.dashboard.viewAll")}
        >
          <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("dashboard.manager.dashboard.colEmployee")}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("dashboard.manager.dashboard.colRole")}</AppTableHead>
                <AppTableHead className={OVERVIEW_STATUS_COL_CLASS}>{t("dashboard.manager.dashboard.colStatus")}</AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {data.team.length === 0 ? (
                <AppTableEmptyRow colSpan={3}>{t("dashboard.manager.noDirectReports")}</AppTableEmptyRow>
              ) : (
                data.team.map((row) => (
                  <TableRow key={row.id}>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <Link href={Routes.hr.employee(row.id)} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                        {row.label}
                      </Link>
                      {row.department ? (
                        <span className="block truncate text-xs text-muted-foreground">{row.department}</span>
                      ) : null}
                    </AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <span className="block truncate text-muted-foreground">{row.jobTitle ?? "—"}</span>
                    </AppTableCell>
                    <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "overflow-visible")}>
                      <Badge variant={row.isActive ? "secondary" : "outline"}>
                        {row.isActive
                          ? t("dashboard.manager.dashboard.statusActive")
                          : t("dashboard.manager.dashboard.statusInactive")}
                      </Badge>
                    </AppTableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </AppTable>
          {data.teamTotal > data.team.length ? (
            <p className="mt-2 text-xs text-muted-foreground">
              {t("dashboard.manager.dashboard.moreTeamMembers", {
                count: String(data.teamTotal - data.team.length),
              })}
            </p>
          ) : null}
        </ManagerTablePanel>

        <ManagerTablePanel
          id="approvals"
          title={t("dashboard.manager.openLeaveRequests")}
          icon={CalendarClock}
        >
          <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("dashboard.manager.dashboard.colEmployee")}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("dashboard.manager.dashboard.colType")}</AppTableHead>
                <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>{t("dashboard.manager.dashboard.colPeriod")}</AppTableHead>
                <AppTableHead className={OVERVIEW_ACTIONS_COL_CLASS}>{t("dashboard.manager.dashboard.colActions")}</AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {data.pendingLeave.length === 0 ? (
                <AppTableEmptyRow colSpan={4}>{t("dashboard.manager.noOpenRequests")}</AppTableEmptyRow>
              ) : (
                data.pendingLeave.map((row) => (
                  <TableRow key={row.id}>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <span className="block truncate font-medium">{row.employeeLabel}</span>
                      {row.specialReason ? (
                        <span className="block truncate text-xs text-muted-foreground">
                          {t("dashboard.manager.reasonPrefix")} {row.specialReason}
                        </span>
                      ) : row.reason ? (
                        <span className="block truncate text-xs text-muted-foreground">{row.reason}</span>
                      ) : null}
                    </AppTableCell>
                    <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "overflow-visible")}>
                      <Badge variant="secondary">{row.leaveTypeLabel}</Badge>
                    </AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_MONO_CLASS}>
                      <span className="block truncate">{row.periodLabel}</span>
                      <span className="block text-xs text-muted-foreground">
                        {t("dashboard.manager.dashboard.daysCount", { count: String(row.daysCount) })}
                      </span>
                    </AppTableCell>
                    <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-right")}>
                      <form action={decideLeaveRequest} className="inline-flex flex-wrap justify-end gap-1">
                        <input type="hidden" name="request_id" value={row.id} />
                        <Button
                          className={buttonClasses({ variant: "success", size: "sm" })}
                          type="submit"
                          name="decision"
                          value="approve"
                        >
                          {t("dashboard.manager.approve")}
                        </Button>
                        <Button
                          className={buttonClasses({
                            variant: "destructive",
                            size: "sm",
                            className: "border border-[var(--status-bad-border)] text-[var(--status-bad-fg)] hover:bg-[var(--status-bad-bg)]",
                          })}
                          type="submit"
                          name="decision"
                          value="reject"
                        >
                          {t("dashboard.manager.reject")}
                        </Button>
                      </form>
                    </AppTableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </AppTable>
        </ManagerTablePanel>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ManagerTablePanel title={t("dashboard.manager.openFlexTimeRequests")} icon={Clock}>
          <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("dashboard.manager.dashboard.colEmployee")}</AppTableHead>
                <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>{t("dashboard.manager.dashboard.colDate")}</AppTableHead>
                <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>{t("dashboard.manager.dashboard.colHours")}</AppTableHead>
                <AppTableHead className={OVERVIEW_ACTIONS_COL_CLASS}>{t("dashboard.manager.dashboard.colActions")}</AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {data.pendingFlextime.length === 0 ? (
                <AppTableEmptyRow colSpan={4}>{t("dashboard.manager.noOpenFlexTimeRequests")}</AppTableEmptyRow>
              ) : (
                data.pendingFlextime.map((row) => (
                  <TableRow key={row.id}>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <span className="block truncate font-medium">{row.employeeLabel}</span>
                      {row.reason ? (
                        <span className="block truncate text-xs text-muted-foreground">{row.reason}</span>
                      ) : null}
                    </AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_MONO_CLASS}>{row.requestDate}</AppTableCell>
                    <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-right tabular-nums")}>
                      {t("dashboard.manager.dashboard.hoursUnit", { count: String(row.hoursRequested) })}
                    </AppTableCell>
                    <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-right")}>
                      <form action={decideFlextimeRequest} className="inline-flex flex-wrap justify-end gap-1">
                        <input type="hidden" name="request_id" value={row.id} />
                        <Button
                          className={buttonClasses({ variant: "success", size: "sm" })}
                          type="submit"
                          name="decision"
                          value="approve"
                        >
                          {t("dashboard.manager.approve")}
                        </Button>
                        <Button
                          className={buttonClasses({
                            variant: "destructive",
                            size: "sm",
                            className: "border border-[var(--status-bad-border)] text-[var(--status-bad-fg)] hover:bg-[var(--status-bad-bg)]",
                          })}
                          type="submit"
                          name="decision"
                          value="reject"
                        >
                          {t("dashboard.manager.reject")}
                        </Button>
                      </form>
                    </AppTableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </AppTable>
        </ManagerTablePanel>

        <ManagerTablePanel
          title={t("dashboard.manager.openOnboardingTasks")}
          icon={ClipboardList}
          viewAllHref={`${Routes.hr.onboarding}?status=IN_PROGRESS`}
          viewAllLabel={t("dashboard.manager.dashboard.viewAll")}
        >
          <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("dashboard.manager.dashboard.colTask")}</AppTableHead>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("dashboard.manager.dashboard.colEmployee")}</AppTableHead>
                <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>{t("dashboard.manager.dashboard.colDue")}</AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {data.openTasks.length === 0 ? (
                <AppTableEmptyRow colSpan={3}>
                  <Link href={`${Routes.hr.onboarding}?status=IN_PROGRESS`} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                    {t("dashboard.manager.noOpenTeamTasks")}
                  </Link>
                </AppTableEmptyRow>
              ) : (
                data.openTasks.map((row) => (
                  <TableRow key={row.id}>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <Link
                        href={
                          row.checklistId
                            ? Routes.hr.onboardingChecklist(row.checklistId)
                            : `${Routes.hr.onboarding}?status=IN_PROGRESS`
                        }
                        className={LIST_TABLE_PRIMARY_LINK_CLASS}
                      >
                        {row.title}
                      </Link>
                      {row.checklistName ? (
                        <span className="block truncate text-xs text-muted-foreground">{row.checklistName}</span>
                      ) : null}
                    </AppTableCell>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <span className="block truncate text-muted-foreground">{row.employeeLabel}</span>
                    </AppTableCell>
                    <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "overflow-visible text-right")}>
                      {row.daysUntil != null ? (
                        <Badge
                          variant="outline"
                          className={cn(
                            row.isOverdue && "border-[var(--status-bad-border)] text-[var(--status-bad-fg)]",
                            !row.isOverdue && row.daysUntil <= 3 && "border-[var(--status-warn-border)] text-[var(--status-warn-fg)]",
                          )}
                        >
                          {row.isOverdue
                            ? t("dashboard.manager.status.overdue")
                            : row.daysUntil === 0
                              ? t("dashboard.manager.status.today")
                              : `${row.daysUntil}d`}
                        </Badge>
                      ) : (
                        "—"
                      )}
                    </AppTableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </AppTable>
        </ManagerTablePanel>
      </div>

      <ManagerTablePanel
        title={t("dashboard.manager.expiringQualificationsTeam")}
        icon={Award}
        viewAllHref={`${Routes.hr.qualifications}?status=EXPIRING`}
        viewAllLabel={t("dashboard.manager.dashboard.viewAll")}
      >
        <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
          <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
            <TableRow>
              <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("dashboard.manager.dashboard.colQualification")}</AppTableHead>
              <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("dashboard.manager.dashboard.colEmployee")}</AppTableHead>
              <AppTableHead className={OVERVIEW_NUM_HEAD_CLASS}>{t("dashboard.manager.dashboard.colExpires")}</AppTableHead>
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {data.expiringQuals.length === 0 ? (
              <AppTableEmptyRow colSpan={3}>
                <Link href={`${Routes.hr.qualifications}?status=EXPIRING`} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                  {t("dashboard.manager.noQualificationsExpiring30d")}
                </Link>
              </AppTableEmptyRow>
            ) : (
              data.expiringQuals.map((row) => (
                <TableRow key={row.id}>
                  <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                    <Link
                      href={
                        row.employeeId
                          ? employeeDetailHref(row.employeeId)
                          : `${Routes.hr.qualifications}?status=EXPIRING`
                      }
                      className={LIST_TABLE_PRIMARY_LINK_CLASS}
                    >
                      {row.qualificationName}
                    </Link>
                  </AppTableCell>
                  <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                    <span className="block truncate text-muted-foreground">{row.employeeLabel}</span>
                  </AppTableCell>
                  <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "overflow-visible text-right")}>
                    <span className="block tabular-nums">{row.expiresAt}</span>
                    <Badge
                      variant="outline"
                      className={cn(
                        "mt-0.5",
                        row.isUrgent && "border-[var(--status-bad-border)] text-[var(--status-bad-fg)]",
                        !row.isUrgent && "border-[var(--status-warn-border)] text-[var(--status-warn-fg)]",
                      )}
                    >
                      {row.daysUntil === 0
                        ? t("dashboard.manager.status.today")
                        : `${row.daysUntil}d`}
                    </Badge>
                  </AppTableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </AppTable>
      </ManagerTablePanel>
    </div>
  );
}

function ManagerKpiCard({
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

function ManagerTablePanel({
  title,
  icon: Icon,
  children,
  viewAllHref,
  viewAllLabel,
  id,
}: {
  title: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  children: ReactNode;
  viewAllHref?: string;
  viewAllLabel?: string;
  id?: string;
}) {
  return (
    <section id={id} className={OVERVIEW_TABLE_PANEL_CLASS}>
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
