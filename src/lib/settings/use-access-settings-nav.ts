"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { resolveAdminSection } from "@/lib/nav/module-hub-tabs";
import {
  accessHubUrl,
  mergeAccessSettingsParams,
  parseAccessSettingsParams,
  type AccessSettingsUrlParams,
} from "./access-settings-url";

export function useAccessSettingsNav() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return (patch: Partial<AccessSettingsUrlParams>) => {
    const current = parseAccessSettingsParams(searchParams, pathname);
    const hubSection = resolveAdminSection(
      "zugriff",
      searchParams.get("section"),
    );
    router.replace(accessHubUrl(mergeAccessSettingsParams(current, patch), pathname, hubSection), {
      scroll: false,
    });
  };
}
