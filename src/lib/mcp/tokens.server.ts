import "server-only";

import { createHash, randomBytes } from "node:crypto";

/** Lebensdauer der Token: Access kurz, Refresh lang (gleitend bei jeder Erneuerung). */
export const MCP_ACCESS_TOKEN_SECONDS = 60 * 60;
export const MCP_REFRESH_TOKEN_SECONDS = 60 * 60 * 24 * 30;
export const MCP_CODE_SECONDS = 5 * 60;

export function newOpaqueToken(prefix: string): string {
  return `${prefix}_${randomBytes(32).toString("base64url")}`;
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

/** PKCE S256: base64url(sha256(verifier)) muss der Challenge entsprechen. */
export function pkceS256(verifier: string): string {
  return createHash("sha256").update(verifier, "ascii").digest("base64url");
}

export function secondsFromNow(seconds: number): string {
  return new Date(Date.now() + seconds * 1000).toISOString();
}
