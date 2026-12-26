"use client";

import { useLayoutEffect } from "react";
import type { GuiScaleProfile } from "@/lib/design/gui-scale";
import { getGuiScaleCssValue } from "@/lib/design/gui-scale";
import { applyScrollbarsVisibilityToDocument } from "@/lib/design/scrollbars";
import {
  effectiveThemeToDomPropertyMap,
  type EffectiveTheme,
} from "@/lib/theme/effective-theme";
import { loginBrandCookieString } from "@/lib/theme/login-brand";

/**
 * Einziger Client-Sync für Mandanten-Theme auf `document.documentElement`.
 * Entspricht dem SSR-Block im Main-Layout (gleiche Property-Map → kein Rückfall auf Alt-Farben nach Save/Hydration).
 */
export function DocumentThemeSync({
  theme,
  guiScale,
  showScrollbars,
}: {
  theme: EffectiveTheme;
  guiScale: GuiScaleProfile;
  showScrollbars: boolean;
}) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const map = effectiveThemeToDomPropertyMap(
      theme,
      getGuiScaleCssValue(guiScale)
    );
    for (const [key, value] of Object.entries(map)) {
      root.style.setProperty(key, value);
    }
    applyScrollbarsVisibilityToDocument(root, showScrollbars);
    // Für die Login-Seite nach dem Abmelden: Farbe des aktiven Mandanten merken.
    document.cookie = loginBrandCookieString(theme.primary, location.protocol === "https:");
  }, [
    theme.primary,
    theme.secondary,
    theme.accent,
    theme.background,
    guiScale,
    showScrollbars,
  ]);

  return null;
}
