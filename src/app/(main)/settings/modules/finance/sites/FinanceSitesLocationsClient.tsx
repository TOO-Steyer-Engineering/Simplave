"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { useFinanceSitesListLayout } from "@/lib/finance/use-finance-sites-list-layout";
import type { FinanceSitesBrowseColumnId } from "@/lib/finance/use-finance-sites-list-layout";
import { useT } from "@/i18n/useT";
import { FinanceSitesLocationsBrowseTable } from "./FinanceSitesLocationsBrowseTable";
import { updateFinanceSiteLocationAction } from "./actions";

export type SiteRow = {
  id: string;
  code: string;
  name: string;
  location_id: string | null;
};

export type LocationOption = { id: string; name: string };

export function FinanceSitesLocationsClient({
  sites,
  locations,
  canConfigure,
}: {
  sites: SiteRow[];
  locations: LocationOption[];
  canConfigure: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [local, setLocal] = useState<Record<string, string>>(() => {
    const m: Record<string, string> = {};
    for (const s of sites) {
      m[s.id] = s.location_id ?? "";
    }
    return m;
  });

  const tableLayout = useFinanceSitesListLayout("easy-erp:finance-sites", t, canConfigure);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sites;
    return sites.filter((s) => {
      const locName = s.location_id
        ? locations.find((l) => l.id === s.location_id)?.name
        : null;
      return [s.code, s.name, s.id, locName, local[s.id]]
        .some((field) => field?.toLowerCase().includes(q));
    });
  }, [sites, locations, local, query]);

  function apply(siteId: string) {
    setError(null);
    startTransition(async () => {
      const raw = local[siteId] ?? "";
      const locationId = raw.trim() || null;
      const res = await updateFinanceSiteLocationAction({ siteId, locationId });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("settings.financeSites.title")}
        description={t("settings.financeSites.subtitle")}
        searchId="finance-sites-locations-search"
        searchValue={query}
        onSearchChange={() => {}}
        grow={false}
        filtersActive={query.trim() !== ""}
        onResetFilters={() => clearListSearchQuery()}
        toolbarEnd={
          <ListTableColumnVisibility
            columns={tableLayout.toggleableColumns}
            visibility={tableLayout.visibility}
            onVisibilityChange={(id, visible) =>
              tableLayout.setColumnVisible(id as FinanceSitesBrowseColumnId, visible)
            }
          />
        }
      />

      <div className="rounded-[5px] border border-input bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
        {t("settings.financeSites.intro")}
      </div>

      {error ? (
        <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
          {error}
        </div>
      ) : null}

      <ListBrowseTableSlot>
        <FinanceSitesLocationsBrowseTable
          sites={filtered}
          locations={locations}
          local={local}
          onLocalChange={(siteId, locationId) =>
            setLocal((prev) => ({ ...prev, [siteId]: locationId }))
          }
          canConfigure={canConfigure}
          pending={pending}
          onApply={apply}
          emptyMessage={t("settings.financeSites.noSites")}
          layout={tableLayout}
        />
      </ListBrowseTableSlot>

      <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {filtered.length} {t("settings.financeSites.sectionTitle")}
      </div>
    </ListBrowsePageFrame>
  );
}
