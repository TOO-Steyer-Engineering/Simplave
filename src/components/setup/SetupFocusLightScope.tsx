"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { matchesSetupFocusPath } from "@/lib/setup/setup-focus-path";
import {
  applyColorSchemeToDocument,
  readStoredColorScheme,
  resolveColorScheme,
} from "@/lib/theme/app-color-scheme";
import { cn } from "@/lib/utils";

/**
 * Ersteinrichtungs-Routen (/dashboard, /onboarding) erzwingen helle Shell-Tokens
 * und Lightmode — unabhaengig von gespeicherter Dark-Mode-Wahl oder OS-Praeferenz.
 */
export function SetupFocusLightScope({
  active,
  className,
  children,
}: {
  active: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isSetupRoute = active && matchesSetupFocusPath(pathname);

  useEffect(() => {
    if (!isSetupRoute) return;

    const preferred = resolveColorScheme(readStoredColorScheme());
    applyColorSchemeToDocument("light");

    return () => {
      applyColorSchemeToDocument(preferred);
    };
  }, [isSetupRoute]);

  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col",
        isSetupRoute && "ui-installer-surface",
        className,
      )}
    >
      {children}
    </div>
  );
}
