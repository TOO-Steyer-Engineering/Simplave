"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { getAreaCreateActions, getLandingCreateActions } from "@/lib/shell/area-create-registry";
import {
  filterAreaCreateActions,
  type AreaCreateAction,
} from "@/lib/shell/filter-area-create-actions";
import { resolveAreaKey } from "@/lib/shell/resolve-area-key";
import type { AreaCreateKey } from "@/lib/shell/area-create-types";

type AreaCreateContextValue = {
  areaKey: AreaCreateKey | null;
  actions: AreaCreateAction[];
  activeActionId: string | null;
  openAction: (id: string) => void;
  closeAction: () => void;
  registerExtraActions: (id: string, actions: readonly AreaCreateAction[]) => void;
  unregisterExtraActions: (id: string) => void;
};

const AreaCreateContext = createContext<AreaCreateContextValue | null>(null);

function toGrantedSet(granted: ReadonlySet<string> | readonly string[]): ReadonlySet<string> {
  return granted instanceof Set ? granted : new Set(granted);
}

export function AreaCreateProvider({
  children,
  grantedPermissions,
}: {
  children: ReactNode;
  grantedPermissions: ReadonlySet<string> | readonly string[];
}) {
  const pathname = usePathname() ?? "";
  const areaKey = useMemo(() => resolveAreaKey(pathname), [pathname]);
  const granted = useMemo(() => toGrantedSet(grantedPermissions), [grantedPermissions]);
  const [extraById, setExtraById] = useState<Map<string, readonly AreaCreateAction[]>>(
    () => new Map(),
  );
  const registerExtraActions = useCallback((id: string, next: readonly AreaCreateAction[]) => {
    setExtraById((prev) => {
      const existing = prev.get(id);
      if (
        existing &&
        existing.length === next.length &&
        existing.every(
          (action, index) =>
            action.id === next[index]?.id && action.labelKey === next[index]?.labelKey,
        )
      ) {
        return prev;
      }
      const nextMap = new Map(prev);
      nextMap.set(id, next);
      return nextMap;
    });
  }, []);
  const unregisterExtraActions = useCallback((id: string) => {
    setExtraById((prev) => {
      if (!prev.has(id)) return prev;
      const nextMap = new Map(prev);
      nextMap.delete(id);
      return nextMap;
    });
  }, []);
  const actions = useMemo(() => {
    const base = filterAreaCreateActions(
      areaKey ? getAreaCreateActions(areaKey) : getLandingCreateActions(),
      granted,
    );
    const extras = filterAreaCreateActions([...extraById.values()].flat(), granted);
    // Seiteneigene Einträge zuerst (z. B. „Zeile anlegen“ in der Zeiterfassung).
    const seen = new Set(extras.map((action) => action.id));
    return [...extras, ...base.filter((action) => !seen.has(action.id))];
  }, [areaKey, granted, extraById]);

  const [activeActionId, setActiveActionId] = useState<string | null>(null);

  useEffect(() => {
    setActiveActionId(null);
  }, [areaKey]);

  const openAction = useCallback((id: string) => {
    setActiveActionId((prev) => {
      if (prev === id) {
        queueMicrotask(() => setActiveActionId(id));
        return null;
      }
      return id;
    });
  }, []);

  const closeAction = useCallback(() => {
    setActiveActionId(null);
  }, []);

  const value = useMemo(
    () => ({
      areaKey,
      actions,
      activeActionId,
      openAction,
      closeAction,
      registerExtraActions,
      unregisterExtraActions,
    }),
    [
      areaKey,
      actions,
      activeActionId,
      openAction,
      closeAction,
      registerExtraActions,
      unregisterExtraActions,
    ],
  );

  return <AreaCreateContext.Provider value={value}>{children}</AreaCreateContext.Provider>;
}

export function useAreaCreate(): AreaCreateContextValue {
  const ctx = useContext(AreaCreateContext);
  if (!ctx) {
    throw new Error("useAreaCreate must be used within AreaCreateProvider");
  }
  return ctx;
}

export function useAreaCreateOptional(): AreaCreateContextValue | null {
  return useContext(AreaCreateContext);
}

/** Opens a local create UI when the shell Erstellen-menu selects `actionId`. */
export function useAreaCreateActionBridge(actionId: string, onOpen: () => void) {
  const area = useAreaCreateOptional();
  const active = area?.activeActionId ?? null;
  useEffect(() => {
    if (active !== actionId) return;
    onOpen();
    area?.closeAction();
  }, [active, actionId, onOpen, area]);
}

/** Page-local Erstellen items (e.g. project-linked note) — unregisters on unmount. */
export function useRegisterAreaCreateActions(actions: readonly AreaCreateAction[]) {
  const area = useAreaCreateOptional();
  const id = useId();
  const register = area?.registerExtraActions;
  const unregister = area?.unregisterExtraActions;
  const actionsRef = useRef(actions);
  actionsRef.current = actions;
  const signature = actions.map((action) => `${action.id}:${action.labelKey}`).join("|");
  useEffect(() => {
    if (!register || !unregister) return;
    register(id, actionsRef.current);
    return () => unregister(id);
  }, [signature, id, register, unregister]);
}
