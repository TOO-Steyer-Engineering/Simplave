import type { NextRequest } from "next/server";

import { resolveMailOAuthOrigin } from "@/lib/mail/oauth-public-origin";
import type { MailOAuthProvider } from "@/lib/mail/oauth";

function normalizeOrigin(origin: string): string {
  return origin
    .replace(/\/+$/u, "")
    .replace(/^(https?:\/\/)0\.0\.0\.0(?=[:/]|$)/u, "$1localhost");
}

/** Öffentliche App-URL ohne Request — für Signatur- und Dokument-Render. */
export function resolvePublicAppUrlFromEnv(): string {
  const fromEnv = (
    process.env.EASYERP_PUBLIC_APP_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.EASYERP_APP_URL ??
    ""
  ).trim();
  return fromEnv ? normalizeOrigin(fromEnv) : "";
}

/**
 * Öffentliche App-Basis-URL für OAuth-Redirects.
 * Bevorzugt den vom Browser sichtbaren Host (z. B. easyerp.localhost:18035 im Dev-Sim),
 * nicht die interne Container-URL (127.0.0.1:3500).
 */
export function resolvePublicOriginFromRequest(request: NextRequest): string {
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost ?? request.headers.get("host")?.split(",")[0]?.trim();
  if (host) {
    const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ?? "http";
    return normalizeOrigin(`${proto}://${host}`);
  }

  const fromEnv = resolvePublicAppUrlFromEnv();
  if (fromEnv) return fromEnv;

  return normalizeOrigin(request.nextUrl.origin);
}

/** Erlaubte interne Ziele nach Login/OAuth (Pfad + Query). */
export function sanitizeAppReturnPath(path: string | undefined | null): string | null {
  const raw = String(path ?? "").trim();
  if (!raw.startsWith("/") || raw.startsWith("//")) return null;
  try {
    const url = new URL(raw, "http://local");
    if (
      url.pathname !== "/onboarding" &&
      url.pathname !== "/today" &&
      !url.pathname.startsWith("/today/") &&
      url.pathname !== "/heute" &&
      !url.pathname.startsWith("/heute/") &&
      !url.pathname.startsWith("/dashboard") &&
      !url.pathname.startsWith("/settings")
    ) {
      return null;
    }
    return `${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}

/** OAuth-Origin: Microsoft verlangt http://localhost statt *.localhost in Dev. */
export function resolveMailOAuthOriginFromRequest(
  request: NextRequest,
  provider: MailOAuthProvider,
): string {
  return resolveMailOAuthOrigin(resolvePublicOriginFromRequest(request), provider);
}

/** Browser-Origin aus OAuth-Start (z. B. easyerp.localhost) fuer die finale Rueckleitung. */
export function sanitizePublicOrigin(origin: string | undefined | null): string | null {
  const raw = String(origin ?? "").trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.endsWith(".localhost") ||
      host.endsWith(".local")
    ) {
      return normalizeOrigin(url.origin);
    }
    return null;
  } catch {
    return null;
  }
}
