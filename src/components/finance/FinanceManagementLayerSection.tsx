import Link from "next/link";
import type { ManagementLayerPageData } from "@/lib/finance/finance-management-layer-loader";
import { CentralSteeringModuleShell } from "@/components/finance/CentralSteeringModuleShell";
import { FinanceBoundaryCallout } from "@/components/finance/FinanceBoundaryCallout";

type Labels = {
  primaryTitle: string;
  primaryIntro: string;
  positioningTitle: string;
  positioningIntro: string;
  positioningBadge: string;
  positioningRoleLine: string;
  deepDiveTitle: string;
  deepDiveIntro: string;
  deepDiveBadge: string;
  deepDiveRoleLine: string;
  specialistTitle: string;
  specialistIntro: string;
  operationalTitle: string;
  operationalIntro: string;
  filterPanelTitle: string;
  filterPanelIntro: string;
  globalFilters: string;
  moduleFilters: string;
  entryBadge: string;
  secondaryEntryNote: string;
  specialistBadge: string;
  drilldownBadge: string;
  pageNote: string;
  entryRoleLinePrimary: string;
  entryRoleLineSecondary: string;
  filterPanelSelfNote: string;
  iaPrinciplesTitle: string;
  iaPrinciplesIntro: string;
  iaPrinciple1: string;
  iaPrinciple2: string;
  iaPrinciple3: string;
  iaPrinciple4: string;
};

