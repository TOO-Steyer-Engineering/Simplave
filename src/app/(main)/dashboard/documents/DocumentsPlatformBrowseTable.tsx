"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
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
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { useI18n } from "@/i18n/I18nProvider";
import { Routes } from "@/lib/routes";
import { listBrowseTableColGroup, useListBrowseTableResize } from "@/lib/ui/list-browse-table";
import { LIST_TABLE_CLASS, listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import {
  setPlatformDocumentReview,
  validatePlatformDocument,
} from "./actions";
import type { PlatformDocumentRow } from "./DocumentsPlatformClient";

const COL_WIDTHS = {
  title: 220,
  primaryType: 140,
  status: 120,
  actions: 160,
} as const;

const COL_MIN_WIDTHS = {
  title: 140,
  primaryType: 108,
  status: 96,
  actions: 120,
} as const;

type ColId = keyof typeof COL_WIDTHS;

type Props = {
  rows: PlatformDocumentRow[];
  emptyMessage: string;
  canManage: boolean;
  pending: boolean;
  onPendingChange: (pending: boolean) => void;
  onMessage: (message: string) => void;
  entityTypeLabel: (code: PlatformDocumentRow["primary_entity_type"]) => string;
};

export function DocumentsPlatformBrowseTable({
  rows,
  emptyMessage,
  canManage,
  pending,
  onPendingChange,
  onMessage,
  entityTypeLabel,
}: Props) {
  const { t } = useI18n();
  const router = useRouter();

  const layout = useListBrowseTableResize("easy-erp:documents-platform", COL_WIDTHS, COL_MIN_WIDTHS);
  const resize = (id: ColId) => (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  return (
    <AppTable className={LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.columnIds, (id) => layout.getWidth(id as ColId))}
      />
      <AppTableHeader>
        <TableRow>
          <AppTableHead onResizeStart={resize("title")}>
            <AppTableColumnHeader title={t("documentsPlatform.fieldTitle")} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("primaryType")}>
            <AppTableColumnHeader
              title={t("documentsPlatform.listPrimaryTypeLabel")}
              sortable={false}
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("status")}>
            <AppTableColumnHeader title={t("documentsPlatform.statusLabel")} sortable={false} />
          </AppTableHead>
          {canManage ? (
            <AppTableHead onResizeStart={resize("actions")}>
              <AppTableColumnHeader title={t("common.actions")} sortable={false} />
            </AppTableHead>
          ) : null}
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {rows.length === 0 ? (
          <AppTableEmptyRow colSpan={canManage ? layout.colSpan : layout.colSpan - 1}>
            {emptyMessage}
          </AppTableEmptyRow>
        ) : (
          rows.map((r) => {
            const rowActions: ListTableRowAction[] = [
              {
                id: "open",
                label: t("common.details"),
                onSelect: () => {
                  window.location.href = Routes.documentsPlatform.document(r.id);
                },
              },
              ...(canManage && (r.status === "ingested" || r.status === "draft")
                ? [
                    {
                      id: "review",
                      label: t("documentsPlatform.actionReview"),
                      onSelect: async () => {
                        onPendingChange(true);
                        const res = await setPlatformDocumentReview(r.id);
                        onPendingChange(false);
                        onMessage(
                          res.ok ? t("documentsPlatform.reviewOk") : t("documentsPlatform.actionFailed"),
                        );
                        router.refresh();
                      },
                      separatorBefore: true,
                    },
                  ]
                : []),
              ...(canManage && r.status === "under_review"
                ? [
                    {
                      id: "validate",
                      label: t("documentsPlatform.actionValidate"),
                      onSelect: async () => {
                        onPendingChange(true);
                        const res = await validatePlatformDocument(r.id);
                        onPendingChange(false);
                        onMessage(
                          res.ok
                            ? t("documentsPlatform.validateOk")
                            : t("documentsPlatform.actionFailed"),
                        );
                        router.refresh();
                      },
                      separatorBefore: true,
                    },
                  ]
                : []),
            ];

            return (
            <AppTableContextRow key={r.id} contextMenuActions={rowActions}>
              <AppTableCell className={listTableNameCellCol()}>
                <Link
                  href={Routes.documentsPlatform.document(r.id)}
                  className="font-medium text-[var(--shell-text-primary)] hover:underline"
                >
                  {r.title}
                </Link>
              </AppTableCell>
              <AppTableCell className="text-muted-foreground">
                {entityTypeLabel(r.primary_entity_type)}
              </AppTableCell>
              <AppTableCell className="text-muted-foreground">
                {t(`documentsPlatform.status.${r.status}` as "documentsPlatform.status.draft")}
              </AppTableCell>
              {canManage ? (
                <AppTableCell>
                  <div className="flex flex-wrap gap-2">
                    {(r.status === "ingested" || r.status === "draft") && (
                      <button
                        type="button"
                        className="rounded-lg border border-input px-2 py-1 text-xs"
                        disabled={pending}
                        onClick={async () => {
                          onPendingChange(true);
                          const res = await setPlatformDocumentReview(r.id);
                          onPendingChange(false);
                          onMessage(
                            res.ok ? t("documentsPlatform.reviewOk") : t("documentsPlatform.actionFailed"),
                          );
                          router.refresh();
                        }}
                      >
                        {t("documentsPlatform.actionReview")}
                      </button>
                    )}
                    {r.status === "under_review" && (
                      <Button
                        variant="success"
                        size="sm"
                        type="button"
                        disabled={pending}
                        onClick={async () => {
                          onPendingChange(true);
                          const res = await validatePlatformDocument(r.id);
                          onPendingChange(false);
                          onMessage(
                            res.ok
                              ? t("documentsPlatform.validateOk")
                              : t("documentsPlatform.actionFailed"),
                          );
                          router.refresh();
                        }}
                      >
                        {t("documentsPlatform.actionValidate")}
                      </Button>
                    )}
                  </div>
                </AppTableCell>
              ) : null}
            </AppTableContextRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );
}
