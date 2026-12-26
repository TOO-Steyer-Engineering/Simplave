"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useClientMounted } from "@/lib/react/use-client-mounted";
import {
  DEFAULT_NAV_DENSITY,
  readStoredNavDensity,
  resolveNavDensity,
  writeStoredNavDensity,
  type NavDensity,
} from "@/lib/nav/nav-density";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";
import { foldSectionsToCompactRows } from "@/lib/nav/fold-group-label-items-for-compact";

type NavDensityContextValue = {
  density: NavDensity;
  toggleDensity: () => void;
  userId: string;
  sections: SidebarSection[];
  displaySections: SidebarSection[];
  registerStickyNav: () => void;
  unregisterStickyNav: () => void;
  hasStickyNav: boolean;
};

const NavDensityContext = createContext<NavDensityContextValue | null>(null);

export function NavDensityProvider({
  userId,
  sections,
  children,
}: {
  userId: string;
  sections: SidebarSection[];
  children: ReactNode;
}) {
  const mounted = useClientMounted();
  const [density, setDensity] = useState<NavDensity>(DEFAULT_NAV_DENSITY);
  const [stickyCount, setStickyCount] = useState(0);

  useEffect(() => {
    if (!mounted || !userId) return;
    setDensity(resolveNavDensity(readStoredNavDensity(userId)));
  }, [mounted, userId]);

  const toggleDensity = useCallback(() => {
    setDensity((prev) => {
      const next: NavDensity = prev === "compact" ? "tree" : "compact";
      if (userId) writeStoredNavDensity(userId, next);
      return next;
    });
  }, [userId]);

  const registerStickyNav = useCallback(() => {
    setStickyCount((n) => n + 1);
  }, []);

  const unregisterStickyNav = useCallback(() => {
    setStickyCount((n) => Math.max(0, n - 1));
  }, []);

  const resolvedDensity = mounted ? density : DEFAULT_NAV_DENSITY;
  const displaySections = useMemo(
    () => (resolvedDensity === "compact" ? foldSectionsToCompactRows(sections) : sections),
    [resolvedDensity, sections],
  );

  const value = useMemo<NavDensityContextValue>(
    () => ({
      density: resolvedDensity,
      toggleDensity,
      userId,
      sections,
      displaySections,
      registerStickyNav,
      unregisterStickyNav,
      hasStickyNav: stickyCount > 0,
    }),
    [
      resolvedDensity,
      toggleDensity,
      userId,
      sections,
      displaySections,
      registerStickyNav,
      unregisterStickyNav,
      stickyCount,
    ],
  );

  return <NavDensityContext.Provider value={value}>{children}</NavDensityContext.Provider>;
}

export function useNavDensityContext(): NavDensityContextValue | null {
  return useContext(NavDensityContext);
}

export function useNavDensity(): NavDensity {
  return useContext(NavDensityContext)?.density ?? DEFAULT_NAV_DENSITY;
}
