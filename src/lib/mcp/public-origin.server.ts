import "server-only";

import { resolvePublicAppUrlFromEnv } from "@/lib/server/public-app-url";

function normalize(origin: string): string {
  return origin.replace(/\/+$/u, "");
}

/**
 * Öffentliche Adresse dieser Installation für OAuth-Metadaten. Bevorzugt die konfigurierte
 * App-URL; sonst der vom Reverse-Proxy weitergereichte Host.
 */
export function mcpPublicOrigin(request: Request): string {
  const fromEnv = resolvePublicAppUrlFromEnv();
  if (fromEnv) return normalize(fromEnv);
  const host = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ?? request.headers.get("host")?.trim();
  if (host) {
    const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ?? "https";
    return normalize(`${proto}://${host}`);
  }
  return normalize(new URL(request.url).origin);
}

export function mcpResourceUrl(origin: string): string {
  return `${origin}/api/mcp`;
}

export function mcpResourceMetadataUrl(origin: string): string {
  return `${origin}/.well-known/oauth-protected-resource/api/mcp`;
}
