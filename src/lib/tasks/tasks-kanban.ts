/** Spaltenaufbau des Aufgaben-Kanbans — React-frei, damit direkt testbar. */
import {
  isActiveCatalogStatus,
  type TenantTaskStatusCatalogRow,
} from "./tenant-task-status-catalog";
import type { TenantTask } from "./tenant-tasks-types";

/** Erledigt/Storniert würden das Board sonst zumauern. */
export const KANBAN_ARCHIVE_COLUMN_LIMIT = 20;

export type TaskKanbanColumn = {
  status: string;
  tasks: TenantTask[];
  /** Anzahl vor der Kürzung — Grundlage für den Spaltenkopf. */
  totalCount: number;
  /** Wie viele Karten die Kürzung ausgeblendet hat. */
  hiddenCount: number;
};

export type TaskKanbanSummary = {
  /** Alle nicht abgeschlossenen Aufgaben. */
  open: number;
  /** Offen und Fälligkeit vor heute. */
  overdue: number;
  /** Rückfrage + Wartet auf Antwort — hängt an einer Klärung. */
  blocked: number;
};

function catalogHasStatusKey(
  status: string,
  catalog: readonly TenantTaskStatusCatalogRow[],
): boolean {
  return catalog.some((row) => row.statusKey === status);
}

/**
 * Kennzahlen über dem Board. `todayYmd` wird übergeben statt intern ermittelt,
 * damit die Funktion ohne Zeitbezug testbar bleibt.
 */
export function summarizeTasksForKanban(
  tasks: TenantTask[],
  todayYmd: string,
  catalog: readonly TenantTaskStatusCatalogRow[],
): TaskKanbanSummary {
  let open = 0;
  let overdue = 0;
  let blocked = 0;

  for (const task of tasks) {
    if (!isActiveCatalogStatus(task.status, catalog)) continue;
    open += 1;
    if (task.dueDate && task.dueDate < todayYmd) overdue += 1;
    if (
      (task.status === "question" || task.status === "waiting") &&
      catalogHasStatusKey(task.status, catalog)
    ) {
      blocked += 1;
    }
  }

  return { open, overdue, blocked };
}

/** Fällig zuerst, ohne Datum zuletzt; bei Gleichstand zuletzt geändert oben. */
function compareActive(a: TenantTask, b: TenantTask): number {
  if (a.dueDate !== b.dueDate) {
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate.localeCompare(b.dueDate);
  }
  return b.updatedAt.localeCompare(a.updatedAt);
}

function compareArchived(a: TenantTask, b: TenantTask): number {
  return b.updatedAt.localeCompare(a.updatedAt);
}

/**
 * Verteilt Aufgaben auf Katalog-Spalten. Leere Spalten bleiben erhalten,
 * damit das Board als Drop-Ziel vollständig ist. Ein unbekannter Status (etwa aus
 * einer künftigen DB-Erweiterung) wird ignoriert statt eine Geisterspalte zu erzeugen.
 */
export function groupTasksByStatus(
  tasks: TenantTask[],
  catalog: readonly TenantTaskStatusCatalogRow[],
): TaskKanbanColumn[] {
  const ordered = [...catalog];
  const buckets = new Map<string, TenantTask[]>();
  for (const row of ordered) buckets.set(row.statusKey, []);

  for (const task of tasks) {
    buckets.get(task.status)?.push(task);
  }

  return ordered.map((row) => {
    const all = buckets.get(row.statusKey) ?? [];
    const active = row.kind === "active";
    const sorted = [...all].sort(active ? compareActive : compareArchived);
    const visible = active ? sorted : sorted.slice(0, KANBAN_ARCHIVE_COLUMN_LIMIT);

    return {
      status: row.statusKey,
      tasks: visible,
      totalCount: all.length,
      hiddenCount: all.length - visible.length,
    };
  });
}
