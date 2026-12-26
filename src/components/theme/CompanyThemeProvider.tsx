"use client";

import { createContext, useContext } from "react";
import type { GuiScaleProfile } from "@/lib/design/gui-scale";
import type { EffectiveTheme } from "@/lib/theme/effective-theme";
import { cn } from "@/lib/utils";

type TenantThemeContextValue = {
  theme: EffectiveTheme;
  guiScale: GuiScaleProfile;
};

const TenantThemeContext = createContext<TenantThemeContextValue | null>(null);

/** Lesezugriff auf das wirksame Mandanten-Theme (ohne direkte Persistenz-Felder zu exponieren). */
export function useTenantTheme(): TenantThemeContextValue | null {
  return useContext(TenantThemeContext);
}

/**
 * Shell-Root für das eingeloggte Haupt-Layout.
 * Theme-Farben liegen ausschließlich auf `document.documentElement` (SSR + {@link DocumentThemeSync});
 * hier nur React-Kontext für Komponenten, die programmatisch auf das EffectiveTheme zugreifen.
 */
export function CompanyThemeProvider({
  theme,
  guiScale,
  className,
  children,
}: {
  theme: EffectiveTheme;
  guiScale: GuiScaleProfile;
  /** Shell-Layout: echtes Flex-Column-Root (kein display:contents – vermeidet Layout-/Inheritance-Probleme). */
  className?: string;
  children: React.ReactNode;
}) {
  const rootClass = cn("flex min-h-0 min-w-0 flex-col", className);
  return (
    <TenantThemeContext.Provider value={{ theme, guiScale }}>
      <div data-app-viewport="" className={rootClass}>{children}</div>
    </TenantThemeContext.Provider>
  );
}
