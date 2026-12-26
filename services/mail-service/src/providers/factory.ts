import type pg from "pg";

import { decryptMailSecret } from "../shared/crypto.js";
import type { MailServiceConfig } from "../config.js";
import { EwsProvider } from "./ews/ews-provider.js";
import { GraphProvider } from "./graph/graph-provider.js";
import { ImapSmtpProvider } from "./imap-smtp/imap-smtp-provider.js";
import {
  accountNeedsOAuthRefresh,
  ensureFreshOAuthToken,
  type OAuthEnvCredentials,
  type OAuthRefreshAccount,
} from "./oauth/refresh.js";
import { ProviderError, type AccountConfig, type MailProvider, type ProviderKind } from "./provider.js";

/**
 * Laedt einen Account (tenant-scoped Client!) und instanziiert den Provider.
 * credentials_encrypted enthaelt verschluesseltes JSON {username, password}.
 * OAuth: Access-Token wird bei Bedarf via refresh_token erneuert.
 */

export type AccountRow = {
  id: string;
  tenant_id: string;
  provider: ProviderKind;
  email_address: string;
  target_mailbox_address: string | null;
  ews_url: string | null;
  imap_host: string | null;
  imap_port: number | null;
  imap_tls: boolean;
  smtp_host: string | null;
  smtp_port: number | null;
  smtp_tls: boolean;
  allow_self_signed: boolean;
  auth_method: "basic" | "ntlm" | "oauth";
  credentials_encrypted: string | null;
  oauth_token_encrypted: string | null;
  oauth_refresh_encrypted: string | null;
  oauth_expires_at: Date | string | null;
  oauth_client_id: string | null;
  oauth_client_secret_encrypted: string | null;
  oauth_tenant: string | null;
  oauth_scopes: unknown;
};

export async function loadAccountRow(client: pg.PoolClient, accountId: string): Promise<AccountRow> {
  const { rows } = await client.query<AccountRow>(
    `SELECT id, tenant_id, provider, email_address, target_mailbox_address,
            ews_url, imap_host, imap_port, imap_tls, smtp_host, smtp_port, smtp_tls,
            allow_self_signed, auth_method, credentials_encrypted, oauth_token_encrypted,
            oauth_refresh_encrypted, oauth_expires_at,
            oauth_client_id, oauth_client_secret_encrypted, oauth_tenant, oauth_scopes
       FROM mail.email_accounts
      WHERE id = $1`,
    [accountId],
  );
  if (rows.length === 0) {
    throw new ProviderError(`Account ${accountId} not found`, "not_found", false);
  }
  return rows[0];
}

export function toAccountConfig(row: AccountRow, credentialsKey: string): AccountConfig {
  let username: string | null = null;
  let password: string | null = null;
  let oauthAccessToken: string | null = null;

  if (row.credentials_encrypted) {
    const decrypted = decryptMailSecret(row.credentials_encrypted, credentialsKey);
    const parsed = JSON.parse(decrypted) as { username?: string; password?: string };
    username = parsed.username ?? null;
    password = parsed.password ?? null;
  }
  if (row.oauth_token_encrypted) {
    oauthAccessToken = decryptMailSecret(row.oauth_token_encrypted, credentialsKey);
  }

  return {
    id: row.id,
    tenantId: row.tenant_id,
    provider: row.provider,
    emailAddress: row.email_address,
    targetMailboxAddress: row.target_mailbox_address,
    ewsUrl: row.ews_url,
    imapHost: row.imap_host,
    imapPort: row.imap_port,
    imapTls: row.imap_tls,
    smtpHost: row.smtp_host,
    smtpPort: row.smtp_port,
    smtpTls: row.smtp_tls,
    allowSelfSigned: row.allow_self_signed,
    authMethod: row.auth_method,
    username,
    password,
    oauthAccessToken,
  };
}

function oauthEnvFromConfig(config: MailServiceConfig): OAuthEnvCredentials {
  return {
    microsoft: config.microsoftOAuth,
    google: config.googleOAuth,
  };
}

/** Laedt Account, erneuert OAuth-Token bei Bedarf, baut Provider. */
export async function createProviderForAccount(
  client: pg.PoolClient,
  config: MailServiceConfig,
  accountId: string,
): Promise<MailProvider> {
  let row = await loadAccountRow(client, accountId);
  if (accountNeedsOAuthRefresh({ authMethod: row.auth_method, provider: row.provider })) {
    const refreshed = await ensureFreshOAuthToken(
      client,
      config.credentialsKey,
      row as OAuthRefreshAccount,
      oauthEnvFromConfig(config),
    );
    row = { ...row, ...refreshed };
  }
  return createProvider(toAccountConfig(row, config.credentialsKey));
}

export function createProvider(config: AccountConfig): MailProvider {
  switch (config.provider) {
    case "ews":
      return new EwsProvider(config);
    case "imap_smtp":
      return new ImapSmtpProvider(config);
    case "microsoft365_graph":
      return new GraphProvider(config);
    case "google_gmail":
      // Gmail folgt analog; OAuth-Exchange speichert bereits google_gmail-Accounts.
      throw new ProviderError(
        `Provider ${config.provider} not implemented yet`,
        "invalid_config",
        false,
      );
    default:
      throw new ProviderError(`Unknown provider ${config.provider}`, "invalid_config", false);
  }
}
