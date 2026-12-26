import "server-only";

import { headers } from "next/headers";

import { getRuntimeSelfHostedStackConfig } from "@/lib/database/runtime.server";

function configuredOriginFromEnv(): string {
  return (
    process.env.EASYERP_PUBLIC_APP_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.EASYERP_APP_URL ??
    ""
  ).trim();
}

async function requestOrigin(): Promise<string> {
  try {
    const hdr = await headers();
    const host = (hdr.get("x-forwarded-host") ?? hdr.get("host") ?? "").split(",")[0]?.trim();
    if (!host) return "";
    const proto = (hdr.get("x-forwarded-proto") ?? "http").split(",")[0]?.trim() || "http";
    return `${proto}://${host}`;
  } catch {
    // außerhalb eines Request-Kontexts
    return "";
  }
}

function isLoopbackOrigin(origin: string): boolean {
  try {
    const host = new URL(origin).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host.endsWith(".localhost");
  } catch {
    return false;
  }
}

function toRedirect(origin: string): string {
  try {
    const url = new URL(origin);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("recovery_origin_not_configured");
    }
    return new URL("/auth/reset-password", url.origin).toString();
  } catch {
    throw new Error("recovery_origin_not_configured");
  }
}

/**
 * Öffentliche Login-/Recovery-Redirect-URL für GoTrue.
 *
 * `trustRequestHost: true` (Standard) gilt für angemeldete Admins: Env zuerst, sonst der
 * Host, über den der Admin die App gerade nutzt, sonst die bei der Einrichtung gespeicherte
 * Site-URL.
 *
 * `trustRequestHost: false` gilt für anonyme Anfragen („Passwort vergessen“ per Mail).
 * Dort bestimmt der Anfragende den Host-Header; ein gefälschter Host würde einen gültigen
 * Link auf eine fremde Seite in die Mail schreiben. Deshalb nur Env oder gespeicherte
 * Site-URL; eine gespeicherte localhost-Adresse zählt nur, wenn die App auch so
 * aufgerufen wird (sonst wäre der Link für den Empfänger tot). Ohne beides wirft die
 * Funktion, und die Anfrage geht an den Admin.
 */
export async function resolveRecoveryRedirectTo(
  options: { trustRequestHost?: boolean } = {},
): Promise<string> {
  const trustRequestHost = options.trustRequestHost ?? true;
  const fromEnv = configuredOriginFromEnv();
  if (fromEnv) return toRedirect(fromEnv);

  const stored = (await getRuntimeSelfHostedStackConfig().catch(() => null))?.siteUrl?.trim() ?? "";
  const fromRequest = await requestOrigin();

  if (trustRequestHost) {
    const origin = fromRequest || stored;
    if (!origin) throw new Error("recovery_origin_not_configured");
    return toRedirect(origin);
  }

  if (!stored) throw new Error("recovery_origin_not_configured");
  if (isLoopbackOrigin(stored)) {
    let sameOrigin = false;
    try {
      sameOrigin = Boolean(fromRequest) && new URL(fromRequest).origin === new URL(stored).origin;
    } catch {
      sameOrigin = false;
    }
    if (!sameOrigin) throw new Error("recovery_origin_not_configured");
  }
  return toRedirect(stored);
}
