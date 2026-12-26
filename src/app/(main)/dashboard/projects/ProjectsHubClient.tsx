"use client";

import type { ComponentType } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  Clock,
  FileCheck,
  FolderKanban,
  Star,
} from "lucide-react";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { Badge } from "@/components/ui/badge";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableContextRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { useT } from "@/i18n/useT";
import type { ProjectsHubDashboardKpis } from "@/lib/projects/projects-dashboard-hub-kpis";
import { Routes } from "@/lib/routes";
import {
  LIST_TABLE_CELL_CLASS,
  LIST_TABLE_CELL_MONO_CLASS,
  LIST_TABLE_HEAD_CLASS,
  LIST_TABLE_HEADER_STICKY_CLASS,
  LIST_TABLE_WIDTH_CLASS,
} from "@/lib/ui/list-table-patterns";
import {
  OVERVIEW_KPI_STRIP_CLASS,
  OVERVIEW_PANEL_CLASS,
  OVERVIEW_TABLE_PANEL_CLASS,
} from "@/lib/ui/overview-dashboard-patterns";
import { cn } from "@/lib/utils";

type ProjectItem = { id: string; code: string | null; name: string; is_active: boolean };

type Props = {
  activeCount: number;
  archivedCount: number;
  recentProjects: ProjectItem[];
  favoriteProjects: ProjectItem[];
  hubKpis: ProjectsHubDashboardKpis;
};

const KPI_CARD_CLASS = "ui-stat-card ui-card-hover flex h-full min-h-[5.5rem] flex-col justify-between";
const KPI_GRID_CLASS = "mt-2 grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4";
const KPI_SIGNALS_GRID_CLASS = "mt-2 grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-2";

