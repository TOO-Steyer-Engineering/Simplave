// Kein `server-only`-Guard und keine Imports aus `@/lib/server/main-access`
// (das zieht `next/headers` in die Kette): Dieses Modul wird vom Custom-Server
// (server.ts, via tsx) außerhalb der Next-Bundling-Pipeline geladen. Die reinen
// Rollen-Helfer sind daher unten dupliziert (Parität zu main-access).
import { createServerClient } from "@supabase/ssr";
import { getPublicDatabaseRuntimeConfig } from "@/lib/database/runtime.server";

/** Rollen, die – wie „Daten & Hosting“ – den Automations-Editor nutzen dürfen. */
const ROLES_DATA_HOSTING_NAV = ["admin", "gf", "it_admin", "it/admin"] as const;

function normalizeTenantRoleName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Spiegel von main-access.hasAnyNormalizedRole (inkl. flach-normalisierter Vergleich). */
function hasAnyNormalizedRole(roleNames: string[], allowedLower: readonly string[]): boolean {
  const normalized = roleNames.map(normalizeTenantRoleName).filter(Boolean);
  const set = new Set(normalized);
  for (const a of allowedLower) {
    if (set.has(normalizeTenantRoleName(a))) return true;
  }
  const flatKey = (s: string) => s.replace(/\s/g, "").replaceAll("/", "").replaceAll("_", "");
  const flatAllowed = allowedLower.map((s) => flatKey(normalizeTenantRoleName(s)));
  return normalized.map(flatKey).some((f) => flatAllowed.includes(f));
}

/**
 * Autorisierung für den WebSocket-Upgrade des Automations-Editors.
 *
 * Läuft im Custom-Server AUSSERHALB des Next-Request-Lebenszyklus — daher kein
 * Zugriff auf `next/headers`/`cookies()`. Die Session wird stattdessen direkt aus
 * dem Cookie-Header des Handshakes rekonstruiert und über einen Supabase-
 * Server-Client validiert. Die Rollen-Entscheidung ist deckungsgleich zu
 * `requireAutomationsAdmin` (Daten-&-Hosting-Rollen ODER has_plus_admin).
 */

export type AutomationsUpgradeAuth =
  | { ok: true }
  | { ok: false; reason: "unauthenticated" | "forbidden" | "unconfigured" };

type CookiePair = { name: string; value: string };

function parseCookieHeader(header: string | undefined): CookiePair[] {
  if (!header) return [];
  const pairs: CookiePair[] = [];
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    if (!name) continue;
    let value = part.slice(idx + 1).trim();
    try {
      value = decodeURIComponent(value);
    } catch {
      // Wert bleibt wie geliefert, falls kein valides percent-encoding.
    }
    pairs.push({ name, value });
  }
  return pairs;
}

function roleNamesFromRows(rows: unknown): string[] {
  const names = ((rows ?? []) as Array<{ roles?: unknown }>).flatMap((row) => {
    const r = row?.roles;
    if (!r) return [];
    if (Array.isArray(r)) {
      return r
        .map((x) => (x as { name?: unknown })?.name)
        .filter((n): n is string => typeof n === "string" && n.length > 0);
    }
    const name = (r as { name?: unknown })?.name;
    return typeof name === "string" && name.length > 0 ? [name] : [];
  });
  return Array.from(new Set(names));
}

export async function authorizeAutomationsUpgrade(
  cookieHeader: string | undefined,
): Promise<AutomationsUpgradeAuth> {
  const config = await getPublicDatabaseRuntimeConfig();
  if (!config) return { ok: false, reason: "unconfigured" };

  const cookies = parseCookieHeader(cookieHeader);
  const supabase = createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll() {
        return cookies;
      },
      setAll() {
        // Upgrade-Handschlag: keine Set-Cookie-Semantik.
      },
    },
  });

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return { ok: false, reason: "unauthenticated" };

  // Schnellster Pfad: Tenant-Admin.
  try {
    const { data } = await supabase.rpc("has_plus_admin");
    if (data === true) return { ok: true };
  } catch {
    // RPC evtl. nicht verfügbar → Rollen-Fallback.
  }

  // Rollen-Fallback (Parität zu requireAutomationsAdmin).
  let tenantId: string | null = null;
  try {
    const { data } = await supabase.rpc("current_tenant_id");
    if (typeof data === "string" && data.trim()) tenantId = data;
  } catch {
    // Ohne Tenant-Filter weiter (wie getCurrentUserRoles-Fallback).
  }

  let query = supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
  if (tenantId) query = query.eq("tenant_id", tenantId);
  const { data: roleRows } = await query;

  const roles = roleNamesFromRows(roleRows);
  if (hasAnyNormalizedRole(roles, ROLES_DATA_HOSTING_NAV)) return { ok: true };

  return { ok: false, reason: "forbidden" };
}
