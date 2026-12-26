"use client";

import { createContext, useContext, type ReactNode } from "react";

const ShellHubSectionContext = createContext(false);

/** Unterdrückt ShellPageTitle in MainShellHeader für Seiteninhalt unter VerticalTreeNav — nicht für den Hub-Titel selbst. */
export function ShellHubSectionProvider({ children }: { children: ReactNode }) {
  return <ShellHubSectionContext.Provider value={true}>{children}</ShellHubSectionContext.Provider>;
}

export function useShellHubSectionActive(): boolean {
  return useContext(ShellHubSectionContext);
}
