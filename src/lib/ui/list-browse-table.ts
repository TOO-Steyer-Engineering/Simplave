"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useListTableColumnWidths } from "@/lib/ui/use-list-table-column-widths";

export type ListBrowseColumnDef<T extends string = string> = {
  id: T;
  defaultWidth: number;
  minWidth?: number;
  /** false = nicht ausblendbar (z. B. Name, Aktionen), erscheint aber im Picker. */
  hideable?: boolean;
  /** Standard-Sichtbarkeit beim ersten Laden (localStorage leer). */
  defaultVisible?: boolean;
  label?: string;
};

export type ListBrowseTableLayout<T extends string = string> = {
  visibility: Record<T, boolean>;
  setColumnVisible: (columnId: T, visible: boolean) => void;
  toggleableColumns: { id: string; label: string; canHide?: boolean }[];
  getWidth: (columnId: T) => number;
  startResize: (columnId: T, event: ReactPointerEvent<HTMLDivElement>) => void;
  visibleColumnIds: T[];
  colSpan: number;
  tableMinWidth: number;
  isColumnVisible: (columnId: T) => boolean;
  /** Spaltenbreiten/Sichtbarkeit weichen vom Standard ab (localStorage/Resize). */
  isLayoutCustomized: boolean;
  /** Standard-Spaltenlayout wiederherstellen (Sichtbarkeit + Breiten). */
  resetLayout: () => void;
};

export function defaultColumnVisibility<T extends string>(
  columns: Pick<ListBrowseColumnDef<T>, "id" | "defaultVisible">[],
): Record<T, boolean> {
  return Object.fromEntries(
    columns.map((col) => [col.id, col.defaultVisible ?? true]),
  ) as Record<T, boolean>;
}

export function mergeStoredVisibility<T extends string>(
  defaults: Record<T, boolean>,
  stored: Partial<Record<T, boolean>> | null | undefined,
): Record<T, boolean> {
  if (!stored) return defaults;
  const next = { ...defaults };
  for (const key of Object.keys(defaults) as T[]) {
    const value = stored[key];
    if (typeof value === "boolean") next[key] = value;
  }
  return next;
}

function readStoredVisibility<T extends string>(
  storageKey: string | undefined,
): Partial<Record<T, boolean>> | null {
  if (!storageKey || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${storageKey}:visibility`);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<Record<T, boolean>>;
  } catch {
    return null;
  }
}

function saveVisibility<T extends string>(
  storageKey: string | undefined,
  visibility: Record<T, boolean>,
) {
  if (!storageKey || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${storageKey}:visibility`, JSON.stringify(visibility));
  } catch {
    /* ignore */
  }
}

type LayoutOptions<T extends string> = {
  storageKey: string;
  columns: ListBrowseColumnDef<T>[];
};

