import { randomBytes } from "node:crypto";
import { encryptMailSecret, decryptMailSecret } from "../../shared/crypto.js";
import { enqueueJob } from "../../queue/queue.js";
import { resolveGraphMailboxRoot } from "./graph-mapping.js";
import { ensureFreshOAuthToken, oauthProviderFamily, } from "../oauth/refresh.js";
const GRAPH_BASE = "https://graph.microsoft.com/v1.0";
const SUBSCRIPTION_LIFETIME_MS = 4000 * 60 * 1000;
const RENEW_LEAD_MS = 6 * 60 * 60 * 1000;
/** Public webhook URL registered with Microsoft Graph subscriptions. */
export function resolveMailGraphNotificationUrl() {
    const base = (process.env.EASYERP_PUBLIC_APP_URL ??
        process.env.NEXT_PUBLIC_APP_URL ??
        process.env.NEXT_PUBLIC_SITE_URL ??
        process.env.EASYERP_APP_URL ??
        "")
        .trim()
        .replace(/\/+$/u, "");
    if (!base) {
        throw new Error("EASYERP_PUBLIC_APP_URL is required for Graph subscriptions");
    }
    return `${base}/api/mail/graph/notifications`;
}
export function graphSubscriptionExpirationIso(now = new Date()) {
    return new Date(now.getTime() + SUBSCRIPTION_LIFETIME_MS).toISOString();
}
export function graphSubscriptionRenewRunAt(expiresAt) {
    return new Date(expiresAt.getTime() - RENEW_LEAD_MS);
}
export function generateGraphClientState() {
    return randomBytes(32).toString("hex");
}
export function graphSubscriptionIdsForRenew(account) {
    if (!account.graph_client_state_encrypted) {
        return { existingMailId: null, existingCalendarId: null };
    }
    return {
        existingMailId: account.graph_subscription_mail_id,
        existingCalendarId: account.graph_subscription_calendar_id,
    };
}
export function buildGraphSubscriptionBodies(params) {
    const shared = {
        changeType: "created,updated,deleted",
        notificationUrl: params.notificationUrl,
        expirationDateTime: params.expirationDateTime,
        clientState: params.clientState,
    };
    return {
        mail: {
            ...shared,
            resource: `${params.mailboxRoot}/mailFolders/inbox/messages`,
        },
        calendar: {
            ...shared,
            resource: `${params.mailboxRoot}/events`,
        },
    };
}
async function upsertGraphSubscription(fetchImpl, accessToken, existingId, body) {
    if (existingId) {
        const patchRes = await fetchImpl(`${GRAPH_BASE}/subscriptions/${existingId}`, {
            method: "PATCH",
            headers: {
                authorization: `Bearer ${accessToken}`,
                "content-type": "application/json",
            },
            body: JSON.stringify({
                expirationDateTime: body.expirationDateTime,
                notificationUrl: body.notificationUrl,
            }),
            signal: AbortSignal.timeout(30_000),
        });
        if (patchRes.ok) {
            return (await patchRes.json());
        }
        if (patchRes.status !== 404 && patchRes.status !== 410) {
            const text = await patchRes.text();
            throw new Error(`Graph subscription PATCH failed (${patchRes.status}): ${text.slice(0, 400)}`);
        }
    }
    const postRes = await fetchImpl(`${GRAPH_BASE}/subscriptions`, {
        method: "POST",
        headers: {
            authorization: `Bearer ${accessToken}`,
            "content-type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
    });
    if (!postRes.ok) {
        const text = await postRes.text();
        throw new Error(`Graph subscription POST failed (${postRes.status}): ${text.slice(0, 400)}`);
    }
    return (await postRes.json());
}
export async function createOrRenewGraphSubscriptions(params, fetchImpl = fetch) {
    const bodies = buildGraphSubscriptionBodies({
        mailboxRoot: params.mailboxRoot,
        notificationUrl: params.notificationUrl,
        clientState: params.clientState,
        expirationDateTime: params.expirationDateTime,
    });
    const mail = await upsertGraphSubscription(fetchImpl, params.accessToken, params.existingMailId, bodies.mail);
    const calendar = await upsertGraphSubscription(fetchImpl, params.accessToken, params.existingCalendarId, bodies.calendar);
    const expiresAt = new Date(Math.max(Date.parse(mail.expirationDateTime), Date.parse(calendar.expirationDateTime)));
    return { mailId: mail.id, calendarId: calendar.id, expiresAt };
}
function oauthEnvFromConfig(config) {
    return {
        microsoft: config.microsoftOAuth,
        google: config.googleOAuth,
    };
}
export async function loadGraphSubscriptionAccount(client, accountId) {
    const { rows } = await client.query(`SELECT id, tenant_id, provider, target_mailbox_address,
            graph_subscription_mail_id, graph_subscription_calendar_id,
            graph_client_state_encrypted, graph_subscription_expires_at,
            oauth_token_encrypted, oauth_refresh_encrypted, oauth_expires_at,
            oauth_client_id, oauth_client_secret_encrypted, oauth_tenant, oauth_scopes
       FROM mail.email_accounts
      WHERE id = $1`, [accountId]);
    return rows[0] ?? null;
}
async function scheduleGraphSubscriptionRenew(client, tenantId, accountId, runAt) {
    const { rows: pending } = await client.query(`SELECT 1 FROM mail.jobs
      WHERE job_type = 'graph.subscription_renew'
        AND account_id = $1
        AND status IN ('pending', 'running')
      LIMIT 1`, [accountId]);
    if (pending.length > 0)
        return;
    await enqueueJob(client, {
        tenantId,
        accountId,
        jobType: "graph.subscription_renew",
        priority: 4,
        runAt,
    });
}
/** Worker entry: create/renew Graph subscriptions and schedule the next renew job. */
export async function renewAccountGraphSubscriptions(client, config, accountId, fetchImpl = fetch) {
    const account = await loadGraphSubscriptionAccount(client, accountId);
    if (!account || account.provider !== "microsoft365_graph")
        return;
    if (oauthProviderFamily(account.provider) !== "microsoft")
        return;
    const refreshed = await ensureFreshOAuthToken(client, config.credentialsKey, account, oauthEnvFromConfig(config), { fetchImpl });
    const accessToken = refreshed.oauth_token_encrypted
        ? decryptMailSecret(refreshed.oauth_token_encrypted, config.credentialsKey)
        : account.oauth_token_encrypted
            ? decryptMailSecret(account.oauth_token_encrypted, config.credentialsKey)
            : null;
    if (!accessToken) {
        throw new Error("Graph subscription renew requires OAuth access token");
    }
    let clientState;
    if (account.graph_client_state_encrypted) {
        clientState = decryptMailSecret(account.graph_client_state_encrypted, config.credentialsKey);
    }
    else {
        clientState = generateGraphClientState();
    }
    const expirationDateTime = graphSubscriptionExpirationIso();
    const notificationUrl = resolveMailGraphNotificationUrl();
    const mailboxRoot = resolveGraphMailboxRoot(account.target_mailbox_address);
    const { existingMailId, existingCalendarId } = graphSubscriptionIdsForRenew(account);
    const result = await createOrRenewGraphSubscriptions({
        accessToken,
        mailboxRoot,
        notificationUrl,
        clientState,
        existingMailId,
        existingCalendarId,
        expirationDateTime,
    }, fetchImpl);
    await client.query(`UPDATE mail.email_accounts
        SET graph_subscription_mail_id = $2,
            graph_subscription_calendar_id = $3,
            graph_client_state_encrypted = $4,
            graph_subscription_expires_at = $5
      WHERE id = $1`, [
        accountId,
        result.mailId,
        result.calendarId,
        encryptMailSecret(clientState, config.credentialsKey),
        result.expiresAt.toISOString(),
    ]);
    await scheduleGraphSubscriptionRenew(client, account.tenant_id, accountId, graphSubscriptionRenewRunAt(result.expiresAt));
}
//# sourceMappingURL=graph-subscriptions.js.map