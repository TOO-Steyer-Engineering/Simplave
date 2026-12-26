import type { ReactNode } from "react";

/** Eintrag in einem Rechtsklick-Menü — Tabellenzeile, Kanban-Karte, Listeneintrag. */
export type AppContextMenuAction = {
  id: string;
  label: string;
  icon?: ReactNode;
  onSelect?: () => void;
  variant?: "default" | "destructive";
  disabled?: boolean;
  hidden?: boolean;
  /** Häkchen — für Untermenüs, die einen aktuellen Wert zeigen (Status, Stufe, Tags). */
  checked?: boolean;
  /** Nur setzen, wenn die Tastenkombination wirklich existiert. */
  shortcut?: string;
  /** Trennlinie vor diesem Eintrag (nicht vor dem ersten sichtbaren). */
  separatorBefore?: boolean;
  /** Verschachteltes Untermenü (z. B. Dokumente ▸). */
  children?: AppContextMenuAction[];
};

export function visibleContextMenuActions(
  actions: AppContextMenuAction[] | undefined,
): AppContextMenuAction[] {
  if (!actions?.length) return [];
  return actions.filter((action) => !action.hidden);
}
