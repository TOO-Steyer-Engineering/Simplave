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

type Entry = { id: string; node: ReactNode };

type FolderToolbarContextValue = {
  register: (id: string, node: ReactNode) => void;
  unregister: (id: string) => void;
};

const FolderToolbarContext = createContext<FolderToolbarContextValue | null>(null);
const FolderToolbarRenderContext = createContext<ReactNode | null>(null);

export function ProjectDetailFolderToolbarProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<Map<string, Entry>>(() => new Map());

  const register = useCallback((id: string, node: ReactNode) => {
    setEntries((prev) => {
      const next = new Map(prev);
      next.set(id, { id, node });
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
  const inset = useMemo(() => {
    const nodes = [...entries.values()];
    if (nodes.length === 0) return null;
    return (
      <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
        {nodes.map((entry) => (
          <div key={entry.id} className="contents">
            {entry.node}
          </div>
        ))}
      </div>
    );
  }, [entries]);

  return (
    <FolderToolbarContext.Provider value={value}>
      <FolderToolbarRenderContext.Provider value={inset}>{children}</FolderToolbarRenderContext.Provider>
    </FolderToolbarContext.Provider>
  );
}

export function useProjectDetailFolderToolbarOptional(): FolderToolbarContextValue | null {
  return useContext(FolderToolbarContext);
}

export function useProjectDetailFolderToolbarRender(): ReactNode | null {
  return useContext(FolderToolbarRenderContext);
}

/**
 * Registers view chrome (Liste/Kanban/Filter/Spalten) into the project folder row.
 * Must not be nested inside `ShellHeaderInset` — that re-renders outside this provider
 * and the tools fall back into the sticky header.
 */
export function ProjectDetailFolderToolbar({ children }: { children: ReactNode }) {
  const ctx = useContext(FolderToolbarContext);
  const id = useId();

  useLayoutEffect(() => {
    if (!ctx) return;
    if (children == null || children === false) {
      ctx.unregister(id);
      return;
    }
    ctx.register(id, children);
    return () => ctx.unregister(id);
  }, [children, ctx, id]);

  if (!ctx) return <>{children}</>;
  return null;
}
