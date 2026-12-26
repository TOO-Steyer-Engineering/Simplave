"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { isProjectWorkspacePath, resolveSimplaveLastProjectHref } from "@/lib/nav/simplave-hub";

const PROJECT_KEY = "simplave-last-project";

type ShellAreaContextValue = {
  launcherOpen: boolean;
  setLauncherOpen: (open: boolean) => void;
  lastProjectHref: string;
};

const ShellAreaContext = React.createContext<ShellAreaContextValue | null>(null);

export function ShellAreaProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  const [launcherOpen, setLauncherOpen] = React.useState(false);
  const [lastProjectHref, setLastProjectHref] = React.useState(() =>
    resolveSimplaveLastProjectHref(null, pathname),
  );

  React.useEffect(() => {
    try {
      const project = sessionStorage.getItem(PROJECT_KEY);
      setLastProjectHref(resolveSimplaveLastProjectHref(project, pathname));
    } catch {
      setLastProjectHref(resolveSimplaveLastProjectHref(null, pathname));
    }
  }, [pathname]);

  React.useEffect(() => {
    if (!isProjectWorkspacePath(pathname)) return;
    setLastProjectHref(pathname);
    try {
      sessionStorage.setItem(PROJECT_KEY, pathname);
    } catch {
      /* ignore */
    }
  }, [pathname]);

  const value = React.useMemo(
    () => ({
      launcherOpen,
      setLauncherOpen,
      lastProjectHref,
    }),
    [launcherOpen, lastProjectHref],
  );

  return <ShellAreaContext.Provider value={value}>{children}</ShellAreaContext.Provider>;
}

export function useShellArea(): ShellAreaContextValue {
  const ctx = React.useContext(ShellAreaContext);
  if (!ctx) {
    throw new Error("useShellArea must be used within ShellAreaProvider");
  }
  return ctx;
}
