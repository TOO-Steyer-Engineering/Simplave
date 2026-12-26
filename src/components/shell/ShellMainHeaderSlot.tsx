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

type SlotEntry = {
  id: string;
  node: ReactNode;
};

type ShellMainHeaderSlotContextValue = {
  register: (id: string, node: ReactNode | null) => void;
};

const ShellMainHeaderSlotContext = createContext<ShellMainHeaderSlotContextValue | null>(null);
const ShellMainHeaderSlotRenderContext = createContext<ReactNode | null>(null);

export function ShellMainHeaderSlotProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<Map<string, SlotEntry>>(() => new Map());

  const register = useCallback((id: string, node: ReactNode | null) => {
    setEntries((prev) => {
      const next = new Map(prev);
      if (node == null || node === false) {
        next.delete(id);
      } else {
        next.set(id, { id, node });
      }
      return next;
    });
  }, []);

  const slot = useMemo(() => {
    const sorted = [...entries.values()].sort((a, b) => a.id.localeCompare(b.id));
    if (sorted.length === 0) return null;
    if (sorted.length === 1) return sorted[0]!.node;
    return (
      <>
        {sorted.map((entry) => (
          <div key={entry.id} className="contents">
            {entry.node}
          </div>
        ))}
      </>
    );
  }, [entries]);

  const value = useMemo(() => ({ register }), [register]);

  return (
    <ShellMainHeaderSlotContext.Provider value={value}>
      <ShellMainHeaderSlotRenderContext.Provider value={slot}>{children}</ShellMainHeaderSlotRenderContext.Provider>
    </ShellMainHeaderSlotContext.Provider>
  );
}

export function useShellMainHeaderSlotRender(): ReactNode | null {
  return useContext(ShellMainHeaderSlotRenderContext);
}

/** Page-local actions in Page-Subheader (desktop), rechts neben dem Inset. */
export function useShellMainHeaderSlot(node: ReactNode) {
  const ctx = useContext(ShellMainHeaderSlotContext);
  const id = useId();

  useLayoutEffect(() => {
    if (!ctx) return;
    ctx.register(id, node);
    return () => ctx.register(id, null);
  }, [ctx, id, node]);
}
