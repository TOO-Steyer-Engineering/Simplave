"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { HrDocumentsBrowseTable, type HrDocumentBrowseRow } from "@/components/hr/HrDocumentsBrowseTable";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { useT } from "@/i18n/useT";
import { hrKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";
import {
  DOCUMENTS_LIST_PATH,
  documentsListFiltersActive,
  documentsListUrl,
} from "./documents-list-url";

type Props = {
  documents: HrDocumentBrowseRow[];
  categoryLabels: Record<string, string>;
  categoryOptions: [string, string][];
  qFilter: string;
  categoryFilter: string;
};

export function HrDocumentsListClient({
  documents: documentsProp,
  categoryLabels,
  categoryOptions,
  qFilter,
  categoryFilter,
}: Props) {
  const t = useT();
  const router = useRouter();
  const { tenantId } = useQueryScope();
  const documents = useRscSeededQuery({
    queryKey: hrKeys.documents(tenantId, {
      q: qFilter,
      category: categoryFilter,
    }),
    initialData: documentsProp,
  });
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [issuerFilter, setIssuerFilter] = useState("");

  const issuerFilterOptions = useMemo(() => {
    const issuers = [...new Set(documents.map((d) => d.issuer?.trim()).filter(Boolean))] as string[];
    issuers.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
    return [
      { value: "", label: t("common.all") },
      ...issuers.map((issuer) => ({ value: issuer, label: issuer })),
    ];
  }, [documents, t]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents.filter((d) => {
      if (categoryFilter && d.category !== categoryFilter) return false;
      if (issuerFilter && (d.issuer?.trim() ?? "") !== issuerFilter) return false;
      if (!q) return true;
      const hay = [d.title, d.issuer].filter(Boolean).join(" ").toLowerCase();
      return hay.includes(q);
    });
  }, [documents, query, categoryFilter, issuerFilter]);

  const browseFiltersActive = documentsListFiltersActive(
    { q: qFilter, category: categoryFilter },
    query,
  ) || Boolean(issuerFilter);

  const categoryFilterOptions = useMemo(
    () => [
      { value: "", label: t("common.all") },
      ...categoryOptions.map(([k, v]) => ({ value: k, label: v })),
    ],
    [categoryOptions, t],
  );

  function navigateCategory(category: string) {
    router.replace(
      documentsListUrl({ q: query.trim() || undefined, category: category || undefined }),
      { scroll: false },
    );
  }

  function resetBrowseFilters() {
    clearListSearchQuery();
    setIssuerFilter("");
    router.replace(DOCUMENTS_LIST_PATH, { scroll: false });
  }

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("hrDocuments.title")}
        searchId="hr-documents-search"
        searchValue={query}
        onSearchChange={() => {}}
        searchPlaceholder={`${t("hrDocuments.searchPlaceholder")}…`}
        grow={false}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
      />

      <ListBrowseTableSlot>
        <HrDocumentsBrowseTable
          documents={filtered}
          emptyMessage={t("hrDocuments.noItems")}
          categoryLabels={categoryLabels}
          categoryFilter={categoryFilter}
          categoryFilterOptions={categoryFilterOptions}
          onCategoryFilterChange={navigateCategory}
          issuerFilter={issuerFilter}
          issuerFilterOptions={issuerFilterOptions}
          onIssuerFilterChange={setIssuerFilter}
        />
      </ListBrowseTableSlot>

      <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {filtered.length} {t("hrDocuments.title")}
      </div>
    </ListBrowsePageFrame>
  );
}
