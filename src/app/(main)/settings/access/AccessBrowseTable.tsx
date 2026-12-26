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
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { useT } from "@/i18n/useT";
import {
  ACCESS_MATRIX_LEVELS,
  accessForModule,
  type AccessMatrixRow,
  type AccessModuleDef,
  type ModuleAccessLevel,
  type UserAccessRow,
} from "@/lib/permissions/access-matrix";
import type { ListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { LIST_TABLE_CLASS, listTableNameCellCol } from "@/lib/ui/list-table-patterns";

export type AccessBrowseColumnId = "module" | "read" | "write" | "manage";

/** Effective per-permission choice shown by the override `Select`. */
export type PermissionOverrideChoice = "inherit" | "grant" | "deny";

type Props = {
  rows: AccessMatrixRow[];
  accessRows: UserAccessRow[];
  emptyMessage: string;
  pending: boolean;
  layout: ListBrowseTableLayout<AccessBrowseColumnId>;
  onToggleOverride: (
    moduleId: string,
    level: ModuleAccessLevel,
    next: PermissionOverrideChoice,
  ) => void;
};

function PermissionCell({
  module,
  level,
  accessRows,
  pending,
  onToggleOverride,
}: {
  module: AccessModuleDef;
  level: ModuleAccessLevel;
  accessRows: UserAccessRow[];
  pending: boolean;
  onToggleOverride: Props["onToggleOverride"];
}) {
  const t = useT();
  const row = accessForModule(accessRows, module.id, level, module.levelKeys);
  const source = row?.source ?? "none";
  const granted = row?.granted ?? false;
  const currentChoice: PermissionOverrideChoice =
    source === "override_grant" ? "grant" : source === "override_deny" ? "deny" : "inherit";

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
      <Badge variant={granted ? "success" : "neutral"}>
        {t(`settings.access.source.${source}`)}
      </Badge>
      <Select
        value={currentChoice}
        disabled={pending || !row}
        onValueChange={(value) => {
          const next = value as PermissionOverrideChoice;
          if (next === currentChoice) return;
          onToggleOverride(module.id, level, next);
        }}
      >
        <SelectTrigger
          size="sm"
          className="h-7 min-w-[9rem] text-xs"
          aria-label={t(`settings.access.matrix.${level}`)}
        >
          <SelectValue>{t(`settings.access.override.${currentChoice}`)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value="inherit">{t("settings.access.override.inherit")}</SelectItem>
            <SelectItem value="grant">{t("settings.access.override.grant")}</SelectItem>
            <SelectItem value="deny">{t("settings.access.override.deny")}</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}

export function AccessBrowseTable({
  rows,
  accessRows,
  emptyMessage,
  pending,
  layout,
  onToggleOverride,
}: Props) {
  const t = useT();

  const resize = (id: AccessBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  return (
    <AppTable scrollable={false} className={LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
          layout.getWidth(id as AccessBrowseColumnId),
        )}
      />
      <AppTableHeader>
        <TableRow>
          <AppTableHead onResizeStart={resize("module")}>
            <AppTableColumnHeader title={t("settings.access.matrix.module")} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("read")}>
            <AppTableColumnHeader title={t("settings.access.matrix.read")} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("write")}>
            <AppTableColumnHeader title={t("settings.access.matrix.write")} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("manage")}>
            <AppTableColumnHeader title={t("settings.access.matrix.manage")} sortable={false} />
          </AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {rows.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>
            <p>{emptyMessage}</p>
          </AppTableEmptyRow>
        ) : (
          rows.map((entry) =>
            entry.type === "group" ? (
              <TableRow key={`group:${entry.id}`} data-access-matrix-group={entry.id}>
                <AppTableCell
                  className={listTableNameCellCol("font-medium text-[var(--shell-text-primary)]")}
                >
                  {t(entry.labelKey)}
                </AppTableCell>
                {ACCESS_MATRIX_LEVELS.map((level) => (
                  <AppTableCell key={level} className="align-middle py-2" />
                ))}
              </TableRow>
            ) : (
              <TableRow key={entry.module.id}>
                <AppTableCell
                  className={listTableNameCellCol()}
                  data-testid={`access-matrix-module-${entry.module.id}`}
                  data-indent={String(entry.indent)}
                >
                  <span className={entry.indent === 1 ? "block pl-5" : undefined}>
                    {t(entry.module.labelKey)}
                  </span>
                </AppTableCell>
                {ACCESS_MATRIX_LEVELS.map((level) => (
                  <AppTableCell key={level} className="align-middle py-2">
                    {entry.module.levels.includes(level) ? (
                      <PermissionCell
                        module={entry.module}
                        level={level}
                        accessRows={accessRows}
                        pending={pending}
                        onToggleOverride={onToggleOverride}
                      />
                    ) : null}
                  </AppTableCell>
                ))}
              </TableRow>
            ),
          )
        )}
      </TableBody>
    </AppTable>
  );
}
