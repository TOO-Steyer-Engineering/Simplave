"use client";

import type { AppContextMenuAction } from "@/lib/ui/app-context-menu-actions";

export type PlanningWorkLineMenuOption = {
  id: string;
  label: string;
};

export type PlanningEntryContextActionsInput = {
  canEdit: boolean;
  t: (key: string) => string;
  onEdit: () => void;
  onDelete: () => void;
  projectId?: string | null;
  workLines?: PlanningWorkLineMenuOption[];
  currentWorkLineId?: string | null;
  onSetWorkLine?: (workLineId: string | null) => void;
};

/**
 * Baut die Rechtsklick-Aktionen für einen Scheduler-Balken.
 *
 * Bewusst eine reine Funktion, kein `use*`-Hook: sie wird im
 * `eventItemTemplateResolver` von react-big-schedule aufgerufen, einem
 * Callback statt einer Komponente — dort sind Hooks nicht erlaubt.
 */
export function buildPlanningEntryContextActions(
  input: PlanningEntryContextActionsInput,
): AppContextMenuAction[] {
  const { canEdit, t, workLines = [], projectId, currentWorkLineId, onSetWorkLine } = input;
  const showWorkLines = Boolean(canEdit && projectId && onSetWorkLine && workLines.length > 0);

  return [
    { id: "edit", label: t("common.edit"), hidden: !canEdit, onSelect: input.onEdit },
    {
      id: "set-work-line",
      label: t("contextMenu.calendar.setWorkLine"),
      hidden: !showWorkLines,
      children: [
        {
          id: "work-line-none",
          label: t("contextMenu.calendar.noWorkLine"),
          checked: !currentWorkLineId,
          onSelect: () => onSetWorkLine?.(null),
        },
        ...workLines.map((line) => ({
          id: `work-line-${line.id}`,
          label: line.label,
          checked: currentWorkLineId === line.id,
          onSelect: () => onSetWorkLine?.(line.id),
        })),
      ],
    },
    {
      id: "delete",
      label: t("common.delete"),
      variant: "destructive",
      hidden: !canEdit,
      separatorBefore: true,
      onSelect: input.onDelete,
    },
  ];
}
