"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { syncThemeColorMeta } from "@/lib/theme/app-color-scheme";

/** Hält die iOS-Statusleiste an der echten Fläche, auch nach Client-Navigation. */
export function ThemeColorSync() {
  const pathname = usePathname();

  useEffect(() => {
    const scheme = document.documentElement.classList.contains("dark") ? "dark" : "light";
    syncThemeColorMeta(scheme);
  }, [pathname]);

  return null;
}