export function FinanceManagementLayerSection({
  data,
  labels,
  routeTitles,
  filterGlobalLines,
  filterModuleLines,
}: {
  data: ManagementLayerPageData;
  labels: Labels;
  routeTitles: Record<string, string>;
  filterGlobalLines: readonly string[];
  filterModuleLines: readonly string[];
}) {
  const qs = data.queryString ? `?${data.queryString}` : "";

  return (
    <div className="w-full min-w-0 space-y-6">
      <FinanceBoundaryCallout variant="boundary">
        <p className="font-medium">{labels.pageNote}</p>
      </FinanceBoundaryCallout>

      <CentralSteeringModuleShell variant="snapshot" title={labels.primaryTitle} description={labels.primaryIntro}>
        <ul className="space-y-2">
          {data.primaryEntries.map((e) => (
            <li key={e.route}>
              <Link
                href={`${e.route}${qs}`}
                className="flex flex-wrap items-baseline justify-between gap-2 rounded-[5px] border border-[var(--shell-border-subtle)] px-3 py-2 text-sm hover:border-[var(--theme-brand-callout-border)] dark:hover:border-[var(--theme-brand-primary)]"
              >
                <span className="font-medium text-[var(--theme-ink)] dark:text-[var(--theme-ink)]">
                  {routeTitles[e.route] ?? e.route}
                </span>
                <span className="text-xs text-[var(--shell-text-muted)]">
                  {e.topLevelTauglich ? labels.entryBadge : labels.secondaryEntryNote}
                </span>
              </Link>
              <p className="text-xs text-[var(--shell-text-muted)] pl-3 mt-0.5">
                {e.topLevelTauglich ? labels.entryRoleLinePrimary : labels.entryRoleLineSecondary}
              </p>
            </li>
          ))}
        </ul>
      </CentralSteeringModuleShell>

      <CentralSteeringModuleShell variant="snapshot" title={labels.deepDiveTitle} description={labels.deepDiveIntro}>
        <ul className="space-y-2">
          {data.deepDiveEntries.map((e) => (
            <li key={e.route}>
              <Link
                href={`${e.route}${qs}`}
                className="flex flex-wrap items-baseline justify-between gap-2 rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/80 px-3 py-2 text-sm hover:border-[var(--theme-brand-callout-border)] dark:hover:border-[var(--theme-brand-primary)]"
              >
                <span className="font-medium text-[var(--theme-ink)] dark:text-[var(--theme-ink)]">
                  {routeTitles[e.route] ?? e.route}
                </span>
                <span className="text-xs text-[var(--shell-text-secondary)]">{labels.deepDiveBadge}</span>
              </Link>
              <p className="mt-0.5 pl-3 text-xs text-[var(--shell-text-muted)]">{labels.deepDiveRoleLine}</p>
            </li>
          ))}
        </ul>
      </CentralSteeringModuleShell>

      <CentralSteeringModuleShell variant="snapshot" title={labels.positioningTitle} description={labels.positioningIntro}>
        <ul className="space-y-2">
          {data.readOnlyPositioningEntries.map((e) => (
            <li key={e.route}>
              <Link
                href={`${e.route}${qs}`}
                className="flex flex-wrap items-baseline justify-between gap-2 rounded-[5px] border border-[var(--shell-border-subtle)] border-dashed px-3 py-2 text-sm hover:border-[var(--theme-brand-callout-border)] dark:hover:border-[var(--theme-brand-primary)]"
              >
                <span className="font-medium text-[var(--theme-ink)] dark:text-[var(--theme-ink)]">
                  {routeTitles[e.route] ?? e.route}
                </span>
                <span className="text-xs text-[var(--shell-text-muted)]">{labels.positioningBadge}</span>
              </Link>
              <p className="text-xs text-[var(--shell-text-muted)] pl-3 mt-0.5">{labels.positioningRoleLine}</p>
            </li>
          ))}
        </ul>
      </CentralSteeringModuleShell>

      <CentralSteeringModuleShell variant="snapshot" title={labels.specialistTitle} description={labels.specialistIntro}>
        <ul className="space-y-2">
          {data.specialistRoutes.map((r) => (
            <li key={r}>
              <Link
                href={`${r}${qs}`}
                className="block rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]/50 px-3 py-2 text-sm font-medium text-[var(--status-warn-fg)] hover:border-[var(--status-warn)]"
              >
                {routeTitles[r] ?? r} — {labels.specialistBadge}
              </Link>
            </li>
          ))}
        </ul>
      </CentralSteeringModuleShell>

      <CentralSteeringModuleShell variant="snapshot" title={labels.operationalTitle} description={labels.operationalIntro}>
        <ul className="grid gap-2 sm:grid-cols-2">
          {data.operationalRoutes.map((r) => (
            <li key={r}>
              <Link
                href={`${r}${qs}`}
                className="block rounded-[5px] border border-[var(--shell-border-subtle)] px-3 py-2 text-sm text-[var(--shell-text-primary)] hover:border-[var(--theme-brand-callout-border)]"
              >
                {routeTitles[r] ?? r}{" "}
                <span className="text-xs text-[var(--shell-text-muted)]">({labels.drilldownBadge})</span>
              </Link>
            </li>
          ))}
        </ul>
      </CentralSteeringModuleShell>

      <FinanceBoundaryCallout variant="neutralInfo">
        <p className="font-medium text-[var(--shell-text-primary)]">{labels.iaPrinciplesTitle}</p>
        <p className="mt-1 text-xs text-[var(--shell-text-secondary)]">{labels.iaPrinciplesIntro}</p>
        <ul className="mt-2 list-disc pl-5 space-y-1 text-xs text-[var(--shell-text-secondary)]">
          <li>{labels.iaPrinciple1}</li>
          <li>{labels.iaPrinciple2}</li>
          <li>{labels.iaPrinciple3}</li>
          <li>{labels.iaPrinciple4}</li>
        </ul>
      </FinanceBoundaryCallout>

      <CentralSteeringModuleShell variant="snapshot" title={labels.filterPanelTitle} description={labels.filterPanelIntro}>
        <div className="space-y-3 text-sm text-[var(--shell-text-secondary)]">
          <div>
            <p className="font-medium text-[var(--shell-text-primary)]">{labels.globalFilters}</p>
            <ul className="mt-1 list-disc pl-5 space-y-1 text-xs">
              {filterGlobalLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-medium text-[var(--shell-text-primary)]">{labels.moduleFilters}</p>
            <ul className="mt-1 list-disc pl-5 space-y-1 text-xs">
              {filterModuleLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-[var(--status-warn-fg)]">{labels.filterPanelSelfNote}</p>
        </div>
      </CentralSteeringModuleShell>
    </div>
  );
}
