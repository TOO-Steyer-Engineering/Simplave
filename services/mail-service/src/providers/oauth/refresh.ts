import type pg from "pg";

import { decryptMailSecret, encryptMailSecret } from "../../shared/crypto.js";
import { ProviderError, type ProviderKind } from "../provider.js";

/**
 * OAuth Access-Token erneuern (Microsoft Graph / Google).
 * Access-Tokens leben ~1h; ohne Refresh bricht der Hintergrund-Sync ab.
 */

export const OAUTH_REFRESH_SKEW_MS = 5 * 60 * 1000;

export type OAuthRefreshAccount = {
  id: string;
  provider: ProviderKind;
  oauth_token_encrypted: string | null;
  oauth_refresh_encrypted: string | null;
  oauth_expires_at: Date | string | null;
  oauth_client_id: string | null;
  oauth_client_secret_encrypted: string | null;
  oauth_tenant: string | null;
  oauth_scopes: unknown;
};

export type OAuthAppCredentials = {
  clientId: string;
  clientSecret: string;
  tenant?: string | null;
};

export type OAuthEnvCredentials = {
  microsoft?: OAuthAppCredentials | null;
  google?: OAuthAppCredentials | null;
};

type TokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
};

export function isOAuthAccessTokenExpired(
  expiresAt: Date | string | null | undefined,
  nowMs: number = Date.now(),
  skewMs: number = OAUTH_REFRESH_SKEW_MS,
): boolean {
  if (expiresAt == null) return true;
  const ms = typeof expiresAt === "string" ? Date.parse(expiresAt) : expiresAt.getTime();
  if (Number.isNaN(ms)) return true;
  return ms <= nowMs + skewMs;
}

export function oauthProviderFamily(
  provider: ProviderKind,
): "microsoft" | "google" | null {
  if (provider === "microsoft365_graph") return "microsoft";
  if (provider === "google_gmail") return "google";
  return null;
}

/** Graph/Gmail speichern Tokens auch wenn die Settings-UI auth_method auf ntlm setzt. */
export function accountNeedsOAuthRefresh(input: {
  authMethod: string;
  provider: ProviderKind;
}): boolean {
  return input.authMethod === "oauth" || oauthProviderFamily(input.provider) !== null;
}

export function scopesFromJson(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((s): s is string => typeof s === "string" && s.length > 0);
}

export function resolveOAuthAppCredentials(
  account: OAuthRefreshAccount,
  credentialsKey: string,
  env: OAuthEnvCredentials | null | undefined,
): OAuthAppCredentials | null {
  const family = oauthProviderFamily(account.provider);
  if (!family) return null;

  if (account.oauth_client_id && account.oauth_client_secret_encrypted) {
    try {
      return {
        clientId: account.oauth_client_id,
        clientSecret: decryptMailSecret(account.oauth_client_secret_encrypted, credentialsKey),
        tenant: account.oauth_tenant,
      };
    } catch {
      // Fallback auf ENV
    }
  }

  const fromEnv = family === "microsoft" ? env?.microsoft : env?.google;
  if (fromEnv?.clientId && fromEnv.clientSecret) {
    return {
      clientId: fromEnv.clientId,
      clientSecret: fromEnv.clientSecret,
      tenant: fromEnv.tenant ?? account.oauth_tenant,
    };
  }
  return null;
}

export function buildRefreshTokenUrl(
  family: "microsoft" | "google",
  tenant?: string | null,
): string {
  if (family === "microsoft") {
    const t = tenant?.trim() || "common";
    return `https://login.microsoftonline.com/${t}/oauth2/v2.0/token`;
  }
  return "https://oauth2.googleapis.com/token";
}

