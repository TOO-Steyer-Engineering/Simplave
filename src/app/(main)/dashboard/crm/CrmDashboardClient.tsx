"use client";

import type { ComponentType } from "react";
import Link from "next/link";
import {
  Flame,
  Handshake,
  Kanban,
  Percent,
  Sparkles,
  TrendingUp,
  Users,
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
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { crmScoreBandLabelKey } from "@/lib/crm/lead-scoring";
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
  OVERVIEW_TABLE_PANEL_CLASS,
} from "@/lib/ui/overview-dashboard-patterns";
import { cn } from "@/lib/utils";

export type CrmDashboardData = {
  newLeadsCount: number;
  hotLeadsCount: number;
  openOffersCount: number;
  staleOffersCount: number;
  winRatePercent: number;
  forecastMinor: number;
  pipelineByStage: { label: string; count: number }[];
  volumeByMonth: { month: string; valueMinor: number }[];
  successByOwner: { label: string; won: number; total: number }[];
};

type Props = {
  data: CrmDashboardData;
};

const KPI_CARD_CLASS = "ui-stat-card ui-card-hover flex h-full min-h-[5.5rem] flex-col justify-between";

export function CrmDashboardClient({ data }: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();

  const pipelineTotal = data.pipelineByStage.reduce((sum, row) => sum + row.count, 0);
  const pipelineMax = Math.max(1, ...data.pipelineByStage.map((row) => row.count));
  const volumeMax = Math.max(1, ...data.volumeByMonth.map((row) => row.valueMinor));

  const forecastFormatted = fmt.currency(data.forecastMinor);

  const kpis = [
    {
      key: "newLeads",
      label: t("crm.dashboard.newLeads"),
      value: String(data.newLeadsCount),
      icon: Sparkles,
      tone: "default" as const,
      href: Routes.crm.leads,
    },
    {
      key: "hotLeads",
      label: t("crm.dashboard.hotLeads"),
      value: String(data.hotLeadsCount),
      icon: Flame,
      tone: data.hotLeadsCount > 0 ? ("warning" as const) : ("default" as const),
      href: Routes.crm.leads,
    },
    {
      key: "openOffers",
      label: t("crm.dashboard.openOffers"),
      value: String(data.openOffersCount),
      icon: Handshake,
      tone: "default" as const,
      href: Routes.crm.opportunities,
    },
    {
      key: "staleOffers",
      label: t("crm.dashboard.staleOffers"),
      value: String(data.staleOffersCount),
      icon: Handshake,
      tone: data.staleOffersCount > 0 ? ("warning" as const) : ("default" as const),
      href: Routes.crm.opportunities,
    },
    {
      key: "winRate",
      label: t("crm.dashboard.winRate"),
      value: `${data.winRatePercent}%`,
      icon: Percent,
      tone: "default" as const,
    },
    {
      key: "forecast",
      label: t("crm.dashboard.forecast"),
      value: forecastFormatted,
      icon: TrendingUp,
      tone: "default" as const,
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-4">
      <ShellPageTitle title={t("crm.dashboard.title")} />

      <section className={OVERVIEW_KPI_STRIP_CLASS} aria-labelledby="crm-dashboard-kpi-strip">
        <h2
          id="crm-dashboard-kpi-strip"
          className="text-sm font-semibold text-[var(--shell-text-primary)]"
        >
          {t("crm.dashboard.kpiStripTitle")}
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          {kpis.map(({ key, ...kpi }) => (
            <CrmKpiCard key={key} {...kpi} />
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-2">
        <CrmDashboardTablePanel title={t("crm.dashboard.pipelineByStage")} icon={Kanban}>
          <AppTable
            scrollable={false}
           
            className={LIST_TABLE_WIDTH_CLASS}
          >
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("crm.leads.stage")}</AppTableHead>
                <AppTableHead className={cn(LIST_TABLE_HEAD_CLASS, "w-[88px] text-right")}>
                  {t("crm.dashboard.colCount")}
                </AppTableHead>
                <AppTableHead className={cn(LIST_TABLE_HEAD_CLASS, "w-[140px]")}>
                  {t("crm.dashboard.colShare")}
                </AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {data.pipelineByStage.length === 0 ? (
                <AppTableEmptyRow colSpan={3}>{t("common.noResults")}</AppTableEmptyRow>
              ) : (
                data.pipelineByStage.map((row) => {
                  const share =
                    pipelineTotal > 0 ? Math.round((row.count / pipelineTotal) * 100) : 0;
                  const barWidth = Math.round((row.count / pipelineMax) * 100);
                  return (
                    <TableRow key={row.label}>
                      <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                        <span className="block truncate font-medium">{row.label}</span>
                      </AppTableCell>
                      <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-right tabular-nums")}>
                        <Badge variant="secondary">{row.count}</Badge>
                      </AppTableCell>
                      <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                        <div className="flex min-w-0 items-center gap-2">
                          <div
                            className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
                            role="presentation"
                          >
                            <div
                              className="h-full rounded-full bg-primary/70 transition-[width] duration-200 ease-out motion-reduce:transition-none"
                              style={{ width: `${barWidth}%` }}
                            />
                          </div>
                          <span className="w-9 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                            {share}%
                          </span>
                        </div>
                      </AppTableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </AppTable>
        </CrmDashboardTablePanel>

        <CrmDashboardTablePanel title={t("crm.dashboard.volumeByMonth")} icon={TrendingUp}>
          <AppTable
            scrollable={false}
           
            className={LIST_TABLE_WIDTH_CLASS}
          >
            <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
              <TableRow>
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("crm.dashboard.colMonth")}</AppTableHead>
                <AppTableHead className={cn(LIST_TABLE_HEAD_CLASS, "text-right")}>
                  {t("crm.dashboard.colVolume")}
                </AppTableHead>
                <AppTableHead className={cn(LIST_TABLE_HEAD_CLASS, "w-[140px]")}>
                  {t("crm.dashboard.colShare")}
                </AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {data.volumeByMonth.length === 0 ? (
                <AppTableEmptyRow colSpan={3}>{t("common.noResults")}</AppTableEmptyRow>
              ) : (
                data.volumeByMonth.map((row) => {
                  const barWidth = Math.round((row.valueMinor / volumeMax) * 100);
                  const formatted = fmt.currency(row.valueMinor);
                  return (
                    <TableRow key={row.month}>
                      <AppTableCell className={LIST_TABLE_CELL_MONO_CLASS}>{row.month}</AppTableCell>
                      <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-right font-medium tabular-nums")}>
                        {formatted}
                      </AppTableCell>
                      <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                        <div
                          className="h-2 overflow-hidden rounded-full bg-muted"
                          role="presentation"
                        >
                          <div
                            className="h-full rounded-full bg-[var(--status-ok)]/70 transition-[width] duration-200 ease-out motion-reduce:transition-none"
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                      </AppTableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </AppTable>
        </CrmDashboardTablePanel>
      </div>

      <CrmDashboardTablePanel title={t("crm.dashboard.successByOwner")} icon={Users}>
        <AppTable
          scrollable={false}
         
          className={LIST_TABLE_WIDTH_CLASS}
        >
          <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
            <TableRow>
              <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t("crm.leads.owner")}</AppTableHead>
              <AppTableHead className={cn(LIST_TABLE_HEAD_CLASS, "w-[120px] text-right")}>
                {t("crm.dashboard.colWon")}
              </AppTableHead>
              <AppTableHead className={cn(LIST_TABLE_HEAD_CLASS, "w-[120px] text-right")}>
                {t("crm.dashboard.colCount")}
              </AppTableHead>
              <AppTableHead className={cn(LIST_TABLE_HEAD_CLASS, "w-[140px] text-right")}>
                {t("crm.dashboard.winRate")}
              </AppTableHead>
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {data.successByOwner.length === 0 ? (
              <AppTableEmptyRow colSpan={4}>{t("common.noResults")}</AppTableEmptyRow>
            ) : (
              data.successByOwner.map((row) => {
                const rate = row.total > 0 ? Math.round((row.won / row.total) * 100) : 0;
                return (
                  <TableRow key={row.label}>
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <span className="block truncate font-medium">{row.label}</span>
                    </AppTableCell>
                    <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-right tabular-nums")}>
                      {row.won}
                    </AppTableCell>
                    <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-right tabular-nums text-muted-foreground")}>
                      {row.total}
                    </AppTableCell>
                    <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-right")}>
                      <Badge variant={rate >= 50 ? "default" : "secondary"}>{rate}%</Badge>
                    </AppTableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </AppTable>
      </CrmDashboardTablePanel>
    </div>
  );
}

type KpiTone = "default" | "warning";

function CrmKpiCard({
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

function CrmDashboardTablePanel({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  children: React.ReactNode;
}) {
  return (
    <section className={cn(OVERVIEW_TABLE_PANEL_CLASS, "h-full")}>
      <div className="flex items-center gap-2">
        <Icon className="size-4 text-muted-foreground" aria-hidden />
        <h2 className="text-sm font-semibold text-[var(--shell-text-primary)]">{title}</h2>
      </div>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col [&>div]:h-full">{children}</div>
    </section>
  );
}

export function CrmScoreBandBadge({ band }: { band: string }) {
  const t = useT();
  const variant =
    band === "high_close" ? "default" : band === "hot" ? "destructive" : "secondary";
  return <Badge variant={variant}>{t(crmScoreBandLabelKey(band))}</Badge>;
}
