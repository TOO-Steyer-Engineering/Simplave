import type { ManagementLayerPageData } from "@/lib/finance/finance-management-layer-loader";

export type ManagementLayerGroupKey =
  | "primary"
  | "deepDive"
  | "positioning"
  | "specialist"
  | "operational";

export type ManagementLayerTableRow = {
  id: string;
  groupKey: ManagementLayerGroupKey;
  groupLabel: string;
  route: string;
  moduleLabel: string;
  roleLabel: string;
  note: string;
  href: string;
  searchText: string;
};

type Labels = {
  primaryTitle: string;
  deepDiveTitle: string;
  positioningTitle: string;
  specialistTitle: string;
  operationalTitle: string;
  entryBadge: string;
  secondaryEntryNote: string;
  deepDiveBadge: string;
  deepDiveRoleLine: string;
  positioningBadge: string;
  positioningRoleLine: string;
  specialistBadge: string;
  operationalIntro: string;
  entryRoleLinePrimary: string;
  entryRoleLineSecondary: string;
  drilldownBadge: string;
};

function rowSearchText(parts: (string | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

export function buildManagementLayerTableRows(
  data: ManagementLayerPageData,
  routeTitles: Record<string, string>,
  labels: Labels,
): ManagementLayerTableRow[] {
  const qs = data.queryString ? `?${data.queryString}` : "";
  const rows: ManagementLayerTableRow[] = [];

  for (const entry of data.primaryEntries) {
    rows.push({
      id: `primary-${entry.route}`,
      groupKey: "primary",
      groupLabel: labels.primaryTitle,
      route: entry.route,
      moduleLabel: routeTitles[entry.route] ?? entry.route,
      roleLabel: entry.topLevelTauglich ? labels.entryBadge : labels.secondaryEntryNote,
      note: entry.topLevelTauglich ? labels.entryRoleLinePrimary : labels.entryRoleLineSecondary,
      href: `${entry.route}${qs}`,
      searchText: rowSearchText([
        labels.primaryTitle,
        routeTitles[entry.route],
        entry.topLevelTauglich ? labels.entryBadge : labels.secondaryEntryNote,
      ]),
    });
  }

  for (const entry of data.deepDiveEntries) {
    rows.push({
      id: `deepDive-${entry.route}`,
      groupKey: "deepDive",
      groupLabel: labels.deepDiveTitle,
      route: entry.route,
      moduleLabel: routeTitles[entry.route] ?? entry.route,
      roleLabel: labels.deepDiveBadge,
      note: labels.deepDiveRoleLine,
      href: `${entry.route}${qs}`,
      searchText: rowSearchText([
        labels.deepDiveTitle,
        routeTitles[entry.route],
        labels.deepDiveBadge,
      ]),
    });
  }

  for (const entry of data.readOnlyPositioningEntries) {
    rows.push({
      id: `positioning-${entry.route}`,
      groupKey: "positioning",
      groupLabel: labels.positioningTitle,
      route: entry.route,
      moduleLabel: routeTitles[entry.route] ?? entry.route,
      roleLabel: labels.positioningBadge,
      note: labels.positioningRoleLine,
      href: `${entry.route}${qs}`,
      searchText: rowSearchText([
        labels.positioningTitle,
        routeTitles[entry.route],
        labels.positioningBadge,
      ]),
    });
  }

  for (const route of data.specialistRoutes) {
    rows.push({
      id: `specialist-${route}`,
      groupKey: "specialist",
      groupLabel: labels.specialistTitle,
      route,
      moduleLabel: routeTitles[route] ?? route,
      roleLabel: labels.specialistBadge,
      note: labels.operationalIntro,
      href: `${route}${qs}`,
      searchText: rowSearchText([labels.specialistTitle, routeTitles[route], labels.specialistBadge]),
    });
  }

  for (const route of data.operationalRoutes) {
    rows.push({
      id: `operational-${route}`,
      groupKey: "operational",
      groupLabel: labels.operationalTitle,
      route,
      moduleLabel: routeTitles[route] ?? route,
      roleLabel: labels.drilldownBadge,
      note: labels.operationalIntro,
      href: `${route}${qs}`,
      searchText: rowSearchText([labels.operationalTitle, routeTitles[route], labels.drilldownBadge]),
    });
  }

  return rows;
}

const GROUP_ORDER: Record<ManagementLayerGroupKey, number> = {
  primary: 0,
  deepDive: 1,
  positioning: 2,
  specialist: 3,
  operational: 4,
};

export function annotateManagementLayerGroupSpans(
  rows: readonly ManagementLayerTableRow[],
): (ManagementLayerTableRow & { showGroupCell: boolean; groupRowSpan: number })[] {
  const groupCounts = new Map<string, number>();
  for (const row of rows) {
    groupCounts.set(row.groupKey, (groupCounts.get(row.groupKey) ?? 0) + 1);
  }

  const seen = new Set<string>();
  return rows.map((row) => {
    const showGroupCell = !seen.has(row.groupKey);
    if (showGroupCell) seen.add(row.groupKey);
    return {
      ...row,
      showGroupCell,
      groupRowSpan: groupCounts.get(row.groupKey) ?? 1,
    };
  });
}

export function defaultManagementLayerGroupOrder(a: ManagementLayerTableRow, b: ManagementLayerTableRow): number {
  return GROUP_ORDER[a.groupKey] - GROUP_ORDER[b.groupKey];
}
