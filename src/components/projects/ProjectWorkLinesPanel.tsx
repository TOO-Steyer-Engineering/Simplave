"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  importProjectOfferWorkLines,
  setProjectWorkLineVisible,
} from "@/app/(main)/dashboard/projects/work-line-actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useT } from "@/i18n/useT";
import { formatWorkLineLabel } from "@/lib/projects/project-work-lines";
import { appToast } from "@/lib/ui/app-toast";
import {
  APP_TABLE_SHELL_INSET_CLASS,
  LIST_TABLE_CELL_CLASS,
  LIST_TABLE_CELL_MUTED_CLASS,
  LIST_TABLE_CLASS,
  LIST_TABLE_HEAD_CLASS,
} from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";
import {
  AppTable,
  AppTableBody,
  AppTableCell,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableRow,
} from "@/components/ui/app-table";

const I18N = "projects.workLines";

export type ProjectWorkLineView = {
  id: string;
  position: number;
  title: string;
  description: string | null;
  quantity: number;
  unit: string | null;
  is_visible_to_crew: boolean;
  milestoneTitle: string | null;
};

type Props = {
  projectId: string;
  lines: ProjectWorkLineView[];
  canWrite: boolean;
  canManage: boolean;
};

function quantityLabel(line: ProjectWorkLineView): string {
  const qty = Number.isFinite(line.quantity) ? String(line.quantity) : "";
  return [qty, line.unit].filter(Boolean).join(" ");
}

export function ProjectWorkLinesPanel({ projectId, lines, canWrite, canManage }: Props) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function onImport() {
    startTransition(async () => {
      const result = await importProjectOfferWorkLines(projectId);
      if (!result.ok) {
        appToast.error(t(`${I18N}.importFailed`));
        return;
      }
      if (result.inserted > 0) {
        appToast.success(t(`${I18N}.imported`, { count: result.inserted }));
      } else {
        appToast.success(t(`${I18N}.importedNone`));
      }
      router.refresh();
    });
  }

  function onToggle(line: ProjectWorkLineView, next: boolean) {
    startTransition(async () => {
      const result = await setProjectWorkLineVisible({
        projectId,
        workLineId: line.id,
        isVisibleToCrew: next,
      });
      if (!result.ok) {
        appToast.error(t(`${I18N}.visibilityFailed`));
        return;
      }
      appToast.success(t(`${I18N}.visibilitySaved`));
      router.refresh();
    });
  }

  const colSpan = canManage ? 6 : 5;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--shell-text-primary)]">{t(`${I18N}.title`)}</h2>
          <p className="text-xs text-muted-foreground">{t(`${I18N}.description`)}</p>
        </div>
        {canWrite ? (
          <Button type="button" variant="outline" size="sm" onClick={onImport} disabled={pending}>
            {t(`${I18N}.import`)}
          </Button>
        ) : null}
      </div>

      <div className={cn(APP_TABLE_SHELL_INSET_CLASS, "overflow-hidden")}>
        <AppTable className={LIST_TABLE_CLASS}>
          <AppTableHeader>
            <TableRow>
              <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${I18N}.colPosition`)}</AppTableHead>
              <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${I18N}.colTitle`)}</AppTableHead>
              <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${I18N}.colDescription`)}</AppTableHead>
              <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${I18N}.colQuantity`)}</AppTableHead>
              <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${I18N}.colMilestone`)}</AppTableHead>
              {canManage ? (
                <AppTableHead className={LIST_TABLE_HEAD_CLASS}>{t(`${I18N}.colVisible`)}</AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <AppTableBody>
            {lines.length === 0 ? (
              <AppTableEmptyRow colSpan={colSpan}>{t(`${I18N}.empty`)}</AppTableEmptyRow>
            ) : (
              lines.map((line) => (
                <TableRow key={line.id}>
                  <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "tabular-nums")}>{line.position}</AppTableCell>
                  <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                    <span className="font-medium">{formatWorkLineLabel(line)}</span>
                    {!line.is_visible_to_crew && canManage ? (
                      <span className={cn(LIST_TABLE_CELL_MUTED_CLASS, "ml-2 text-xs")}>
                        {t(`${I18N}.hiddenBadge`)}
                      </span>
                    ) : null}
                  </AppTableCell>
                  <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "max-w-sm whitespace-pre-wrap text-muted-foreground")}>
                    {line.description ?? "—"}
                  </AppTableCell>
                  <AppTableCell className={LIST_TABLE_CELL_CLASS}>{quantityLabel(line) || "—"}</AppTableCell>
                  <AppTableCell className={LIST_TABLE_CELL_CLASS}>{line.milestoneTitle ?? "—"}</AppTableCell>
                  {canManage ? (
                    <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                      <Checkbox
                        checked={line.is_visible_to_crew}
                        disabled={pending}
                        onCheckedChange={(checked) => onToggle(line, Boolean(checked))}
                        aria-label={t(`${I18N}.colVisible`)}
                      />
                    </AppTableCell>
                  ) : null}
                </TableRow>
              ))
            )}
          </AppTableBody>
        </AppTable>
      </div>
    </div>
  );
}
