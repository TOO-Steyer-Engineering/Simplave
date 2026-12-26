import type pg from "pg";

import { encryptMailSecret } from "../../shared/crypto.js";

/**
 * OAuth-Code-Exchange fuer Microsoft 365 (Graph) und Google (Gmail).
 * Raw-Fetch gegen die Token-Endpunkte (dependency-light), danach
 * Userinfo (E-Mail-Adresse), Tokens verschluesselt in mail.email_accounts.
 * Der Client-Secret kommt ueber die interne Loopback-API vom Next.js-Backend
 * und verlaesst den Server nie Richtung Browser.
 */

export type OAuthExchangeInput = {
  provider: "microsoft" | "google";
  tenantId: string;
  code: string;
  codeVerifier: string;
  redirectUri: string;
  clientId: string;
  clientSecret: string;
  tenant?: string;
  createdByUserId?: string | null;
  /** Scopes aus dem Authorize-Request — fuer Refresh + Audit. */
  scopes?: string[];
};

/** Microsoft Graph Scopes inkl. Kalender (muss zur Authorize-URL passen). */
export const MICROSOFT_GRAPH_SCOPES = [
  "offline_access",
  "openid",
  "email",
  "profile",
  "https://graph.microsoft.com/User.Read",
  "https://graph.microsoft.com/Mail.ReadWrite",
  "https://graph.microsoft.com/Mail.Send",
  "https://graph.microsoft.com/Calendars.ReadWrite",
  "https://graph.microsoft.com/Calendars.Read.Shared",
  "https://graph.microsoft.com/Group.Read.All",
];

export const GOOGLE_GMAIL_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/gmail.modify",
];

/** OAuth-Accounts (Graph/Gmail) nutzen Polling, nicht IMAP/EWS-Push. */
export const OAUTH_ACCOUNT_SYNC_MODE = "polling" as const;

type TokenResponse = {
  access_token?: string;
  refresh_token?: string;
  id_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
};

type GraphMeResponse = {
  mail?: string | null;
  userPrincipalName?: string | null;
  error?: { code?: string; message?: string };
};

