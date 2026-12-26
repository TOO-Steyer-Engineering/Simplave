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

type SlotContextValue = {
  register: (id: string, node: ReactNode | null) => void;
};

const SlotContext = createContext<SlotContextValue | null>(null);
const SlotRenderContext = createContext<ReactNode | null>(null);

export function ProjectsWorkspaceDetailHeaderSlotProvider({
  children,
}: {
  children: ReactNode;
}) {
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
    <SlotContext.Provider value={value}>
      <SlotRenderContext.Provider value={slot}>{children}</SlotRenderContext.Provider>
    </SlotContext.Provider>
  );
}

export function useProjectsWorkspaceDetailHeaderSlotRender(): ReactNode | null {
  return useContext(SlotRenderContext);
}

/** Phone: Aktionen rechts in der h-9-Zeile neben Zurück (nicht im unteren Dock). */
export function useProjectsWorkspaceDetailHeaderSlot(node: ReactNode) {
  const ctx = useContext(SlotContext);
  const id = useId();

  useLayoutEffect(() => {
    if (!ctx) return;
    ctx.register(id, node);
    return () => ctx.register(id, null);
  }, [ctx, id, node]);
}
