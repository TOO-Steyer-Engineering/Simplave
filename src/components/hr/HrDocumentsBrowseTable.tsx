"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import { DocumentComplianceBadge } from "@/components/company/DocumentComplianceBadge";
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
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { useT } from "@/i18n/useT";
import { classifyDocumentCompliance, getRetentionYears } from "@/lib/permissions/document-action-permissions";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { LIST_TABLE_CLASS, listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import { listBrowseTableColGroup, useListBrowseTableResize } from "@/lib/ui/list-browse-table";

export type HrDocumentBrowseRow = {
  id: string;
  category: string;
  title: string;
  issuer: string | null;
  issued_at: string | null;
  is_private: boolean;
};

const COL_WIDTHS = {
  title: 220,
  category: 120,
  issuer: 160,
  issuedAt: 108,
  compliance: 140,
} as const;

const COL_MIN_WIDTHS = {
  title: 140,
  category: 96,
  issuer: 120,
  issuedAt: 96,
  compliance: 120,
} as const;

type ColId = keyof typeof COL_WIDTHS;

type Props = {
  documents: HrDocumentBrowseRow[];
  emptyMessage: string;
  categoryLabels: Record<string, string>;
  categoryFilter: string;
  categoryFilterOptions: { value: string; label: string }[];
  onCategoryFilterChange: (value: string) => void;
  issuerFilter: string;
  issuerFilterOptions: { value: string; label: string }[];
  onIssuerFilterChange: (value: string) => void;
};

export function HrDocumentsBrowseTable({
  documents,
  emptyMessage,
  categoryLabels,
  categoryFilter,
  categoryFilterOptions,
  onCategoryFilterChange,
  issuerFilter,
  issuerFilterOptions,
  onIssuerFilterChange,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();

  const layout = useListBrowseTableResize(
    "easy-erp:hr-documents",
    COL_WIDTHS,
    COL_MIN_WIDTHS,
  );
  const resize = (id: ColId) => (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  return (
    <AppTable className={LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.columnIds, (id) => layout.getWidth(id as ColId))}
      />
      <AppTableHeader>
        <TableRow>
          <AppTableHead onResizeStart={resize("title")}>
            <AppTableColumnHeader title={t("hrDocuments.documentTitle")} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("category")}>
            <AppTableColumnHeader
              title={t("hrDocuments.category")}
              sortable={false}
              filterValue={categoryFilter}
              filterOptions={categoryFilterOptions}
              onFilterChange={onCategoryFilterChange}
              filterActive={Boolean(categoryFilter)}
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("issuer")}>
            <AppTableColumnHeader
              title={t("hrDocuments.issuer")}
              sortable={false}
              filterValue={issuerFilter}
              filterOptions={issuerFilterOptions}
              onFilterChange={onIssuerFilterChange}
              filterActive={Boolean(issuerFilter)}
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("issuedAt")}>
            <AppTableColumnHeader title={t("hrDocuments.issuedAt")} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("compliance")}>
            <AppTableColumnHeader
              title={t("hrDocuments.compliance")}
              sortable={false}
              filterValue={categoryFilter}
              filterOptions={categoryFilterOptions}
              onFilterChange={onCategoryFilterChange}
              filterActive={Boolean(categoryFilter)}
            />
          </AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {documents.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>
            {emptyMessage}
          </AppTableEmptyRow>
        ) : (
          documents.map((d) => {
            const docType =
              d.category === "contract"
                ? "hr_contract"
                : d.category === "letter"
                  ? "hr_letter"
                  : "hr_letter";
            const classification = classifyDocumentCompliance(docType);
            const retention = getRetentionYears(classification);
            return (
              <TableRow key={d.id}>
                <AppTableCell className={listTableNameCellCol("title")}>
                  {d.title}
                  {d.is_private ? <span className="ml-1 text-xs text-[var(--status-warn-fg)]">🔒</span> : null}
                </AppTableCell>
                <AppTableCell>{categoryLabels[d.category] ?? d.category}</AppTableCell>
                <AppTableCell>{d.issuer ?? "–"}</AppTableCell>
                <AppTableCell>{d.issued_at ? fmt.date(d.issued_at) : "–"}</AppTableCell>
                <AppTableCell>
                  <DocumentComplianceBadge classification={classification} retentionYears={retention} />
                </AppTableCell>
              </TableRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );
}
