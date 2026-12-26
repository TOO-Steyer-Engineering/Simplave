"use client";

import type { ComponentType, ReactNode } from "react";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  Briefcase,
  Building2,
  CalendarClock,
  ClipboardList,
  Clock,
  FileText,
  MapPin,
  Package,
  User,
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
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { useT } from "@/i18n/useT";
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
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";
import { cn } from "@/lib/utils";
import {
  SelfServiceHubQuickActionDialogs,
  type SelfServiceQuickActionModal,
} from "./SelfServiceHubQuickActionDialogs";

export type SelfServiceHubData = {
  profile: {
    initials: string;
    fullName: string;
    employeeNumber: string | null;
    jobTitle: string | null;
    department: string | null;
    location: string | null;
    isActive: boolean;
  };
  signals: {
    expiringDocuments: number;
    expiringQualifications: number;
    openChecklists: number;
  };
  masterData: { label: string; value: string }[];
  contact: { label: string; value: string }[] | null;
  employment: { label: string; value: string }[] | null;
  checklists: {
    id: string;
    name: string;
    done: number;
    total: number;
    percent: number;
  }[];
  documents: {
    id: string;
    category: string;
    title: string;
    expiresAt: string | null;
    statusLabel: string;
    statusTone: "valid" | "warning" | "expired";
  }[];
  qualifications: {
    id: string;
    name: string;
    expiresAt: string | null;
    statusLabel: string;
    statusTone: "valid" | "warning" | "expired";
  }[];
};

type Props = {
  data: SelfServiceHubData;
  employeeId: string;
};

const QUICK_ACTION_CLASS =
  "ui-stat-card ui-card-hover group flex h-full min-h-[5.5rem] flex-col justify-between no-underline";

const OVERVIEW_STATUS_COL_CLASS =
  "min-w-[8rem] w-[8rem] text-xs font-medium leading-tight text-muted-foreground whitespace-normal";

const HUB_SPLIT_ACTION_CLASS =
  "inline-flex min-h-7 flex-1 items-center justify-center rounded-md border border-[color:var(--shell-border-strong)] px-2 text-xs font-medium text-[var(--shell-text-primary)] no-underline hover:bg-[var(--shell-muted-bg)]";

