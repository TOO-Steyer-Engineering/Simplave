import {
  getShellHubDefinition,
  isPathInShellHub,
  isShellHubLandingPath,
  resolveShellHubOpenRoute,
  type ShellHubDefinition,
  type ShellHubId,
} from "@/lib/navigation/shell-hub-definitions";

/** localStorage-Schlüssel-Basis — pro User und Mandant qualifiziert. */
export const SHELL_HUB_LAST_OPEN_ROUTE_STORAGE_KEY = "easyerp.shell-hub.last-open-route.v1";

/** Cookie-Spiegel für serverseitige Hub-Landing-Redirects. */
export const SHELL_HUB_LAST_OPEN_ROUTE_COOKIE = SHELL_HUB_LAST_OPEN_ROUTE_STORAGE_KEY;

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 400;

export type ShellHubLastOpenRoutes = Partial<Record<ShellHubId, string>>;

type ShellHubLastRouteEnvelope = {
  u: string;
  t: string;
  hubs: ShellHubLastOpenRoutes;
};

export function buildShellHubLastRouteStorageKey(userId: string, tenantId: string): string {
  return `${SHELL_HUB_LAST_OPEN_ROUTE_STORAGE_KEY}:${userId}:${tenantId}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseEnvelope(raw: string | null | undefined): ShellHubLastRouteEnvelope | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;
    if (typeof parsed.u !== "string" || typeof parsed.t !== "string" || !isRecord(parsed.hubs)) {
      return null;
    }
    const hubs: ShellHubLastOpenRoutes = {};
    for (const [key, value] of Object.entries(parsed.hubs)) {
      if (typeof value === "string" && value.startsWith("/")) {
        hubs[key as ShellHubId] = value;
      }
    }
    return { u: parsed.u, t: parsed.t, hubs };
  } catch {
    return null;
  }
}

function serializeEnvelope(envelope: ShellHubLastRouteEnvelope): string {
  return JSON.stringify(envelope);
}

function readEnvelope(userId: string, tenantId: string): ShellHubLastRouteEnvelope {
  if (typeof window === "undefined") {
    return { u: userId, t: tenantId, hubs: {} };
  }
  try {
    const raw = localStorage.getItem(buildShellHubLastRouteStorageKey(userId, tenantId));
    const parsed = parseEnvelope(raw);
    if (parsed && parsed.u === userId && parsed.t === tenantId) {
      return parsed;
    }
  } catch {
    /* ignore */
  }
  return { u: userId, t: tenantId, hubs: {} };
}

function writeEnvelope(envelope: ShellHubLastRouteEnvelope): void {
  if (typeof window === "undefined") return;
  const payload = serializeEnvelope(envelope);
  try {
    localStorage.setItem(
      buildShellHubLastRouteStorageKey(envelope.u, envelope.t),
      payload,
    );
  } catch {
    /* ignore */
  }
  try {
    document.cookie = `${SHELL_HUB_LAST_OPEN_ROUTE_COOKIE}=${encodeURIComponent(payload)}; Path=/; Max-Age=${COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
  } catch {
    /* ignore */
  }
}

export function readShellHubLastOpenRoutes(
  userId: string,
  tenantId: string,
): ShellHubLastOpenRoutes {
  return readEnvelope(userId, tenantId).hubs;
}

export function readShellHubLastOpenRoute(
  userId: string,
  tenantId: string,
  hubId: ShellHubId,
): string | null {
  return readShellHubLastOpenRoutes(userId, tenantId)[hubId] ?? null;
}

export function parseShellHubLastRouteCookie(
  raw: string | null | undefined,
  userId: string,
  tenantId: string,
): ShellHubLastOpenRoutes {
  const parsed = parseEnvelope(raw ? decodeURIComponent(raw) : null);
  if (!parsed || parsed.u !== userId || parsed.t !== tenantId) {
    return {};
  }
  return parsed.hubs;
}

function sanitizeRouteForHub(hub: ShellHubDefinition, pathname: string): string | null {
  if (!isPathInShellHub(pathname, hub)) return null;
  if (isShellHubLandingPath(pathname, hub)) return null;
  return pathname;
}

export function persistShellHubLastOpenRoute(
  userId: string,
  tenantId: string,
  hubId: ShellHubId,
  pathname: string,
  memberRoutes?: readonly string[],
): void {
  const hub =
    getShellHubDefinition(hubId) ??
    (memberRoutes && memberRoutes.length > 0
      ? ({
          id: hubId,
          landingRoute: memberRoutes[0]!,
          defaultRoute: memberRoutes[0]!,
          memberRoutes,
          redirectOnLanding: false,
        } satisfies ShellHubDefinition)
      : undefined);

  if (!hub) return;

  const route = sanitizeRouteForHub(hub, pathname);
  if (!route) return;

  const envelope = readEnvelope(userId, tenantId);
  envelope.hubs[hubId] = route;
  writeEnvelope(envelope);
}

export function resolveShellHubTargetRoute(
  hubId: ShellHubId,
  userId: string,
  tenantId: string,
  cookieRaw?: string | null,
): string {
  const hub = getShellHubDefinition(hubId);
  if (!hub) {
    throw new Error(`Unknown shell hub: ${hubId}`);
  }
  const cookieRoutes = parseShellHubLastRouteCookie(cookieRaw ?? null, userId, tenantId);
  const lastOpenRoute = cookieRoutes[hubId] ?? readShellHubLastOpenRoute(userId, tenantId, hubId);
  return resolveShellHubOpenRoute(hub, lastOpenRoute);
}
