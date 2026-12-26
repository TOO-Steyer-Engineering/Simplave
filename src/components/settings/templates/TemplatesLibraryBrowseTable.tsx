"use client";

import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import Link from "next/link";
import { Archive } from "lucide-react";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableContextRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { useT } from "@/i18n/useT";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { Routes } from "@/lib/routes";
import type { ListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { LIST_TABLE_CLASS, listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import { entityStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import type { TemplateListItem } from "@/app/(main)/settings/templates/library/actions";

export type TemplatesLibraryBrowseColumnId =
  | "name"
  | "docType"
  | "mode"
  | "status"
  | "activeVersion"
  | "updatedAt"
  | "actions";

function getDocTypeName(docType: { name_i18n: Record<string, string> } | null | undefined): string {
  if (!docType?.name_i18n) return "—";
  const n = docType.name_i18n;
  return n.de ?? n.en ?? n[Object.keys(n)[0] ?? ""] ?? "—";
}

function getModeLabel(mode: string, t: (k: string) => string): string {
  if (mode === "pdf_background_overlay") return t("templates.create.form.modePdfOverlay");
  if (mode === "builder_native") return t("templates.create.form.modeBuilder");
  return mode;
}

function getStatusLabel(status: string, t: (k: string) => string): string {
  if (status === "active") return t("templates.detail.statusActive");
  if (status === "archived") return t("templates.detail.statusArchived");
  return t("templates.detail.statusDraft");
}

type Props = {
  templates: TemplateListItem[];
  emptyContent: ReactNode;
  layout: ListBrowseTableLayout<TemplatesLibraryBrowseColumnId>;
  archiveId: string | null;
  onArchive: (templateId: string) => void;
};

export function TemplatesLibraryBrowseTable({
  templates,
  emptyContent,
  layout,
  archiveId,
  onArchive,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();

  const resize = (id: TemplatesLibraryBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  return (
    <AppTable className={LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
          layout.getWidth(id as TemplatesLibraryBrowseColumnId),
        )}
      />
      <AppTableHeader>
        <TableRow>
          <AppTableHead onResizeStart={resize("name")}>
            <AppTableColumnHeader title={t("templates.library.table.name")} sortable={false} />
          </AppTableHead>
          {layout.isColumnVisible("docType") ? (
            <AppTableHead onResizeStart={resize("docType")}>
              <AppTableColumnHeader title={t("templates.library.table.docType")} sortable={false} />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("mode") ? (
            <AppTableHead onResizeStart={resize("mode")}>
              <AppTableColumnHeader title={t("templates.library.table.mode")} sortable={false} />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("status") ? (
            <AppTableHead onResizeStart={resize("status")}>
              <AppTableColumnHeader title={t("templates.library.table.status")} sortable={false} />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("activeVersion") ? (
            <AppTableHead onResizeStart={resize("activeVersion")}>
              <AppTableColumnHeader
                title={t("templates.library.table.activeVersion")}
                sortable={false}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("updatedAt") ? (
            <AppTableHead onResizeStart={resize("updatedAt")}>
              <AppTableColumnHeader title={t("templates.library.table.updatedAt")} sortable={false} />
            </AppTableHead>
          ) : null}
          <AppTableHead onResizeStart={resize("actions")}>
            <AppTableColumnHeader title={t("common.actions")} sortable={false} />
          </AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {templates.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>{emptyContent}</AppTableEmptyRow>
        ) : (
          templates.map((tpl) => {
            const rowActions: ListTableRowAction[] = [
              {
                id: "open",
                label: t("templates.library.actions.open"),
                onSelect: () => {
                  window.location.href = Routes.settings.templatesLibraryTemplate(tpl.id);
                },
              },
              ...(tpl.status !== "archived"
                ? [
                    {
                      id: "archive",
                      label: t("templates.library.actions.archive"),
                      icon: <Archive className="size-4" aria-hidden />,
                      onSelect: () => onArchive(tpl.id),
                      disabled: archiveId === tpl.id,
                      separatorBefore: true,
                    },
                  ]
                : []),
            ];

            return (
            <AppTableContextRow key={tpl.id} contextMenuActions={rowActions}>
              <AppTableCell className={listTableNameCellCol("name")}>{tpl.name}</AppTableCell>
              {layout.isColumnVisible("docType") ? (
                <AppTableCell>{getDocTypeName(tpl.document_type)}</AppTableCell>
              ) : null}
              {layout.isColumnVisible("mode") ? (
                <AppTableCell>{getModeLabel(tpl.mode, t)}</AppTableCell>
              ) : null}
              {layout.isColumnVisible("status") ? (
                <AppTableCell>
                  <Badge
                    variant={entityStatusBadgeVariant(
                      tpl.status === "active"
                        ? "active"
                        : tpl.status === "archived"
                          ? "blocked"
                          : "draft",
                    )}
                    className="max-w-full truncate text-[0.65rem]"
                  >
                    {getStatusLabel(tpl.status, t)}
                  </Badge>
                </AppTableCell>
              ) : null}
              {layout.isColumnVisible("activeVersion") ? (
                <AppTableCell>{tpl.active_version?.version_number ?? "—"}</AppTableCell>
              ) : null}
              {layout.isColumnVisible("updatedAt") ? (
                <AppTableCell>{tpl.updated_at ? fmt.date(tpl.updated_at) : "—"}</AppTableCell>
              ) : null}
              <AppTableCell>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={Routes.settings.templatesLibraryTemplate(tpl.id)}
                    className="ui-link text-sm"
                  >
                    {t("templates.library.actions.open")}
                  </Link>
                  {tpl.status !== "archived" ? (
                    <Button
                      variant="outline"
                      size="xs"
                      type="button"
                      onClick={() => onArchive(tpl.id)}
                      disabled={archiveId === tpl.id}
                      className="text-[var(--status-warn-fg)]"
                    >
                      {t("templates.library.actions.archive")}
                    </Button>
                  ) : null}
                </div>
              </AppTableCell>
            </AppTableContextRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );
}
