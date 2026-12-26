"use client";

import { createContext, useContext, type ReactNode } from "react";

const BrowseMobileToolsMenuContext = createContext(false);

/** True innerhalb von `data-browse-mobile-tools-menu` — Nested-Overlays inline rendern. */
export function useBrowseMobileToolsMenu() {
  return useContext(BrowseMobileToolsMenuContext);
}

export function BrowseMobileToolsMenuProvider({ children }: { children: ReactNode }) {
  return (
    <BrowseMobileToolsMenuContext.Provider value={true}>
      {children}
    </BrowseMobileToolsMenuContext.Provider>
  );
}

/** Date/Time-Picker & Combobox bleiben eigene Overlay-Steuerung. */
export function BrowseMobileToolsNestingPause({ children }: { children: ReactNode }) {
  return (
    <BrowseMobileToolsMenuContext.Provider value={false}>
      {children}
    </BrowseMobileToolsMenuContext.Provider>
  );
}