export function ProjectsHubClient({
  activeCount,
  archivedCount,
  recentProjects,
  favoriteProjects,
  hubKpis,
}: Props) {
  const t = useT();

  const signalKpis = [
    {
      key: "overdueMilestones",
      label: t("projects.hub.overdueOpenMilestonesLabel"),
      value: String(hubKpis.overdueOpenMilestones),
      icon: AlertTriangle,
      tone:
        hubKpis.overdueOpenMilestones > 0 ? ("warning" as const) : ("default" as const),
      href: `${Routes.projects.reportsMilestones}?overdue=yes`,
    },
    {
      key: "pendingApprovals",
      label: t("projects.hub.pendingInvoiceApprovalsLabel"),
      value: String(hubKpis.pendingInvoiceApprovals),
      icon: FileCheck,
      tone:
        hubKpis.pendingInvoiceApprovals > 0 ? ("warning" as const) : ("default" as const),
      href: `${Routes.finance.invoices}?approvalPending=1`,
    },
  ];

  const portfolioKpis = [
    {
      key: "active",
      label: t("projects.hub.activeProjects"),
      value: String(activeCount),
      icon: FolderKanban,
      tone: "default" as const,
      href: Routes.projects.list,
    },
    {
      key: "archived",
      label: t("projects.hub.archived"),
      value: String(archivedCount),
      icon: Archive,
      tone: "default" as const,
      href: Routes.projects.list,
    },
    {
      key: "recent",
      label: t("projects.hub.recentTitle"),
      value: String(recentProjects.length),
      icon: Clock,
      tone: "default" as const,
      href: Routes.projects.recent,
    },
    {
      key: "favorites",
      label: t("projects.hub.favoritesTitle"),
      value: String(favoriteProjects.length),
      icon: Star,
      tone: "default" as const,
      href: Routes.projects.favorites,
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-4">
      <ShellPageTitle title={t("projects.title")} />

      <section className={OVERVIEW_KPI_STRIP_CLASS} aria-labelledby="projects-hub-kpi-strip">
        <h2
          id="projects-hub-kpi-strip"
          className="text-sm font-semibold text-[var(--shell-text-primary)]"
        >
          {t("projects.hub.kpiStripTitle")}
        </h2>

        <div>
          <h3 className="text-xs font-medium text-muted-foreground">
            {t("projects.hub.kpiSignalsTitle")}
          </h3>
          <div className={KPI_SIGNALS_GRID_CLASS}>
            {signalKpis.map(({ key, ...kpi }) => (
              <ProjectsKpiCard key={key} {...kpi} />
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-medium text-muted-foreground">
            {t("projects.hub.kpiPortfolioTitle")}
          </h3>
          <div className={KPI_GRID_CLASS}>
            {portfolioKpis.map(({ key, ...kpi }) => (
              <ProjectsKpiCard key={key} {...kpi} />
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ProjectsDashboardTablePanel title={t("projects.hub.recentTitle")} icon={Clock}>
          <ProjectListTable
            projects={recentProjects}
            emptyLabel={t("projects.hub.noRecent")}
            nameLabel={t("common.name")}
            codeLabel={t("common.code")}
            statusLabel={t("common.status")}
            activeLabel={t("projects.list.filterActive")}
            archivedLabel={t("projects.list.filterArchived")}
          />
        </ProjectsDashboardTablePanel>

        <ProjectsDashboardTablePanel title={t("projects.hub.favoritesTitle")} icon={Star}>
          <ProjectListTable
            projects={favoriteProjects}
            emptyLabel={t("projects.hub.noFavorites")}
            nameLabel={t("common.name")}
            codeLabel={t("common.code")}
            statusLabel={t("common.status")}
            activeLabel={t("projects.list.filterActive")}
            archivedLabel={t("projects.list.filterArchived")}
          />
        </ProjectsDashboardTablePanel>
      </div>

      <ProjectsDashboardTablePanel title={t("projectReports.title")} icon={FolderKanban}>
        <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
          <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
            <TableRow>
              <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("common.name")}</AppTableHead>
              <AppTableHead className={cn(LIST_TABLE_HEAD_CLASS, "w-[120px] text-right")}>
                {t("common.actions")}
              </AppTableHead>
            </TableRow>
          </AppTableHeader>
          <TableBody>
            <ProjectReportLinkRow
              label={t("projectReports.title")}
              comingSoon
            />
            <ProjectReportLinkRow
              label={t("projectReports.milestones")}
              href={Routes.projects.reportsMilestones}
            />
            <ProjectReportLinkRow
              label={t("projectReports.status")}
              href={Routes.projects.reportsStatus}
            />
          </TableBody>
        </AppTable>
      </ProjectsDashboardTablePanel>
    </div>
  );
}

type KpiTone = "default" | "warning";

function ProjectsKpiCard({
  label,
  value,
  icon: Icon,
  tone,
  href,
}: {
  label: string;
  value: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  tone: KpiTone;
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

function ProjectsDashboardTablePanel({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  children: React.ReactNode;
}) {
  return (
    <section className={OVERVIEW_TABLE_PANEL_CLASS}>
      <div className="flex items-center gap-2">
        <Icon className="size-4 text-muted-foreground" aria-hidden />
        <h2 className="text-sm font-semibold text-[var(--shell-text-primary)]">{title}</h2>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function ProjectListTable({
  projects,
  emptyLabel,
  nameLabel,
  codeLabel,
  statusLabel,
  activeLabel,
  archivedLabel,
}: {
  projects: ProjectItem[];
  emptyLabel: string;
  nameLabel: string;
  codeLabel: string;
  statusLabel: string;
  activeLabel: string;
  archivedLabel: string;
}) {
  const t = useT();

  return (
    <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
      <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
        <TableRow>
          <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{nameLabel}</AppTableHead>
          <AppTableHead className={cn(LIST_TABLE_HEAD_CLASS, "w-[100px]")}>{codeLabel}</AppTableHead>
          <AppTableHead className={cn(LIST_TABLE_HEAD_CLASS, "w-[120px] text-right")}>
            {statusLabel}
          </AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {projects.length === 0 ? (
          <AppTableEmptyRow colSpan={3}>{emptyLabel}</AppTableEmptyRow>
        ) : (
          projects.map((project) => {
            const rowActions: ListTableRowAction[] = [
              {
                id: "open",
                label: t("projects.list.open"),
                onSelect: () => {
                  window.location.href = Routes.projects.project(project.id);
                },
              },
            ];

            return (
            <AppTableContextRow key={project.id} contextMenuActions={rowActions}>
              <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                <Link
                  href={Routes.projects.project(project.id)}
                  className="block truncate font-medium ui-link"
                >
                  {project.name}
                </Link>
              </AppTableCell>
              <AppTableCell className={LIST_TABLE_CELL_MONO_CLASS}>
                {project.code ?? "—"}
              </AppTableCell>
              <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-right")}>
                <Badge variant={project.is_active ? "default" : "secondary"}>
                  {project.is_active ? activeLabel : archivedLabel}
                </Badge>
              </AppTableCell>
            </AppTableContextRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );
}

function ProjectReportLinkRow({
  label,
  href,
  comingSoon,
}: {
  label: string;
  href?: string;
  comingSoon?: boolean;
}) {
  const t = useT();
  return (
    <TableRow>
      <AppTableCell className={LIST_TABLE_CELL_CLASS}>
        {comingSoon || !href ? (
          <span className="block truncate font-medium text-[var(--shell-text-primary)]">
            {label}
            <span className="ml-2 text-xs font-normal text-muted-foreground">{t("common.comingSoon")}</span>
          </span>
        ) : (
          <Link href={href} className="block truncate font-medium ui-link">
            {label}
          </Link>
        )}
      </AppTableCell>
      <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-right text-muted-foreground")}>
        {comingSoon || !href ? t("common.comingSoon") : t("common.details")}
      </AppTableCell>
    </TableRow>
  );
}
