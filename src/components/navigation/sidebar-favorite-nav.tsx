"use client";

import {
  cloneElement,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { useSaveFeedback } from "@/components/save-state";
import { saveSidebarFavorites } from "@/app/(main)/_actions/sidebar-favorites";
import {
  SIDEBAR_FAVORITES_LIMIT,
  flattenVisibleNavHrefs,
  moveFavoriteHrefToFront,
  reorderVisibleFavorites,
  toggleFavoriteHref,
} from "@/lib/nav/sidebar-favorites";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";

type FavoriteNavContextValue = {
  hrefs: string[];
  atLimit: boolean;
  toggle: (href: string) => void;
  reorderVisible: (visibleOrder: string[]) => void;
  moveToFront: (href: string) => void;
};

const FavoriteNavContext = createContext<FavoriteNavContextValue | null>(null);

export function useFavoriteNav(): FavoriteNavContextValue | null {
  return useContext(FavoriteNavContext);
}

export function FavoriteNavProvider({
  sections,
  initialHrefs,
  children,
}: {
  sections: SidebarSection[];
  initialHrefs: string[];
  children: ReactNode;
}) {
  const { showPersistError } = useSaveFeedback();
  const [hrefs, setHrefs] = useState(initialHrefs);

  const initialKey = initialHrefs.join("\0");
  useEffect(() => {
    setHrefs(initialKey === "" ? [] : initialKey.split("\0"));
  }, [initialKey]);

  const persist = useCallback(
    async (next: string[]) => {
      const prev = hrefs;
      setHrefs(next);
      const visibleHrefs = [...flattenVisibleNavHrefs(sections).keys()];
      const result = await saveSidebarFavorites(next, visibleHrefs);
      if (!result.ok) {
        setHrefs(prev);
        showPersistError(result.error);
      }
    },
    [hrefs, sections, showPersistError],
  );

  const toggle = useCallback(
    (href: string) => {
      const next = toggleFavoriteHref(hrefs, href);
      if (next === hrefs) return;
      void persist(next);
    },
    [hrefs, persist],
  );

  const reorderVisible = useCallback(
    (visibleOrder: string[]) => {
      const next = reorderVisibleFavorites(hrefs, visibleOrder);
      if (next.length === hrefs.length && next.every((value, index) => value === hrefs[index])) {
        return;
      }
      void persist(next);
    },
    [hrefs, persist],
  );

  const moveToFront = useCallback(
    (href: string) => {
      const next = moveFavoriteHrefToFront(hrefs, href);
      if (next === hrefs) return;
      void persist(next);
    },
    [hrefs, persist],
  );

  const value = useMemo<FavoriteNavContextValue>(
    () => ({
      hrefs,
      atLimit: hrefs.length >= SIDEBAR_FAVORITES_LIMIT,
      toggle,
      reorderVisible,
      moveToFront,
    }),
    [hrefs, moveToFront, reorderVisible, toggle],
  );

  return <FavoriteNavContext.Provider value={value}>{children}</FavoriteNavContext.Provider>;
}

/** Layout-Wrapper ohne Rechtsklick — Favoriten nur noch per Stern (`FavoriteRowActions`). */
export function FavoriteNavWrap({
  href: _href,
  render,
  children,
}: {
  href: string;
  render: ReactElement<Record<string, unknown>>;
  children: ReactNode;
}) {
  void _href;
  return cloneElement(render, undefined, children);
}

/** Favoriten-Sterne in der Sidebar vorerst überall aus (Tree + Kompakt). */
export function FavoriteRowActions({
  href: _href,
  showMoveToFront: _showMoveToFront = false,
}: {
  href: string;
  showMoveToFront?: boolean;
}) {
  void _href;
  void _showMoveToFront;
  return null;
}
