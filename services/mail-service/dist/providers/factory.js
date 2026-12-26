import { decryptMailSecret } from "../shared/crypto.js";
import { EwsProvider } from "./ews/ews-provider.js";
import { GraphProvider } from "./graph/graph-provider.js";
import { ImapSmtpProvider } from "./imap-smtp/imap-smtp-provider.js";
import { ensureFreshOAuthToken, } from "./oauth/refresh.js";
import { ProviderError } from "./provider.js";
export async function loadAccountRow(client, accountId) {
    const { rows } = await client.query(`SELECT id, tenant_id, provider, email_address, target_mailbox_address,
            ews_url, imap_host, imap_port, imap_tls, smtp_host, smtp_port, smtp_tls,
            allow_self_signed, auth_method, credentials_encrypted, oauth_token_encrypted,
            oauth_refresh_encrypted, oauth_expires_at,
            oauth_client_id, oauth_client_secret_encrypted, oauth_tenant, oauth_scopes
       FROM mail.email_accounts
      WHERE id = $1`, [accountId]);
    if (rows.length === 0) {
        throw new ProviderError(`Account ${accountId} not found`, "not_found", false);
    }
    return rows[0];
}
export function toAccountConfig(row, credentialsKey) {
    let username = null;
    let password = null;
    let oauthAccessToken = null;
    if (row.credentials_encrypted) {
        const decrypted = decryptMailSecret(row.credentials_encrypted, credentialsKey);
        const parsed = JSON.parse(decrypted);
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
function oauthEnvFromConfig(config) {
    return {
        microsoft: config.microsoftOAuth,
        google: config.googleOAuth,
    };
}
/** Laedt Account, erneuert OAuth-Token bei Bedarf, baut Provider. */
export async function createProviderForAccount(client, config, accountId) {
    let row = await loadAccountRow(client, accountId);
    if (row.auth_method === "oauth") {
        const refreshed = await ensureFreshOAuthToken(client, config.credentialsKey, row, oauthEnvFromConfig(config));
        row = { ...row, ...refreshed };
    }
    return createProvider(toAccountConfig(row, config.credentialsKey));
}
export function createProvider(config) {
    switch (config.provider) {
        case "ews":
            return new EwsProvider(config);
        case "imap_smtp":
            return new ImapSmtpProvider(config);
        case "microsoft365_graph":
            return new GraphProvider(config);
        case "google_gmail":
            // Gmail folgt analog; OAuth-Exchange speichert bereits google_gmail-Accounts.
            throw new ProviderError(`Provider ${config.provider} not implemented yet`, "invalid_config", false);
        default:
            throw new ProviderError(`Unknown provider ${config.provider}`, "invalid_config", false);
    }
}
//# sourceMappingURL=factory.js.map