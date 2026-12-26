import { createHmac, randomBytes } from "node:crypto";

/**
 * Lightweight JWT helpers fuer den Self-Hosted Supabase-Stack.
 *
 * GoTrue und PostgREST koennen mit jedem HS256-Token operieren, der mit dem
 * gemeinsamen JWT-Secret signiert ist und mindestens einen "role"-Claim (anon,
 * authenticated, service_role) enthaelt. Das Secret wird einmal beim Stack-
 * Start generiert (32 Byte) und in der Runtime-Config persistiert. Die hier
 * erzeugten Tokens leben absichtlich sehr lange (10 Jahre), weil sie als
 * statische API-Keys gegenueber dem Supabase-Client verwendet werden.
 */

export type JwtRole = "anon" | "authenticated" | "service_role";

export type JwtPayload = {
  role: JwtRole;
  iss?: string;
  iat?: number;
  exp?: number;
  // Beliebige weitere Claims (z. B. sub fuer Benutzer-IDs).
  [key: string]: unknown;
};

const DEFAULT_ISSUER = "easyerp-self-hosted";
const DEFAULT_EXP_SECONDS = 60 * 60 * 24 * 365 * 10;

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf
    .toString("base64")
    .replace(/=+$/u, "")
    .replace(/\+/gu, "-")
    .replace(/\//gu, "_");
}

export function generateJwtSecret(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * Signiert ein HS256-JWT mit dem uebergebenen Secret. Das Secret darf als
 * base64url, base64 oder plain string vorliegen; HMAC wird stets auf den
 * raw UTF-8-Bytes ausgefuehrt, was der GoTrue/PostgREST-Konvention entspricht.
 */
export function signHs256Jwt(payload: JwtPayload, secret: string): string {
  const header = { alg: "HS256", typ: "JWT" } as const;
  const nowSec = Math.floor(Date.now() / 1000);
  const fullPayload: JwtPayload = {
    iss: DEFAULT_ISSUER,
    iat: nowSec,
    exp: nowSec + DEFAULT_EXP_SECONDS,
    ...payload,
  };

  const headerSegment = base64UrlEncode(JSON.stringify(header));
  const payloadSegment = base64UrlEncode(JSON.stringify(fullPayload));
  const signingInput = `${headerSegment}.${payloadSegment}`;

  const signature = base64UrlEncode(
    createHmac("sha256", secret).update(signingInput).digest(),
  );

  return `${signingInput}.${signature}`;
}

export function buildAnonAccessToken(secret: string): string {
  return signHs256Jwt({ role: "anon" }, secret);
}

export function buildServiceRoleAccessToken(secret: string): string {
  return signHs256Jwt({ role: "service_role" }, secret);
}

export function buildAuthenticatedAccessToken(
  secret: string,
  options: { sub: string; email?: string; aal?: "aal1" | "aal2" } = { sub: "" },
): string {
  return signHs256Jwt(
    {
      role: "authenticated",
      sub: options.sub,
      email: options.email,
      aal: options.aal ?? "aal1",
    },
    secret,
  );
}
