/**
 * Simplave ist der OIDC-Anbieter nur für Designbook (Penpot).
 * Die Dateiablage hat ein eigenes Discovery-Dokument und bleibt unberührt.
 *
 * Das Verfahren steht fest auf RS256. Der Token-Kopf wird beim Prüfen nicht
 * gelesen, damit niemand über `alg` das Verfahren wählt.
 */
import { createHash, createPrivateKey, createPublicKey, randomBytes, sign, timingSafeEqual, verify } from "node:crypto";
import { readFileSync } from "node:fs";

import { publicJwkFromPem } from "@/lib/files/signing-key";

export const DESIGNBOOK_OIDC_CLIENT_ID = "easyerp";
export const DESIGNBOOK_ACCESS_TTL_SECONDS = 300;
const CODE_TTL_MS = 120_000;
const STATE_MAX_LENGTH = 8192;

export type DesignbookIdentity = {
  sub: string;
  email: string;
  name: string;
};

export type DesignbookOidcConfig = {
  clientId: string;
  clientSecret: string;
  privateKeyPem: string;
  kid: string;
  issuer: string;
  redirectUri: string;
  appOrigin: string;
};

type CodeRecord = DesignbookIdentity & {
  redirectUri: string;
  expiresAt: number;
};

type CodeStore = Map<string, CodeRecord>;

const globalStore = globalThis as typeof globalThis & { __designbookOidcCodes?: CodeStore };

function codeStore(): CodeStore {
  if (!globalStore.__designbookOidcCodes) globalStore.__designbookOidcCodes = new Map();
  return globalStore.__designbookOidcCodes;
}

function b64url(value: Buffer | string): string {
  return Buffer.from(value).toString("base64url");
}

function secretsMatch(left: string, right: string): boolean {
  const a = createHash("sha256").update(left).digest();
  const b = createHash("sha256").update(right).digest();
  return timingSafeEqual(a, b);
}

function appOriginFromDesignbook(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.startsWith("designbook.")) return null;
    return `${url.protocol}//${url.hostname.slice("designbook.".length)}`;
  } catch {
    return null;
  }
}

export function loadDesignbookOidcConfig(
  env: NodeJS.ProcessEnv = process.env,
  readText: (path: string) => string = (path) => readFileSync(path, "utf8"),
): DesignbookOidcConfig | null {
  const clientId = env.DESIGNBOOK_OIDC_CLIENT_ID?.trim();
  const clientSecret = env.DESIGNBOOK_OIDC_CLIENT_SECRET?.trim();
  const kid = env.DESIGNBOOK_OIDC_KEY_ID?.trim();
  const designbook = env.DESIGNBOOK_PUBLIC_URL?.trim();
  if (!clientId || !clientSecret || !kid || !designbook) return null;

  let privateKeyPem = env.DESIGNBOOK_OIDC_PRIVATE_KEY_PEM?.trim() ?? "";
  if (!privateKeyPem.includes("PRIVATE KEY")) {
    const keyPath = env.DESIGNBOOK_OIDC_KEY_PATH?.trim();
    if (!keyPath) return null;
    try {
      privateKeyPem = readText(keyPath);
    } catch {
      return null;
    }
  }
  if (!privateKeyPem.includes("PRIVATE KEY")) return null;

  let designbookOrigin: string;
  try {
    const url = new URL(designbook);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    designbookOrigin = url.origin;
  } catch {
    return null;
  }

  const configuredOrigin = (
    env.EASYERP_PUBLIC_APP_URL ??
    env.NEXT_PUBLIC_APP_URL ??
    env.NEXT_PUBLIC_SITE_URL ??
    env.EASYERP_APP_URL ??
    ""
  )
    .trim()
    .replace(/\/+$/u, "");
  const appOrigin = configuredOrigin || appOriginFromDesignbook(designbookOrigin);
  if (!appOrigin) return null;

  const issuer = `${appOrigin}/api/designbook/oidc`;
  return {
    clientId,
    clientSecret,
    privateKeyPem,
    kid,
    issuer,
    redirectUri: `${designbookOrigin}/api/auth/oidc/callback`,
    appOrigin,
  };
}

function issueJwt(
  config: DesignbookOidcConfig,
  identity: DesignbookIdentity,
  nowSeconds: number,
): string {
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT", kid: config.kid }));
  const payload = b64url(
    JSON.stringify({
      iss: config.issuer,
      sub: identity.sub,
      aud: config.clientId,
      email: identity.email,
      name: identity.name,
      email_verified: true,
      iat: nowSeconds,
      exp: nowSeconds + DESIGNBOOK_ACCESS_TTL_SECONDS,
    }),
  );
  const signingInput = `${header}.${payload}`;
  const signature = sign("sha256", Buffer.from(signingInput), createPrivateKey(config.privateKeyPem));
  return `${signingInput}.${b64url(signature)}`;
}

