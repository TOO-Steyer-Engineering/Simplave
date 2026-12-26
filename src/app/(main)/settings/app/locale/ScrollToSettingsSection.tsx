"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

/**
 * Deep-Link aus /settings/app/currency (Redirect) und Setup-Tasks (?section=…).
 */
export function ScrollToSettingsSection() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const section = searchParams.get("section");
    if (section === "regional-formats") {
      document.getElementById("regional-formats")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (section === "tenant-default-language") {
      document.getElementById("tenant-default-language")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [searchParams]);

  return null;
}
