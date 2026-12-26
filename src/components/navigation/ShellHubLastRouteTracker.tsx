"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useShellHubNavigationScope } from "@/components/navigation/ShellHubNavigationProvider";
import { persistShellHubLastOpenRoute } from "@/lib/navigation/shell-hub-last-route";
import type { ShellHubId } from "@/lib/navigation/shell-hub-definitions";

type ShellHubLastRouteTrackerProps = {
  hubId: ShellHubId;
  memberRoutes: readonly string[];
};

/** Merkt die zuletzt geöffnete Hub-Seite pro User (`lastOpenRoute`). */
export function ShellHubLastRouteTracker({ hubId, memberRoutes }: ShellHubLastRouteTrackerProps) {
  const pathname = usePathname();
  const scope = useShellHubNavigationScope();

  useEffect(() => {
    if (!scope || !pathname) return;
    persistShellHubLastOpenRoute(scope.userId, scope.tenantId, hubId, pathname, memberRoutes);
  }, [hubId, memberRoutes, pathname, scope]);

  return null;
}