export function designbookPublicJwk(config: DesignbookOidcConfig): Record<string, unknown> {
  const publicPem = createPublicKey(config.privateKeyPem).export({ type: "spki", format: "pem" });
  if (typeof publicPem !== "string") throw new Error("Designbook-Schlüssel liefert kein PEM");
  return publicJwkFromPem(publicPem, config.kid);
}

export function readDesignbookAccessToken(
  token: string,
  config: DesignbookOidcConfig,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): DesignbookIdentity | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  let publicPem: string;
  try {
    const exported = createPublicKey(config.privateKeyPem).export({ type: "spki", format: "pem" });
    if (typeof exported !== "string") return null;
    publicPem = exported;
  } catch {
    return null;
  }
  let signatureOk = false;
  try {
    signatureOk = verify(
      "sha256",
      Buffer.from(`${header}.${payload}`),
      createPublicKey(publicPem),
      Buffer.from(signature, "base64url"),
    );
  } catch {
    return null;
  }
  if (!signatureOk) return null;

  let claims: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof parsed !== "object" || parsed === null) return null;
    claims = parsed as Record<string, unknown>;
  } catch {
    return null;
  }
  if (claims.iss !== config.issuer) return null;
  if (claims.aud !== config.clientId) return null;
  if (typeof claims.exp !== "number" || claims.exp <= nowSeconds) return null;
  if (typeof claims.sub !== "string" || typeof claims.email !== "string" || typeof claims.name !== "string") {
    return null;
  }
  if (claims.email_verified !== true) return null;
  return { sub: claims.sub, email: claims.email, name: claims.name };
}

export type AuthorizeInput = {
  clientId: string | null;
  redirectUri: string | null;
  responseType: string | null;
  state: string | null;
};

export function beginDesignbookAuthorization(
  input: AuthorizeInput,
  identity: DesignbookIdentity,
  config: DesignbookOidcConfig,
  nowMs: number = Date.now(),
): { ok: true; location: string } | { ok: false; status: number; error: string } {
  if (input.clientId !== config.clientId) return { ok: false, status: 400, error: "invalid_client" };
  if (input.redirectUri !== config.redirectUri) return { ok: false, status: 400, error: "invalid_redirect_uri" };
  if (input.responseType !== "code") return { ok: false, status: 400, error: "unsupported_response_type" };
  if (input.state != null && (input.state.length === 0 || input.state.length > STATE_MAX_LENGTH || /[\r\n]/.test(input.state))) {
    return { ok: false, status: 400, error: "invalid_state" };
  }
  if (!identity.sub || !identity.email.includes("@") || !identity.name.trim()) {
    return { ok: false, status: 400, error: "invalid_identity" };
  }

  const code = randomBytes(32).toString("base64url");
  codeStore().set(code, {
    sub: identity.sub,
    email: identity.email,
    name: identity.name.trim().slice(0, 200),
    redirectUri: config.redirectUri,
    expiresAt: nowMs + CODE_TTL_MS,
  });

  const location = new URL(config.redirectUri);
  location.searchParams.set("code", code);
  if (input.state) location.searchParams.set("state", input.state);
  return { ok: true, location: location.toString() };
}

export type TokenForm = {
  grantType: string | null;
  code: string | null;
  redirectUri: string | null;
  clientId: string | null;
  clientSecret: string | null;
};

export function exchangeDesignbookCode(
  form: TokenForm,
  config: DesignbookOidcConfig,
  nowMs: number = Date.now(),
):
  | { ok: true; body: { access_token: string; id_token: string; token_type: "Bearer"; expires_in: number } }
  | { ok: false; status: number; error: string } {
  if (!form.clientId || !form.clientSecret || !secretsMatch(form.clientId, config.clientId) || !secretsMatch(form.clientSecret, config.clientSecret)) {
    return { ok: false, status: 401, error: "invalid_client" };
  }
  if (form.grantType !== "authorization_code" || !form.code) {
    return { ok: false, status: 400, error: "invalid_grant" };
  }
  const record = codeStore().get(form.code);
  codeStore().delete(form.code);
  if (!record || record.expiresAt <= nowMs || form.redirectUri !== record.redirectUri) {
    return { ok: false, status: 400, error: "invalid_grant" };
  }
  const nowSeconds = Math.floor(nowMs / 1000);
  const identity = { sub: record.sub, email: record.email, name: record.name };
  const access = issueJwt(config, identity, nowSeconds);
  return {
    ok: true,
    body: {
      access_token: access,
      id_token: issueJwt(config, identity, nowSeconds),
      token_type: "Bearer",
      expires_in: DESIGNBOOK_ACCESS_TTL_SECONDS,
    },
  };
}
