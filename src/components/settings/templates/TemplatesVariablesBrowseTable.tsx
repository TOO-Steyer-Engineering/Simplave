"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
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
import {
  type DocumentVariableDescriptor,
  type DocumentVariableSource,
} from "@/lib/templates/document-template-integration";
import type { ListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { LIST_TABLE_CLASS } from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";

export type TemplatesVariablesBrowseColumnId = "key" | "source" | "description" | "example";

const SOURCE_I18N: Record<DocumentVariableSource, string> = {
  "company.branding": "templates.variables.placeholderGroups.branding",
  "company.defaults": "templates.variables.placeholderGroups.company",
  "template.meta": "templates.variables.placeholderGroups.template",
  "document.context": "templates.variables.placeholderGroups.document",
  "party.customer": "templates.variables.placeholderGroups.customer",
  "party.vendor": "templates.variables.placeholderGroups.vendor",
};

const SOURCE_COLORS: Record<DocumentVariableSource, string> = {
  "company.branding": "bg-[var(--theme-tint)] text-[var(--theme-ink)] dark:bg-[var(--theme-tint)] dark:text-[var(--theme-ink)]",
  "company.defaults":
    "bg-[var(--theme-badge-soft-bg)] text-company-primary dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_26%,transparent)] dark:text-[var(--theme-badge-soft-text)]",
  "template.meta": "ui-status ui-status--warn",
  "document.context": "ui-status ui-status--ok",
  "party.customer": "bg-[var(--theme-tint)] text-[var(--theme-ink)] dark:bg-[var(--theme-tint)] dark:text-[var(--theme-ink)]",
  "party.vendor": "ui-status ui-status--warn",
};

type Props = {
  variables: DocumentVariableDescriptor[];
  emptyMessage: string;
  layout: ListBrowseTableLayout<TemplatesVariablesBrowseColumnId>;
  sourceFilter: DocumentVariableSource | "";
  sourceFilterOptions: { value: string; label: string }[];
  onSourceFilterChange: (value: string) => void;
};

export function TemplatesVariablesBrowseTable({
  variables,
  emptyMessage,
  layout,
  sourceFilter,
  sourceFilterOptions,
  onSourceFilterChange,
}: Props) {
  const t = useT();

  const resize = (id: TemplatesVariablesBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  return (
    <AppTable className={LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
          layout.getWidth(id as TemplatesVariablesBrowseColumnId),
        )}
      />
      <AppTableHeader>
        <TableRow>
          <AppTableHead onResizeStart={resize("key")}>
            <AppTableColumnHeader title={t("templates.variables.key")} sortable={false} />
          </AppTableHead>
          {layout.isColumnVisible("source") ? (
            <AppTableHead onResizeStart={resize("source")}>
              <AppTableColumnHeader
                title={t("templates.variables.source")}
                sortable={false}
                filterValue={sourceFilter}
                filterOptions={sourceFilterOptions}
                onFilterChange={onSourceFilterChange}
                filterActive={Boolean(sourceFilter)}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("description") ? (
            <AppTableHead onResizeStart={resize("description")}>
              <AppTableColumnHeader title={t("common.description")} sortable={false} />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("example") ? (
            <AppTableHead onResizeStart={resize("example")}>
              <AppTableColumnHeader title={t("templates.variables.example")} sortable={false} />
            </AppTableHead>
          ) : null}
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {variables.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>{emptyMessage}</AppTableEmptyRow>
        ) : (
          variables.map((v) => (
            <TableRow key={v.key}>
              <AppTableCell className="font-mono text-xs">{`{{${v.key}}}`}</AppTableCell>
              {layout.isColumnVisible("source") ? (
                <AppTableCell>
                  <span
                    className={cn(
                      "inline-flex max-w-full truncate rounded-[3px] px-2 py-0.5 text-xs font-medium",
                      SOURCE_COLORS[v.source],
                    )}
                  >
                    {t(SOURCE_I18N[v.source])}
                  </span>
                </AppTableCell>
              ) : null}
              {layout.isColumnVisible("description") ? (
                <AppTableCell className="text-muted-foreground">{v.description}</AppTableCell>
              ) : null}
              {layout.isColumnVisible("example") ? (
                <AppTableCell className="font-mono text-xs text-muted-foreground">
                  {v.exampleValue}
                </AppTableCell>
              ) : null}
            </TableRow>
          ))
        )}
      </TableBody>
    </AppTable>
  );
}

export function buildTemplatesVariablesSourceFilterOptions(
  t: (key: string) => string,
): { value: string; label: string }[] {
  return [
    { value: "", label: t("common.all") },
    ...(Object.keys(SOURCE_I18N) as DocumentVariableSource[]).map((src) => ({
      value: src,
      label: t(SOURCE_I18N[src]),
    })),
  ];
}
