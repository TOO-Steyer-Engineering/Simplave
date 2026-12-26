import { withTenant } from "../db/pool.js";
import { createProviderForAccount } from "../providers/factory.js";
import { enqueueJob } from "../queue/queue.js";
/**
 * Haelt langlebige Push-Verbindungen (EWS-Streaming, IMAP IDLE) fuer Konten
 * mit sync_mode='push'. Aenderung -> gezielter folder.sync-Job (debounced).
 * Kontenliste kommt aus mail.list_push_accounts() (SECURITY DEFINER);
 * Refresh alle 5 Minuten, Fehler fuehren zu Backoff-Neustart.
 */
const REFRESH_INTERVAL_MS = 300_000;
const DEBOUNCE_MS = 2_000;
const MAX_PUSH_CONNECTIONS = 20;
const RESTART_BACKOFF_MS = 60_000;
export class PushManager {
    pool;
    config;
    active = new Map();
    failedUntil = new Map();
    debounceTimers = new Map();
    refreshTimer = null;
    stopped = false;
    constructor(pool, config) {
        this.pool = pool;
        this.config = config;
    }
    async start() {
        await this.refresh();
        this.refreshTimer = setInterval(() => {
            void this.refresh().catch((error) => console.error(`[push] refresh failed: ${error instanceof Error ? error.message : error}`));
        }, REFRESH_INTERVAL_MS);
    }
    async stop() {
        this.stopped = true;
        if (this.refreshTimer)
            clearInterval(this.refreshTimer);
        for (const timer of this.debounceTimers.values())
            clearTimeout(timer);
        for (const push of this.active.values()) {
            await push.closePush().catch(() => undefined);
            await push.provider.close().catch(() => undefined);
        }
        this.active.clear();
    }
    get activeCount() {
        return this.active.size;
    }
    async refresh() {
        if (this.stopped)
            return;
        const { rows } = await this.pool.query("SELECT account_id, tenant_id, provider FROM mail.list_push_accounts()");
        const wanted = new Map(rows.map((r) => [r.account_id, r]));
        // Nicht mehr gewuenschte Verbindungen schliessen
        for (const [accountId, push] of this.active) {
            if (!wanted.has(accountId)) {
                await push.closePush().catch(() => undefined);
                await push.provider.close().catch(() => undefined);
                this.active.delete(accountId);
                console.log(`[push] stopped ${accountId}`);
            }
        }
        // Neue Verbindungen aufbauen (Cap beachten)
        for (const row of rows) {
            if (this.active.size >= MAX_PUSH_CONNECTIONS)
                break;
            if (this.active.has(row.account_id))
                continue;
            const blockedUntil = this.failedUntil.get(row.account_id) ?? 0;
            if (Date.now() < blockedUntil)
                continue;
            await this.connect(row.account_id, row.tenant_id).catch((error) => {
                this.failedUntil.set(row.account_id, Date.now() + RESTART_BACKOFF_MS);
                console.error(`[push] connect ${row.account_id} failed: ${error instanceof Error ? error.message : error}`);
            });
        }
    }
    async connect(accountId, tenantId) {
        const provider = await withTenant(this.pool, tenantId, async (client) => createProviderForAccount(client, this.config, accountId));
        if (!provider.subscribePush) {
            await provider.close();
            return;
        }
        const closePush = await provider.subscribePush(() => this.onChange(accountId, tenantId), (error) => {
            console.warn(`[push] ${accountId} error: ${error.message} — reconnecting after backoff`);
            void this.disconnect(accountId).then(() => {
                this.failedUntil.set(accountId, Date.now() + RESTART_BACKOFF_MS);
            });
        });
        this.active.set(accountId, { accountId, tenantId, provider, closePush });
        this.failedUntil.delete(accountId);
        console.log(`[push] connected ${accountId} (${provider.kind})`);
    }
    async disconnect(accountId) {
        const push = this.active.get(accountId);
        if (!push)
            return;
        this.active.delete(accountId);
        await push.closePush().catch(() => undefined);
        await push.provider.close().catch(() => undefined);
    }
    /** Debounced: mehrere Events binnen 2s -> ein Sync-Job fuer die Inbox. */
    onChange(accountId, tenantId) {
        const existing = this.debounceTimers.get(accountId);
        if (existing)
            clearTimeout(existing);
        this.debounceTimers.set(accountId, setTimeout(() => {
            this.debounceTimers.delete(accountId);
            void this.enqueueInboxSync(accountId, tenantId).catch((error) => console.error(`[push] enqueue failed: ${error instanceof Error ? error.message : error}`));
        }, DEBOUNCE_MS));
    }
    async enqueueInboxSync(accountId, tenantId) {
        await withTenant(this.pool, tenantId, async (client) => {
            const { rows } = await client.query(`SELECT id FROM mail.email_folders WHERE account_id = $1 AND role = 'inbox' LIMIT 1`, [accountId]);
            if (!rows[0])
                return;
            // Kein Duplikat, wenn bereits ein Sync fuer den Ordner ansteht
            const { rows: pending } = await client.query(`SELECT 1 FROM mail.jobs
          WHERE job_type = 'folder.sync' AND status = 'pending'
            AND (payload->>'folderId')::uuid = $1 LIMIT 1`, [rows[0].id]);
            if (pending.length > 0)
                return;
            await enqueueJob(client, {
                tenantId,
                accountId,
                jobType: "folder.sync",
                payload: { folderId: rows[0].id },
                priority: 5,
            });
        });
    }
}
//# sourceMappingURL=push-manager.js.map