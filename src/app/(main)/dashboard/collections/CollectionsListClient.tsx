"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, ExternalLink, Star } from "lucide-react";
import {
  archiveCollection,
  toggleCollectionFavorite,
} from "@/app/(main)/dashboard/collections/actions";
import { CollectionCreateDialog } from "@/components/work-collections/CollectionCreateDialog";
import type { CollectionProjectOption } from "@/components/work-collections/CollectionCreateDialog";
import {
  AppTable,
  AppTableCell,
  AppTableContextRow,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { ListBrowseFiltersPopover } from "@/components/ui/list-browse-filters-popover";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { useIsMobile } from "@/hooks/use-mobile";
import { useT } from "@/i18n/useT";
import { collectionsKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";
import { Routes } from "@/lib/routes";
import { LIST_TABLE_CLASS } from "@/lib/ui/list-table-patterns";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { MOBILE_TAP_SECONDARY_ROW_CLASS } from "@/lib/ui/mobile-tap";
import { buildDistinctTextFilterOptions } from "@/lib/ui/text-column-filter-options";
import {
  COLLECTIONS_LIST_DEFAULT_ORDER,
  COLLECTIONS_LIST_DEFAULT_SORT,
  filterCollectionBrowseRows,
  sortCollectionBrowseRows,
  type CollectionBrowseOrder,
  type CollectionBrowseSort,
} from "@/lib/work-collections/collections-list-browse-query";
import type { WorkCollectionListRow } from "@/lib/work-collections/collection-service";
import { collectionsErrorMessage } from "@/lib/work-collections/error-messages";

type Props = {
  collections: WorkCollectionListRow[];
  favoriteIds: string[];
  canWrite: boolean;
  projectOptions: CollectionProjectOption[];
  projectNameById: Record<string, string>;
  showProjectSelect: boolean;
};

export function CollectionsListClient({
  collections: collectionsProp,
  favoriteIds: favoriteIdsProp,
  canWrite,
  projectOptions,
  projectNameById,
  showProjectSelect,
}: Props) {
  const t = useT();
  const router = useRouter();
  const isMobile = useIsMobile();
  const tapRow = isMobile ? MOBILE_TAP_SECONDARY_ROW_CLASS : undefined;
  const { tenantId } = useQueryScope();
  const [listError, setListError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const collections = useRscSeededQuery({
    queryKey: collectionsKeys.list(tenantId),
    initialData: collectionsProp,
  });
  const favoriteIds = useRscSeededQuery({
    queryKey: collectionsKeys.favorites(tenantId),
    initialData: favoriteIdsProp,
  });

  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [showArchived, setShowArchived] = useState(false);
  const [filterName, setFilterName] = useState("");
  const [filterProjectId, setFilterProjectId] = useState("");
  const [sort, setSort] = useState<CollectionBrowseSort>(COLLECTIONS_LIST_DEFAULT_SORT);
  const [order, setOrder] = useState<CollectionBrowseOrder>(COLLECTIONS_LIST_DEFAULT_ORDER);
  const [createOpen, setCreateOpen] = useState(false);

  const allLabel = t("projects.list.filterAll");
  const nameFilterOptions = useMemo(
    () => buildDistinctTextFilterOptions(collections, (row) => row.name, allLabel),
    [allLabel, collections],
  );
  const projectFilterOptions = useMemo(() => {
    const seen = new Set<string>();
    const options: { value: string; label: string }[] = [{ value: "", label: allLabel }];
    for (const row of collections) {
      for (const projectId of row.projectIds) {
        if (seen.has(projectId)) continue;
        seen.add(projectId);
        options.push({
          value: projectId,
          label: projectNameById[projectId] ?? projectId,
        });
      }
    }
    options.sort((a, b) => {
      if (!a.value) return -1;
      if (!b.value) return 1;
      return a.label.localeCompare(b.label, undefined, { sensitivity: "base" });
    });
    return options;
  }, [allLabel, collections, projectNameById]);

  const filtered = useMemo(() => {
    const rows = filterCollectionBrowseRows(collections, {
      query,
      showArchived,
      filterName,
      filterProjectId,
    });
    return sortCollectionBrowseRows(rows, { sort, order, projectNameById });
  }, [
    collections,
    filterName,
    filterProjectId,
    order,
    projectNameById,
    query,
    showArchived,
    sort,
  ]);

  const browseFiltersActive = Boolean(
    query.trim() || showArchived || filterName || filterProjectId,
  );
  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const openCollection = (collectionId: string) => {
    router.push(Routes.collections.collection(collectionId));
  };

  const archiveRow = (collectionId: string) => {
    startTransition(() => {
      void archiveCollection(collectionId).then((result) => {
        if (!result.ok) {
          setListError(collectionsErrorMessage(t, result.error));
          return;
        }
        setListError(null);
        router.refresh();
      });
    });
  };

  const favoriteRow = (collectionId: string) => {
    startTransition(() => {
      void toggleCollectionFavorite(collectionId).then((result) => {
        if (!result.ok) {
          setListError(collectionsErrorMessage(t, result.error));
          return;
        }
        setListError(null);
        router.refresh();
      });
    });
  };

  const clearSort = () => {
    setSort(COLLECTIONS_LIST_DEFAULT_SORT);
    setOrder(COLLECTIONS_LIST_DEFAULT_ORDER);
  };

  const renderProjectChips = (projectIds: string[]) => {
    if (projectIds.length === 0) return "—";
    const names = projectIds.map((id) => projectNameById[id] ?? id);
    if (names.length <= 2) {
      return (
        <div className="flex flex-wrap gap-1">
          {names.map((name) => (
            <span
              key={name}
              className="rounded-[3px] bg-[color-mix(in_srgb,var(--shell-text-muted)_12%,transparent)] px-2 py-0.5 text-xs"
            >
              {name}
            </span>
          ))}
        </div>
      );
    }
    return t("collections.projectCount", { count: names.length });
  };

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("collections.title")}
        searchId="collections-list-search"
        searchValue={query}
        onSearchChange={() => {}}
        searchPlaceholder={`${t("collections.name")}, ${t("collections.description")}…`}
        collapsibleSearch
        filtersActive={browseFiltersActive}
        onResetFilters={() => {
          clearListSearchQuery();
          setShowArchived(false);
          setFilterName("");
          setFilterProjectId("");
        }}
        toolbarEnd={
          <ListBrowseFiltersPopover
            title={t("common.filter")}
            filtersActive={Boolean(showArchived || filterName || filterProjectId)}
            fields={[
              {
                id: "archived",
                label: t("collections.showArchived"),
                value: showArchived ? "1" : "",
                onChange: (value) => setShowArchived(value === "1"),
                options: [
                  { value: "", label: t("collections.filterActiveOnly") },
                  { value: "1", label: t("collections.showArchived") },
                ],
              },
              {
                id: "name",
                label: t("collections.name"),
                value: filterName,
                onChange: setFilterName,
                options: nameFilterOptions,
              },
              {
                id: "project",
                label: t("collections.hub.projects"),
                value: filterProjectId,
                onChange: setFilterProjectId,
                options: projectFilterOptions,
              },
            ]}
          />
        }
      />

      {listError ? (
        <p role="alert" className="px-1 text-sm text-destructive">
          {listError}
        </p>
      ) : null}

      <ListBrowseTableSlot>
        <AppTable className={LIST_TABLE_CLASS}>
          <AppTableHeader>
            <TableRow>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("collections.name")}
                  sortActive={sort === "name"}
                  sortOrder={order}
                  onSortAsc={() => {
                    setSort("name");
                    setOrder("asc");
                  }}
                  onSortDesc={() => {
                    setSort("name");
                    setOrder("desc");
                  }}
                  onClearSort={clearSort}
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("collections.description")}
                  sortActive={sort === "description"}
                  sortOrder={order}
                  onSortAsc={() => {
                    setSort("description");
                    setOrder("asc");
                  }}
                  onSortDesc={() => {
                    setSort("description");
                    setOrder("desc");
                  }}
                  onClearSort={clearSort}
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("collections.hub.projects")}
                  sortActive={sort === "projects"}
                  sortOrder={order}
                  onSortAsc={() => {
                    setSort("projects");
                    setOrder("asc");
                  }}
                  onSortDesc={() => {
                    setSort("projects");
                    setOrder("desc");
                  }}
                  onClearSort={clearSort}
                />
              </AppTableHead>
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <AppTableEmptyRow colSpan={3}>{t("collections.empty")}</AppTableEmptyRow>
            ) : (
              filtered.map((row) => {
                const isFavorite = favSet.has(row.id);
                const rowActions: ListTableRowAction[] = [
                  {
                    id: "open",
                    label: t("collections.open"),
                    icon: <ExternalLink aria-hidden />,
                    onSelect: () => openCollection(row.id),
                  },
                  {
                    id: "favorite",
                    label: isFavorite
                      ? t("collections.removeFromFavorites")
                      : t("collections.addToFavorites"),
                    icon: (
                      <Star
                        className={isFavorite ? "fill-amber-400 text-amber-400" : ""}
                        aria-hidden
                      />
                    ),
                    onSelect: () => favoriteRow(row.id),
                    separatorBefore: true,
                    disabled: pending,
                  },
                  ...(canWrite && !row.archivedAt
                    ? [
                        {
                          id: "archive",
                          label: t("collections.archive"),
                          icon: <Archive aria-hidden />,
                          onSelect: () => archiveRow(row.id),
                          separatorBefore: true,
                          disabled: pending,
                          variant: "destructive" as const,
                        },
                      ]
                    : []),
                ];

                return (
                  <AppTableContextRow
                    key={row.id}
                    className={`cursor-pointer ${tapRow ?? ""}`}
                    contextMenuActions={rowActions}
                    onClick={() => openCollection(row.id)}
                  >
                    <AppTableCell>
                      <div className="flex items-center gap-2">
                        {isFavorite ? (
                          <Star
                            className="size-3.5 shrink-0 fill-amber-400 text-amber-400"
                            aria-hidden
                          />
                        ) : null}
                        <span>{row.name}</span>
                        {row.archivedAt ? (
                          <span className="rounded-[3px] bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                            {t("collections.archivedBadge")}
                          </span>
                        ) : null}
                      </div>
                    </AppTableCell>
                    <AppTableCell>{row.description ?? "—"}</AppTableCell>
                    <AppTableCell>{renderProjectChips(row.projectIds)}</AppTableCell>
                  </AppTableContextRow>
                );
              })
            )}
          </TableBody>
        </AppTable>
      </ListBrowseTableSlot>

      {canWrite ? (
        <CollectionCreateDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          projectOptions={projectOptions}
          showProjectSelect={showProjectSelect}
        />
      ) : null}
    </ListBrowsePageFrame>
  );
}
