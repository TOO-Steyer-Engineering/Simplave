"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

type ColumnWidthMap = Record<string, number>;

function loadWidths(
  storageKey: string | undefined,
  defaults: ColumnWidthMap,
): ColumnWidthMap {
  const base = { ...defaults };
  if (!storageKey || typeof window === "undefined") return base;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as ColumnWidthMap;
    return { ...base, ...parsed };
  } catch {
    return base;
  }
}

function saveWidths(storageKey: string | undefined, widths: ColumnWidthMap) {
  if (!storageKey || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(widths));
  } catch {
    /* ignore quota */
  }
}

type Options<T extends string> = {
  minWidths?: Partial<Record<T, number>>;
  storageKey?: string;
  maxWidth?: number;
};

/** Drag-Resize für table-fixed Listen mit optionaler localStorage-Persistenz. */
export function useListTableColumnWidths<T extends string>(
  defaults: Record<T, number>,
  options?: Options<T>,
) {
  const { minWidths = {} as Partial<Record<T, number>>, storageKey, maxWidth = 640 } =
    options ?? {};
  const defaultsRef = useRef(defaults);
  defaultsRef.current = defaults;
  const [widths, setWidths] = useState<ColumnWidthMap>(() => ({ ...defaults }));
  const widthsRef = useRef(widths);
  widthsRef.current = widths;

  useEffect(() => {
    if (!storageKey) return;
    const persisted = loadWidths(storageKey, defaultsRef.current);
    setWidths(persisted);
    widthsRef.current = persisted;
  }, [storageKey]);

  const clampWidth = useCallback(
    (columnId: T, width: number) => {
      const min = minWidths[columnId] ?? 48;
      return Math.min(maxWidth, Math.max(min, Math.round(width)));
    },
    [minWidths, maxWidth],
  );

  const getWidth = useCallback(
    (columnId: T) => clampWidth(columnId, widths[columnId] ?? defaults[columnId]),
    [clampWidth, widths, defaults],
  );

  const setColumnWidth = useCallback(
    (columnId: T, width: number, persist = false) => {
      const clamped = clampWidth(columnId, width);
      setWidths((prev) => {
        const next = { ...prev, [columnId]: clamped };
        widthsRef.current = next;
        if (persist) saveWidths(storageKey, next);
        return next;
      });
    },
    [clampWidth, storageKey],
  );

  const startResize = useCallback(
    (columnId: T, event: ReactPointerEvent) => {
      event.preventDefault();
      event.stopPropagation();

      const handle = event.currentTarget as HTMLElement;
      handle.setPointerCapture(event.pointerId);

      const startX = event.clientX;
      const startWidth = widthsRef.current[columnId] ?? defaults[columnId];

      const onPointerMove = (e: PointerEvent) => {
        const delta = e.clientX - startX;
        setColumnWidth(columnId, startWidth + delta, false);
      };

      const onPointerUp = (e: PointerEvent) => {
        handle.releasePointerCapture(e.pointerId);
        document.body.style.removeProperty("cursor");
        document.body.style.removeProperty("user-select");
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        saveWidths(storageKey, widthsRef.current);
      };

      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
    },
    [defaults, setColumnWidth, storageKey],
  );

  const resetWidths = useCallback(() => {
    const next = { ...defaultsRef.current };
    widthsRef.current = next;
    setWidths(next);
    if (storageKey) {
      try {
        localStorage.removeItem(storageKey);
      } catch {
        /* ignore */
      }
    }
  }, [storageKey]);

  return { widths, getWidth, startResize, setColumnWidth, resetWidths };
}
