import type { AreaCreateAction } from "@/lib/shell/filter-area-create-actions";
import {
  visibleContextMenuActions,
  type AppContextMenuAction,
} from "@/lib/ui/app-context-menu-actions";

export function areaCreateToMenuActions(
  actions: readonly AreaCreateAction[],
  t: (key: string) => string,
  openAction: (id: string) => void,
): AppContextMenuAction[] {
  return actions.map((action) => ({
    id: `create:${action.id}`,
    label: t(action.labelKey),
    onSelect: () => openAction(action.id),
  }));
}

/** Zeilenaktionen zuerst, Anlegen darunter — unabhängig vom globalen Erstellen-Button. */
export function mergeRowAndCreateMenuActions(
  rowActions: AppContextMenuAction[] | undefined,
  createActions: AppContextMenuAction[] | undefined,
): AppContextMenuAction[] {
  const rows = visibleContextMenuActions(rowActions);
  const creates = visibleContextMenuActions(createActions);
  if (creates.length === 0) return rows;
  if (rows.length === 0) return creates;
  const [first, ...rest] = creates;
  return [...rows, { ...first!, separatorBefore: true }, ...rest];
}
