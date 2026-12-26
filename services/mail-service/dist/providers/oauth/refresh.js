import { decryptMailSecret, encryptMailSecret } from "../../shared/crypto.js";
import { ProviderError } from "../provider.js";
/**
 * OAuth Access-Token erneuern (Microsoft Graph / Google).
 * Access-Tokens leben ~1h; ohne Refresh bricht der Hintergrund-Sync ab.
 */
export const OAUTH_REFRESH_SKEW_MS = 5 * 60 * 1000;
export function isOAuthAccessTokenExpired(expiresAt, nowMs = Date.now(), skewMs = OAUTH_REFRESH_SKEW_MS) {
    if (expiresAt == null)
        return true;
    const ms = typeof expiresAt === "string" ? Date.parse(expiresAt) : expiresAt.getTime();
    if (Number.isNaN(ms))
        return true;
    return ms <= nowMs + skewMs;
}
export function oauthProviderFamily(provider) {
    if (provider === "microsoft365_graph")
        return "microsoft";
    if (provider === "google_gmail")
        return "google";
    return null;
}
export function scopesFromJson(raw) {
    if (!Array.isArray(raw))
        return [];
    return raw.filter((s) => typeof s === "string" && s.length > 0);
}
export function resolveOAuthAppCredentials(account, credentialsKey, env) {
    const family = oauthProviderFamily(account.provider);
    if (!family)
        return null;
    if (account.oauth_client_id && account.oauth_client_secret_encrypted) {
        try {
            return {
                clientId: account.oauth_client_id,
                clientSecret: decryptMailSecret(account.oauth_client_secret_encrypted, credentialsKey),
                tenant: account.oauth_tenant,
            };
        }
        catch {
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
export function buildRefreshTokenUrl(family, tenant) {
    if (family === "microsoft") {
        const t = tenant?.trim() || "common";
        return `https://login.microsoftonline.com/${t}/oauth2/v2.0/token`;
    }
    return "https://oauth2.googleapis.com/token";
}
export async function requestOAuthRefresh(params) {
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
    return (await res.json());
}
/**
 * Stellt sicher, dass der Access-Token frisch ist; schreibt neue Tokens in die DB.
 * No-op fuer Non-OAuth-Provider oder wenn Token noch gueltig.
 */
export async function ensureFreshOAuthToken(client, credentialsKey, account, env, deps) {
    const family = oauthProviderFamily(account.provider);
    if (!family)
        return account;
    if (!account.oauth_refresh_encrypted) {
        if (isOAuthAccessTokenExpired(account.oauth_expires_at, deps?.nowMs)) {
            throw new ProviderError("OAuth refresh token missing and access token expired — reconnect the account", "auth_failed", false);
        }
        return account;
    }
    if (!isOAuthAccessTokenExpired(account.oauth_expires_at, deps?.nowMs)) {
        return account;
    }
    const app = resolveOAuthAppCredentials(account, credentialsKey, env);
    if (!app) {
        throw new ProviderError("OAuth client credentials missing for token refresh — reconfigure OAuth app or reconnect", "auth_failed", false);
    }
    let refreshToken;
    try {
        refreshToken = decryptMailSecret(account.oauth_refresh_encrypted, credentialsKey);
    }
    catch {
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
        throw new ProviderError(`OAuth refresh failed: ${tokens.error_description ?? tokens.error ?? "unknown"}`, "auth_failed", false);
    }
    const accessEnc = encryptMailSecret(tokens.access_token, credentialsKey);
    const refreshEnc = tokens.refresh_token
        ? encryptMailSecret(tokens.refresh_token, credentialsKey)
        : account.oauth_refresh_encrypted;
    const expiresAt = tokens.expires_in
        ? new Date((deps?.nowMs ?? Date.now()) + tokens.expires_in * 1000)
        : null;
    const scopes = typeof tokens.scope === "string" && tokens.scope.trim()
        ? tokens.scope.split(/\s+/).filter(Boolean)
        : scopesFromJson(account.oauth_scopes);
    await client.query(`UPDATE mail.email_accounts
        SET oauth_token_encrypted = $2,
            oauth_refresh_encrypted = $3,
            oauth_expires_at = $4,
            oauth_scopes = $5::jsonb,
            last_error = NULL,
            status = CASE WHEN status = 'error' THEN 'active' ELSE status END
      WHERE id = $1`, [account.id, accessEnc, refreshEnc, expiresAt?.toISOString() ?? null, JSON.stringify(scopes)]);
    return {
        ...account,
        oauth_token_encrypted: accessEnc,
        oauth_refresh_encrypted: refreshEnc,
        oauth_expires_at: expiresAt,
        oauth_scopes: scopes,
    };
}
//# sourceMappingURL=refresh.js.map