export function SelfServiceHubClient({ data, employeeId }: Props) {
  const t = useT();
  const [quickActionModal, setQuickActionModal] = useState<SelfServiceQuickActionModal>(null);
  const [docCategoryFilter, setDocCategoryFilter] = useState("");
  const [docStatusFilter, setDocStatusFilter] = useState("");
  const [qualStatusFilter, setQualStatusFilter] = useState("");

  const allLabel = t("projects.list.statusAll");

  const docCategoryFilterOptions = useMemo(() => {
    const cats = [...new Set(data.documents.map((d) => d.category))].sort();
    return [
      { value: "", label: allLabel },
      ...cats.map((c) => {
        const key = `selfService.documentCategories.${c}`;
        const translated = t(key);
        return { value: c, label: translated === key ? c : translated };
      }),
    ];
  }, [data.documents, allLabel, t]);

  const docStatusFilterOptions = useMemo(
    () => [
      { value: "", label: allLabel },
      { value: "valid", label: t("common.valid") },
      { value: "warning", label: t("common.expiring") },
      { value: "expired", label: t("common.expired") },
    ],
    [allLabel, t],
  );

  const qualStatusFilterOptions = docStatusFilterOptions;

  const filteredDocuments = useMemo(() => {
    return data.documents.filter((d) => {
      if (docCategoryFilter && d.category !== docCategoryFilter) return false;
      if (docStatusFilter && d.statusTone !== docStatusFilter) return false;
      return true;
    });
  }, [data.documents, docCategoryFilter, docStatusFilter]);

  const filteredQualifications = useMemo(() => {
    return data.qualifications.filter((q) => {
      if (qualStatusFilter && q.statusTone !== qualStatusFilter) return false;
      return true;
    });
  }, [data.qualifications, qualStatusFilter]);

  const quickActions = [
    {
      key: "leave",
      mode: "modal" as const,
      modal: "leave" as const,
      icon: CalendarClock,
      title: t("selfService.leave"),
      hint: t("selfService.hub.leaveHint"),
    },
    {
      key: "timetracking",
      mode: "link" as const,
      href: Routes.selfService.timetracking,
      icon: Clock,
      title: t("selfService.timeTracking"),
      hint: t("selfService.hub.timetrackingHint"),
    },
    {
      key: "assets",
      mode: "modal" as const,
      modal: "assets" as const,
      icon: Package,
      title: t("selfService.myEquipment"),
      hint: t("selfService.hub.assetsHint"),
    },
    {
      key: "qualifications",
      mode: "modal" as const,
      modal: "qualifications" as const,
      icon: Award,
      title: t("selfService.qualifications"),
      hint: t("selfService.hub.qualificationsHint"),
    },
  ];

  const hasSignals =
    data.signals.expiringDocuments > 0 ||
    data.signals.expiringQualifications > 0 ||
    data.signals.openChecklists > 0;

  return (
    <div className="w-full min-w-0 space-y-4">
      <ShellPageTitle title={t("selfService.title")} description={t("selfService.subtitle")} />

      <section className={OVERVIEW_PANEL_CLASS}>
        <div className="flex flex-wrap items-start gap-4">
          <span
            className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--theme-brand-primary)_16%,var(--shell-muted-bg))] text-base font-bold text-[color-mix(in_srgb,var(--theme-brand-primary)_70%,var(--shell-text-primary))]"
            aria-hidden
          >
            {data.profile.initials}
          </span>
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-[var(--shell-text-primary)]">{data.profile.fullName}</h2>
              <Badge variant={data.profile.isActive ? "secondary" : "outline"}>
                {data.profile.isActive ? t("common.active") : t("common.inactive")}
              </Badge>
            </div>
            <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
              {data.profile.employeeNumber ? (
                <span className="inline-flex items-center gap-1">
                  <User className="size-3.5 shrink-0 opacity-70" aria-hidden />
                  {data.profile.employeeNumber}
                </span>
              ) : null}
              {data.profile.jobTitle ? (
                <span className="inline-flex items-center gap-1">
                  <Briefcase className="size-3.5 shrink-0 opacity-70" aria-hidden />
                  {data.profile.jobTitle}
                </span>
              ) : null}
              {data.profile.department ? (
                <span className="inline-flex items-center gap-1">
                  <Building2 className="size-3.5 shrink-0 opacity-70" aria-hidden />
                  {data.profile.department}
                </span>
              ) : null}
              {data.profile.location ? (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5 shrink-0 opacity-70" aria-hidden />
                  {data.profile.location}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <section className={OVERVIEW_KPI_STRIP_CLASS} aria-labelledby="self-service-quick-actions">
        <h2 id="self-service-quick-actions" className="text-sm font-semibold text-[var(--shell-text-primary)]">
          {t("selfService.hub.quickActionsTitle")}
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {quickActions.map((action) => {
            const { key, icon: Icon, title, hint } = action;
            const cardContent = (
              <>
                <div className="flex items-start justify-between gap-2">
                  <span className="ui-stat-card-label line-clamp-2">{title}</span>
                  <Icon
                    className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-[var(--theme-brand-primary)]"
                    aria-hidden
                  />
                </div>
                <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{hint}</p>
              </>
            );

            if (key === "timetracking" && action.mode === "link") {
              return (
                <div key={key} className={QUICK_ACTION_CLASS}>
                  <div className="flex items-start justify-between gap-2">
                    <span className="ui-stat-card-label line-clamp-2">{title}</span>
                    <Icon
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                  </div>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      className={HUB_SPLIT_ACTION_CLASS}
                      onClick={() => setQuickActionModal("timetracking")}
                    >
                      {t("selfService.hub.listAction")}
                    </button>
                  </div>
                </div>
              );
            }

            if (action.mode === "link") {
              return (
                <Link key={key} href={action.href} className={QUICK_ACTION_CLASS}>
                  {cardContent}
                </Link>
              );
            }

            return (
              <button
                key={key}
                type="button"
                className={cn(QUICK_ACTION_CLASS, "cursor-pointer text-left")}
                onClick={() => setQuickActionModal(action.modal)}
              >
                {cardContent}
              </button>
            );
          })}
        </div>
      </section>

      {hasSignals ? (
        <section className={OVERVIEW_KPI_STRIP_CLASS} aria-labelledby="self-service-signals">
          <h2 id="self-service-signals" className="text-sm font-semibold text-[var(--shell-text-primary)]">
            {t("selfService.hub.signalsTitle")}
          </h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {data.signals.expiringDocuments > 0 ? (
              <SignalCard
                label={t("selfService.expiringDocuments", { count: String(data.signals.expiringDocuments) })}
                value={String(data.signals.expiringDocuments)}
                icon={FileText}
                tone="warning"
              />
            ) : null}
            {data.signals.expiringQualifications > 0 ? (
              <SignalCard
                label={t("selfService.expiringQualifications", { count: String(data.signals.expiringQualifications) })}
                value={String(data.signals.expiringQualifications)}
                icon={Award}
                tone="warning"
                onClick={() => setQuickActionModal("qualifications")}
              />
            ) : null}
            {data.signals.openChecklists > 0 ? (
              <SignalCard
                label={t("selfService.openChecklists")}
                value={String(data.signals.openChecklists)}
                icon={ClipboardList}
                tone="default"
              />
            ) : null}
          </div>
        </section>
      ) : null}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <HubDetailPanel title={t("selfService.masterData")} icon={User}>
          <dl className="divide-y divide-[var(--shell-border-subtle)]">
            {data.masterData.map((row) => (
              <DetailRow key={row.label} label={row.label} value={row.value} />
            ))}
          </dl>
        </HubDetailPanel>

        <HubDetailPanel title={t("selfService.contact")} icon={MapPin}>
          {data.contact && data.contact.length > 0 ? (
            <dl className="divide-y divide-[var(--shell-border-subtle)]">
              {data.contact.map((row) => (
                <DetailRow key={row.label} label={row.label} value={row.value} />
              ))}
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">{t("selfService.hub.noContactData")}</p>
          )}
        </HubDetailPanel>

        <HubDetailPanel title={t("selfService.currentEmployment")} icon={Briefcase}>
          {data.employment && data.employment.length > 0 ? (
            <dl className="divide-y divide-[var(--shell-border-subtle)]">
              {data.employment.map((row) => (
                <DetailRow key={row.label} label={row.label} value={row.value} />
              ))}
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">{t("selfService.noEmployment")}</p>
          )}
        </HubDetailPanel>

        <HubDetailPanel title={t("selfService.openChecklists")} icon={ClipboardList}>
          {data.checklists.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("selfService.noChecklists")}</p>
          ) : (
            <div className="space-y-3">
              {data.checklists.map((cl) => (
                <div key={cl.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate font-medium">{cl.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {cl.done}/{cl.total}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-[var(--shell-muted-bg)]">
                    <div
                      className="h-full rounded-full bg-[var(--theme-brand-primary)] transition-all"
                      style={{ width: `${cl.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </HubDetailPanel>
      </div>

      <HubDetailPanel
        title={t("selfService.myDocuments")}
        icon={FileText}
        viewAllHref={Routes.selfService.root}
        viewAllLabel={undefined}
      >
        <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
          <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
            <TableRow>
              <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                <AppTableColumnHeader
                  title={t("common.category")}
                  sortable={false}
                  filterValue={docCategoryFilter}
                  filterOptions={docCategoryFilterOptions}
                  onFilterChange={setDocCategoryFilter}
                  filterActive={Boolean(docCategoryFilter)}
                />
              </AppTableHead>
              <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                <AppTableColumnHeader title={t("common.title")} sortable={false} />
              </AppTableHead>
              <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                <AppTableColumnHeader title={t("selfService.validUntil")} sortable={false} />
              </AppTableHead>
              <AppTableHead className={OVERVIEW_STATUS_COL_CLASS}>
                <AppTableColumnHeader
                  title={t("common.status")}
                  sortable={false}
                  filterValue={docStatusFilter}
                  filterOptions={docStatusFilterOptions}
                  onFilterChange={setDocStatusFilter}
                  filterActive={Boolean(docStatusFilter)}
                />
              </AppTableHead>
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filteredDocuments.length === 0 ? (
              <AppTableEmptyRow colSpan={4}>{t("selfService.noDocuments")}</AppTableEmptyRow>
            ) : (
              filteredDocuments.map((row) => (
                <TableRow key={row.id}>
                  <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                    <span className="block truncate">{row.category}</span>
                  </AppTableCell>
                  <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                    <span className="block truncate font-medium">{row.title}</span>
                  </AppTableCell>
                  <AppTableCell className={LIST_TABLE_CELL_MONO_CLASS}>{row.expiresAt ?? "—"}</AppTableCell>
                  <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "overflow-visible")}>
                    <StatusBadge label={row.statusLabel} tone={row.statusTone} />
                  </AppTableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </AppTable>
      </HubDetailPanel>

      <HubDetailPanel
        title={t("selfService.myQualifications")}
        icon={Award}
        onViewAll={() => setQuickActionModal("qualifications")}
        viewAllLabel={t("selfService.hub.viewAll")}
      >
        <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
          <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
            <TableRow>
              <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                <AppTableColumnHeader title={t("selfService.qualifications")} sortable={false} />
              </AppTableHead>
              <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                <AppTableColumnHeader title={t("selfService.validUntil")} sortable={false} />
              </AppTableHead>
              <AppTableHead className={OVERVIEW_STATUS_COL_CLASS}>
                <AppTableColumnHeader
                  title={t("common.status")}
                  sortable={false}
                  filterValue={qualStatusFilter}
                  filterOptions={qualStatusFilterOptions}
                  onFilterChange={setQualStatusFilter}
                  filterActive={Boolean(qualStatusFilter)}
                />
              </AppTableHead>
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filteredQualifications.length === 0 ? (
              <AppTableEmptyRow colSpan={3}>{t("selfService.noQualifications")}</AppTableEmptyRow>
            ) : (
              filteredQualifications.map((row) => (
                <TableRow key={row.id}>
                  <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                    <span className="block truncate font-medium">{row.name}</span>
                  </AppTableCell>
                  <AppTableCell className={LIST_TABLE_CELL_MONO_CLASS}>{row.expiresAt ?? "—"}</AppTableCell>
                  <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "overflow-visible")}>
                    <StatusBadge label={row.statusLabel} tone={row.statusTone} />
                  </AppTableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </AppTable>
      </HubDetailPanel>

      <p className="text-sm text-muted-foreground">{t("selfService.changeRequest")}</p>

      <SelfServiceHubQuickActionDialogs
        open={quickActionModal}
        onOpenChange={setQuickActionModal}
        employeeId={employeeId}
      />
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-0.5 py-2.5 sm:grid-cols-[9rem_1fr] sm:gap-3">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-sm text-[var(--shell-text-primary)]">{value}</dd>
    </div>
  );
}

function StatusBadge({ label, tone }: { label: string; tone: "valid" | "warning" | "expired" }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        tone === "expired" && "border-[var(--status-bad-border)] text-[var(--status-bad-fg)]",
        tone === "warning" && "border-[var(--status-warn-border)] text-[var(--status-warn-fg)]",
      )}
    >
      {label}
    </Badge>
  );
}

function SignalCard({
  label,
  value,
  icon: Icon,
  tone,
  href,
  onClick,
}: {
  label: string;
  value: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  tone: "default" | "warning";
  href?: string;
  onClick?: () => void;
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

  const className = "ui-stat-card flex h-full min-h-[5rem] flex-col justify-between";

  if (href) {
    return (
      <Link href={href} className={cn(className, "ui-card-hover cursor-pointer no-underline")}>
        {content}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cn(className, "ui-card-hover cursor-pointer text-left")}>
        {content}
      </button>
    );
  }

  return <div className={className}>{content}</div>;
}

function HubDetailPanel({
  title,
  icon: Icon,
  children,
  viewAllHref,
  viewAllLabel,
  onViewAll,
}: {
  title: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  children: ReactNode;
  viewAllHref?: string;
  viewAllLabel?: string;
  onViewAll?: () => void;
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
        ) : onViewAll && viewAllLabel ? (
          <button type="button" onClick={onViewAll} className={shellInlineLinkClasses("shrink-0 text-xs")}>
            {viewAllLabel}
          </button>
        ) : null}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
