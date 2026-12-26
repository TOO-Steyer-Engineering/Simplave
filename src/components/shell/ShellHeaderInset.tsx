"use client";

import {
  createContext,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";

type InsetEntry = {
  id: string;
  order: number;
  node: ReactNode;
};

type ShellHeaderInsetContextValue = {
  register: (id: string, node: ReactNode, order: number) => void;
  unregister: (id: string) => void;
};

const ShellHeaderInsetContext = createContext<ShellHeaderInsetContextValue | null>(null);

/**
 * Orders ≤ this are L3/L4 tab chrome (ContextTabs −20/−15).
 * They share one track so the subheader reads as a single pill row.
 */
export const SHELL_TAB_CHROME_ORDER_MAX = -15;

/**
 * Eine Zeile, feste 28px. Overflow der Tabs liegt in
 * `HorizontalTabsOverflowScroll`, nicht im Track.
 */
const SHELL_TAB_CHROME_TRACK_CLASS =
  "flex h-7 max-h-7 min-h-7 min-w-0 max-w-full flex-nowrap items-center gap-1.5 overflow-x-hidden overflow-y-visible rounded-lg bg-transparent";

function mergeInsets(entries: ReadonlyMap<string, InsetEntry>): ReactNode | null {
  const sorted = [...entries.values()].sort(
    (a, b) => a.order - b.order || a.id.localeCompare(b.id),
  );
  if (sorted.length === 0) return null;

  const chrome = sorted.filter((entry) => entry.order <= SHELL_TAB_CHROME_ORDER_MAX);
  const rest = sorted.filter((entry) => entry.order > SHELL_TAB_CHROME_ORDER_MAX);
  const shareRow = rest.length > 0;

  const chromeNode =
    chrome.length === 0 ? null : (
      <div
        data-shell-tab-chrome=""
        className={cn(SHELL_TAB_CHROME_TRACK_CLASS, "flex-1")}
      >
        {chrome.map((entry) => (
          <div key={entry.id} className="contents">
            {entry.node}
          </div>
        ))}
      </div>
    );

  if (rest.length === 0) return chromeNode;
  if (!chromeNode && rest.length === 1) return rest[0]!.node;

  return (
    <div
      data-shell-subheader-row=""
      className="flex h-full min-h-0 min-w-0 flex-1 flex-nowrap items-center gap-1 overflow-x-hidden overflow-y-visible"
    >
      {chromeNode}
      <div
        data-shell-subheader-actions=""
        className="flex shrink-0 flex-nowrap items-center justify-end gap-1"
      >
        {rest.map((entry) => (
          <div key={entry.id} className="contents">
            {entry.node}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ShellHeaderInsetProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<Map<string, InsetEntry>>(() => new Map());

  const register = useCallback((id: string, node: ReactNode, order: number) => {
    setEntries((prev) => {
      const next = new Map(prev);
      next.set(id, { id, order, node });
      return next;
    });
  }, []);

  const unregister = useCallback((id: string) => {
    setEntries((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Map(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const value = useMemo(() => ({ register, unregister }), [register, unregister]);
  const inset = useMemo(() => mergeInsets(entries), [entries]);

  return (
    <ShellHeaderInsetContext.Provider value={value}>
      <ShellHeaderInsetRenderContext.Provider value={inset}>{children}</ShellHeaderInsetRenderContext.Provider>
    </ShellHeaderInsetContext.Provider>
  );
}

const ShellHeaderInsetRenderContext = createContext<ReactNode | null>(null);

export function useShellHeaderInsetRender(): ReactNode | null {
  return useContext(ShellHeaderInsetRenderContext);
}

function useShellHeaderInsetContext(): ShellHeaderInsetContextValue {
  const ctx = useContext(ShellHeaderInsetContext);
  if (!ctx) {
    throw new Error("ShellHeaderInset must be used within ShellHeaderInsetProvider");
  }
  return ctx;
}

type ShellHeaderInsetProps = {
  children: ReactNode;
  /** Lower values render first (e.g. page title before finance watchlist toolbar). */
  order?: number;
};

/** Registers children for the sticky page subheader (below the global MainShell header). */
export function ShellHeaderInset({ children, order = 0 }: ShellHeaderInsetProps) {
  const { register, unregister } = useShellHeaderInsetContext();
  const id = useId();

  useLayoutEffect(() => {
    if (children == null || children === false) {
      unregister(id);
      return;
    }
    register(id, children, order);
    return () => unregister(id);
  }, [children, order, id, register, unregister]);

  return null;
}
