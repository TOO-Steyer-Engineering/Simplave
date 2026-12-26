import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  getShellHubDefinition,
  type ShellHubId,
} from "@/lib/navigation/shell-hub-definitions";
import {
  resolveShellHubTargetRoute,
  SHELL_HUB_LAST_OPEN_ROUTE_COOKIE,
} from "@/lib/navigation/shell-hub-last-route";
import { requireRequestAccessContext } from "@/lib/server/request-context";

/**
 * Leitet Hub-Platzhalterseiten auf die zuletzt geöffnete Unterseite um
 * (Cookie/localStorage-Spiegel) — Fallback: erster Menubar-Tab (`defaultRoute`).
 */
export async function redirectShellHubLanding(hubId: ShellHubId): Promise<never> {
  const hub = getShellHubDefinition(hubId);
  if (!hub?.redirectOnLanding) {
    redirect(hub?.defaultRoute ?? "/dashboard");
  }

  const ctx = await requireRequestAccessContext("/auth/login");
  const tenantId = ctx.tenantId ?? "";
  const cookieStore = await cookies();
  const cookieRaw = cookieStore.get(SHELL_HUB_LAST_OPEN_ROUTE_COOKIE)?.value ?? null;
  const target = resolveShellHubTargetRoute(hubId, ctx.user.id, tenantId, cookieRaw);
  redirect(target);
}