/** JWT-Payload ohne Signaturpruefung (nur nach erfolgreichem Token-Exchange von MS/Google). */
export function decodeJwtPayload(jwt: string): Record<string, unknown> | null {
  const parts = jwt.split(".");
  if (parts.length < 2) return null;
  try {
    const json = Buffer.from(parts[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    const parsed = JSON.parse(json) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function emailFromIdToken(idToken: string | undefined): string | null {
  if (!idToken) return null;
  const payload = decodeJwtPayload(idToken);
  if (!payload) return null;
  for (const key of ["email", "preferred_username", "upn", "unique_name"] as const) {
    const value = payload[key];
    if (typeof value === "string" && value.includes("@")) return value.trim();
  }
  return null;
}

export function emailFromGraphMe(data: GraphMeResponse): string | null {
  const mail = typeof data.mail === "string" ? data.mail.trim() : "";
  if (mail.includes("@")) return mail;
  const upn = typeof data.userPrincipalName === "string" ? data.userPrincipalName.trim() : "";
  if (upn.includes("@")) return upn;
  return null;
}

async function requestTokens(input: OAuthExchangeInput): Promise<TokenResponse> {
  const tokenUrl =
    input.provider === "microsoft"
      ? `https://login.microsoftonline.com/${input.tenant || "common"}/oauth2/v2.0/token`
      : "https://oauth2.googleapis.com/token";

  const form = new URLSearchParams({
    client_id: input.clientId,
    client_secret: input.clientSecret,
    code: input.code,
    code_verifier: input.codeVerifier,
    redirect_uri: input.redirectUri,
    grant_type: "authorization_code",
  });

  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: form.toString(),
    signal: AbortSignal.timeout(20_000),
  });
  return (await res.json()) as TokenResponse;
}

async function fetchMicrosoftEmail(accessToken: string): Promise<{
  email: string | null;
  status: number;
  graphCode?: string;
}> {
  try {
    const res = await fetch("https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName", {
      headers: { authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(15_000),
    });
    const data = (await res.json()) as GraphMeResponse;
    return {
      email: emailFromGraphMe(data),
      status: res.status,
      graphCode: data.error?.code,
    };
  } catch {
    return { email: null, status: 0 };
  }
}

async function fetchGoogleEmail(accessToken: string): Promise<string | null> {
  try {
    const res = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(15_000),
    });
    const data = (await res.json()) as { email?: string };
    return data.email ?? null;
  } catch {
    return null;
  }
}

export async function exchangeOAuthCode(
  client: pg.PoolClient,
  credentialsKey: string,
  input: OAuthExchangeInput,
): Promise<{ ok: true; accountId: string; email: string } | { ok: false; error: string }> {
  const tokens = await requestTokens(input);
  if (!tokens.access_token) {
    return { ok: false, error: tokens.error_description ?? tokens.error ?? "token_exchange_failed" };
  }

  let email: string | null = null;
  if (input.provider === "microsoft") {
    const graph = await fetchMicrosoftEmail(tokens.access_token);
    email = graph.email ?? emailFromIdToken(tokens.id_token);
    if (!email) {
      // Haeufigste Ursache: Azure-App ohne User.Read (delegated) / ohne Admin-Consent.
      if (graph.status === 401 || graph.status === 403 || graph.graphCode === "Authorization_RequestDenied") {
        return { ok: false, error: "userinfo_failed" };
      }
      return { ok: false, error: "userinfo_failed" };
    }
  } else {
    email = (await fetchGoogleEmail(tokens.access_token)) ?? emailFromIdToken(tokens.id_token);
    if (!email) {
      return { ok: false, error: "userinfo_failed" };
    }
  }

  const providerType = input.provider === "microsoft" ? "microsoft365_graph" : "google_gmail";
  const accessEnc = encryptMailSecret(tokens.access_token, credentialsKey);
  const refreshEnc = tokens.refresh_token ? encryptMailSecret(tokens.refresh_token, credentialsKey) : null;
  const clientSecretEnc = encryptMailSecret(input.clientSecret, credentialsKey);
  const expiresAt = tokens.expires_in
    ? new Date(Date.now() + tokens.expires_in * 1000).toISOString()
    : null;
  const scopes =
    input.scopes && input.scopes.length > 0
      ? input.scopes
      : input.provider === "microsoft"
        ? MICROSOFT_GRAPH_SCOPES
        : GOOGLE_GMAIL_SCOPES;
  const calendarSyncEnabled = input.provider === "microsoft";
  const oauthTenant = input.provider === "microsoft" ? input.tenant || "common" : null;

  const { rows } = await client.query<{ id: string }>(
    `INSERT INTO mail.email_accounts (
       tenant_id, kind, provider, display_name, email_address, auth_method,
       oauth_token_encrypted, oauth_refresh_encrypted, oauth_expires_at,
       oauth_client_id, oauth_client_secret_encrypted, oauth_tenant, oauth_scopes,
       sync_enabled, sync_mode, calendar_sync_enabled, status, created_by
     ) VALUES ($1, 'personal', $2, $3, $4, 'oauth', $5, $6, $7, $8, $9, $10, $11::jsonb,
               true, '${OAUTH_ACCOUNT_SYNC_MODE}', $12, 'active', $13)
     ON CONFLICT (tenant_id, provider, lower(email_address))
     DO UPDATE SET oauth_token_encrypted = EXCLUDED.oauth_token_encrypted,
                   oauth_refresh_encrypted = COALESCE(EXCLUDED.oauth_refresh_encrypted, mail.email_accounts.oauth_refresh_encrypted),
                   oauth_expires_at = EXCLUDED.oauth_expires_at,
                   oauth_client_id = EXCLUDED.oauth_client_id,
                   oauth_client_secret_encrypted = EXCLUDED.oauth_client_secret_encrypted,
                   oauth_tenant = EXCLUDED.oauth_tenant,
                   oauth_scopes = EXCLUDED.oauth_scopes,
                   calendar_sync_enabled = EXCLUDED.calendar_sync_enabled,
                   status = 'active', last_error = NULL
     RETURNING id`,
    [
      input.tenantId,
      providerType,
      email,
      email,
      accessEnc,
      refreshEnc,
      expiresAt,
      input.clientId,
      clientSecretEnc,
      oauthTenant,
      JSON.stringify(scopes),
      calendarSyncEnabled,
      input.createdByUserId ?? null,
    ],
  );
  const accountId = rows[0].id;

  if (input.createdByUserId) {
    await client.query(
      `UPDATE mail.email_accounts SET created_by = $2
        WHERE id = $1 AND created_by IS NULL`,
      [accountId, input.createdByUserId],
    );
    await client.query(
      `INSERT INTO mail.email_account_members (tenant_id, account_id, user_id, role)
       SELECT tenant_id, id, created_by, 'owner'
         FROM mail.email_accounts
        WHERE id = $1 AND created_by IS NOT NULL
       ON CONFLICT (account_id, user_id) DO UPDATE SET role = 'owner'`,
      [accountId],
    );
  }

  // Erst-Sync anstossen (Mail + ggf. Kalender via schedule_due_syncs / account.sync_full)
  await client.query(
    `INSERT INTO mail.jobs (tenant_id, account_id, job_type, priority)
     VALUES ($1, $2, 'account.sync_full', 5)`,
    [input.tenantId, accountId],
  );
  if (calendarSyncEnabled) {
    await client.query(
      `INSERT INTO mail.jobs (tenant_id, account_id, job_type, priority)
       VALUES ($1, $2, 'calendar.sync', 4)`,
      [input.tenantId, accountId],
    );
  }
  if (input.provider === "microsoft") {
    await client.query(
      `INSERT INTO mail.jobs (tenant_id, account_id, job_type, priority)
       VALUES ($1, $2, 'graph.subscription_renew', 4)`,
      [input.tenantId, accountId],
    );
  }

  return { ok: true, accountId, email };
}