/** Spalten-Sichtbarkeit + Resize mit localStorage (Listen-Tabellen-Pattern). */
export function useListBrowseTableLayout<T extends string>(
  options: LayoutOptions<T>,
): ListBrowseTableLayout<T> {
  const { storageKey, columns } = options;

  const pickerColumns = useMemo(
    () =>
      columns
        .filter((col) => col.label)
        .map((col) => ({
          id: col.id,
          label: col.label ?? col.id,
          canHide: col.hideable !== false,
        })),
    [columns],
  );

  const [visibility, setVisibility] = useState<Record<T, boolean>>(() =>
    defaultColumnVisibility(columns),
  );

  useEffect(() => {
    setVisibility(
      mergeStoredVisibility(defaultColumnVisibility(columns), readStoredVisibility(storageKey)),
    );
    // Only after mount / storageKey change — columns identity is unstable across renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hydrate from storage once per key
  }, [storageKey]);

  const defaultWidths = useMemo(
    () =>
      Object.fromEntries(columns.map((col) => [col.id, col.defaultWidth])) as Record<T, number>,
    [columns],
  );

  const minWidths = useMemo(() => {
    const map: Partial<Record<T, number>> = {};
    for (const col of columns) {
      if (col.minWidth != null) map[col.id] = col.minWidth;
    }
    return map;
  }, [columns]);

  const { getWidth, startResize, resetWidths } = useListTableColumnWidths(defaultWidths, {
    minWidths,
    storageKey: `${storageKey}:widths`,
  });

  const defaultVisibility = useMemo(
    () =>
      Object.fromEntries(
        columns.map((col) => [col.id, col.defaultVisible ?? true]),
      ) as Record<T, boolean>,
    [columns],
  );

  const isLayoutCustomized = useMemo(() => {
    const visibilityDiff = columns.some(
      (col) => (visibility[col.id] ?? true) !== (col.defaultVisible ?? true),
    );
    const widthDiff = columns.some((col) => getWidth(col.id) !== col.defaultWidth);
    return visibilityDiff || widthDiff;
  }, [columns, visibility, getWidth]);

  const resetLayout = useCallback(() => {
    setVisibility(defaultVisibility);
    try {
      localStorage.removeItem(`${storageKey}:visibility`);
    } catch {
      /* ignore */
    }
    resetWidths();
  }, [defaultVisibility, resetWidths, storageKey]);

  const setColumnVisible = useCallback(
    (columnId: T, visible: boolean) => {
      const col = columns.find((c) => c.id === columnId);
      if (col?.hideable === false) return;
      setVisibility((prev) => {
        const next = { ...prev, [columnId]: visible };
        saveVisibility(storageKey, next);
        return next;
      });
    },
    [storageKey, columns],
  );

  const isColumnVisible = useCallback(
    (columnId: T) => {
      const col = columns.find((c) => c.id === columnId);
      if (!col) return false;
      if (col.hideable === false) return true;
      return visibility[columnId] ?? true;
    },
    [columns, visibility],
  );

  const visibleColumnIds = useMemo(
    () => columns.filter((col) => isColumnVisible(col.id)).map((col) => col.id),
    [columns, isColumnVisible],
  );

  const tableMinWidth = useMemo(
    () => visibleColumnIds.reduce((sum, id) => sum + getWidth(id), 0),
    [visibleColumnIds, getWidth],
  );

  const toggleableColumns = pickerColumns;

  return {
    visibility,
    setColumnVisible,
    toggleableColumns,
    getWidth,
    startResize,
    visibleColumnIds,
    colSpan: visibleColumnIds.length,
    tableMinWidth,
    isColumnVisible,
    isLayoutCustomized,
    resetLayout,
  };
}

/** Nur Resize (keine Spalten-Sichtbarkeit) — z. B. Payroll-Untertabellen. */
export function useListBrowseTableResize<T extends string>(
  storageKey: string,
  widths: Record<T, number>,
  minWidths?: Partial<Record<T, number>>,
) {
  const columnIds = Object.keys(widths) as T[];
  const { getWidth, startResize } = useListTableColumnWidths(widths, {
    minWidths,
    storageKey: `${storageKey}:widths`,
  });
  const tableMinWidth = columnIds.reduce((sum, id) => sum + getWidth(id), 0);
  return { columnIds, getWidth, startResize, tableMinWidth, colSpan: columnIds.length };
}

/**
 * colgroup-Breiten für table-fixed Listen — Basisbreiten aus getWidth.
 * Restplatz wird in ListBrowseTableColGroup proportional auf alle Spalten verteilt.
 */
export function listBrowseTableColGroup<Id extends string>(
  columnIds: readonly Id[],
  getWidth: (id: Id) => number,
): { id: Id; width: number }[] {
  return columnIds.map((id) => ({
    id,
    width: getWidth(id),
  }));
}

export type ListTableColumnWidth = { id: string; width: number };

/**
 * Anzeige-Breiten für table-fixed Listen.
 * Regel:
 *  - Spalten werden NIE unter ihre gespeicherte Breite verkleinert.
 *  - Summe < Container → freier Platz wird proportional verteilt (Tabelle füllt aus).
 *  - Summe ≥ Container → Breiten bleiben, Tabelle scrollt horizontal.
 * Rückgabe enthält die Anzeige-Breiten (Summe = tableWidth) und die Tabellenbreite.
 */
export function computeListTableDisplayWidths(
  columns: ListTableColumnWidth[],
  containerWidth: number,
): { columns: ListTableColumnWidth[]; tableWidth: number } {
  const sum = columns.reduce((acc, col) => acc + col.width, 0);

  if (columns.length === 0 || sum <= 0 || containerWidth <= 0 || sum >= containerWidth) {
    return { columns, tableWidth: sum };
  }

  const extra = containerWidth - sum;
  let assigned = 0;
  const result = columns.map((col, index) => {
    if (index === columns.length - 1) {
      return { id: col.id, width: col.width + (extra - assigned) };
    }
    const add = Math.round(extra * (col.width / sum));
    assigned += add;
    return { id: col.id, width: col.width + add };
  });

  return { columns: result, tableWidth: containerWidth };
}