export async function requestOAuthRefresh(params: {
  family: "microsoft" | "google";
  refreshToken: string;
  clientId: string;
  clientSecret: string;
  tenant?: string | null;
  scopes?: string[];
  fetchImpl?: typeof fetch;
}): Promise<TokenResponse> {
  const fetchFn = params.fetchImpl ?? fetch;
  const form = new URLSearchParams({
    client_id: params.clientId,
    client_secret: params.clientSecret,
    refresh_token: params.refreshToken,
    grant_type: "refresh_token",
  });
  if (params.scopes && params.scopes.length > 0) {
    form.set("scope", params.scopes.join(" "));
  }

  const res = await fetchFn(buildRefreshTokenUrl(params.family, params.tenant), {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: form.toString(),
    signal: AbortSignal.timeout(20_000),
  });
  return (await res.json()) as TokenResponse;
}

/**
 * Stellt sicher, dass der Access-Token frisch ist; schreibt neue Tokens in die DB.
 * No-op fuer Non-OAuth-Provider oder wenn Token noch gueltig.
 */
export async function ensureFreshOAuthToken(
  client: pg.PoolClient,
  credentialsKey: string,
  account: OAuthRefreshAccount,
  env?: OAuthEnvCredentials | null,
  deps?: { fetchImpl?: typeof fetch; nowMs?: number },
): Promise<OAuthRefreshAccount> {
  const family = oauthProviderFamily(account.provider);
  if (!family) return account;
  if (!account.oauth_refresh_encrypted) {
    if (isOAuthAccessTokenExpired(account.oauth_expires_at, deps?.nowMs)) {
      throw new ProviderError(
        "OAuth refresh token missing and access token expired — reconnect the account",
        "auth_failed",
        false,
      );
    }
    return account;
  }
  if (!isOAuthAccessTokenExpired(account.oauth_expires_at, deps?.nowMs)) {
    return account;
  }

  const app = resolveOAuthAppCredentials(account, credentialsKey, env);
  if (!app) {
    throw new ProviderError(
      "OAuth client credentials missing for token refresh — reconfigure OAuth app or reconnect",
      "auth_failed",
      false,
    );
  }

  let refreshToken: string;
  try {
    refreshToken = decryptMailSecret(account.oauth_refresh_encrypted, credentialsKey);
  } catch {
    throw new ProviderError("OAuth refresh token decrypt failed", "auth_failed", false);
  }

  const tokens = await requestOAuthRefresh({
    family,
    refreshToken,
    clientId: app.clientId,
    clientSecret: app.clientSecret,
    tenant: app.tenant,
    scopes: scopesFromJson(account.oauth_scopes),
    fetchImpl: deps?.fetchImpl,
  });

  if (!tokens.access_token) {
    throw new ProviderError(
      `OAuth refresh failed: ${tokens.error_description ?? tokens.error ?? "unknown"}`,
      "auth_failed",
      false,
    );
  }

  const accessEnc = encryptMailSecret(tokens.access_token, credentialsKey);
  const refreshEnc = tokens.refresh_token
    ? encryptMailSecret(tokens.refresh_token, credentialsKey)
    : account.oauth_refresh_encrypted;
  const expiresAt = tokens.expires_in
    ? new Date((deps?.nowMs ?? Date.now()) + tokens.expires_in * 1000)
    : null;
  const scopes =
    typeof tokens.scope === "string" && tokens.scope.trim()
      ? tokens.scope.split(/\s+/).filter(Boolean)
      : scopesFromJson(account.oauth_scopes);

  await client.query(
    `UPDATE mail.email_accounts
        SET oauth_token_encrypted = $2,
            oauth_refresh_encrypted = $3,
            oauth_expires_at = $4,
            oauth_scopes = $5::jsonb,
            last_error = NULL,
            status = CASE WHEN status = 'error' THEN 'active' ELSE status END
      WHERE id = $1`,
    [account.id, accessEnc, refreshEnc, expiresAt?.toISOString() ?? null, JSON.stringify(scopes)],
  );

  return {
    ...account,
    oauth_token_encrypted: accessEnc,
    oauth_refresh_encrypted: refreshEnc,
    oauth_expires_at: expiresAt,
    oauth_scopes: scopes,
  };
}
