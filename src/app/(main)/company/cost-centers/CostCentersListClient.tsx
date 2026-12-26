"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import Link from "next/link";
import { useMemo, useState } from "react";
import { createCostCenter } from "@/app/(main)/company/cost-centers/actions";
import { CostCentersBrowseTable } from "@/components/company/CostCentersBrowseTable";
import { CompanyFormField, CompanySection } from "@/components/company/CompanyPage";
import { useAreaCreateActionBridge } from "@/components/shell/AreaCreateContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { useT } from "@/i18n/useT";
import { useCostCentersBrowseLayout } from "@/lib/cost-centers/use-cost-centers-browse-layout";
import type { CostCenterListRow } from "@/lib/cost-centers/types";
import { Routes } from "@/lib/routes";

type Props = {
  costCenters: CostCenterListRow[];
};

export function CostCentersListClient({ costCenters }: Props) {
  const t = useT();
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [statusFilter, setStatusFilter] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const tableLayout = useCostCentersBrowseLayout();
  useAreaCreateActionBridge("company.costCenter", () => setCreateOpen(true));

  const statusFilterOptions = useMemo(
    () => [
      { value: "", label: t("common.all") },
      { value: "active", label: t("common.active") },
      { value: "inactive", label: t("common.inactive") },
    ],
    [t],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return costCenters.filter((row) => {
      if (statusFilter === "active" && !row.is_active) return false;
      if (statusFilter === "inactive" && row.is_active) return false;
      if (!q) return true;
      const hay = [row.code, row.name, row.description].filter(Boolean).join(" ").toLowerCase();
      return hay.includes(q);
    });
  }, [costCenters, query, statusFilter]);

  const browseFiltersActive = Boolean(query.trim() || statusFilter);

  const resetBrowseFilters = () => {
    clearListSearchQuery();
    setStatusFilter("");
  };

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("org.list")}
        description={t("org.sortHint")}
        searchId="cost-centers-search"
        searchValue={query}
        onSearchChange={() => {}}
        searchPlaceholder={`${t("org.code")}, ${t("org.costCenters")}…`}
        grow={false}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
      />

      {createOpen ? (
        <CompanySection title={t("org.newCostCenter")}>
          <form action={createCostCenter} className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
            <CompanyFormField label={t("org.code")} htmlFor="cc-create-code">
              <Input id="cc-create-code" name="code" required />
            </CompanyFormField>
            <CompanyFormField label={t("org.costCenters")} htmlFor="cc-create-name">
              <Input id="cc-create-name" name="name" required />
            </CompanyFormField>
            <CompanyFormField label={t("common.description")} htmlFor="cc-create-description">
              <Input id="cc-create-description" name="description" />
            </CompanyFormField>
            <div className="flex flex-wrap items-center gap-2 md:col-span-3">
              <Button type="submit" size="sm">
                {t("org.createCostCenter")}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setCreateOpen(false)}>
                {t("common.cancel")}
              </Button>
            </div>
          </form>
        </CompanySection>
      ) : null}

      <ListBrowseTableSlot>
        <CostCentersBrowseTable
          costCenters={filtered}
          emptyMessage={t("org.noCostCenters")}
          layout={tableLayout}
          statusFilter={statusFilter}
          statusFilterOptions={statusFilterOptions}
          onStatusFilterChange={setStatusFilter}
        />
      </ListBrowseTableSlot>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {filtered.length} / {costCenters.length}
        </span>
        <Link href={Routes.company.profile} className="ui-link">
          {t("org.backToOrg")}
        </Link>
      </div>
    </ListBrowsePageFrame>
  );
}
