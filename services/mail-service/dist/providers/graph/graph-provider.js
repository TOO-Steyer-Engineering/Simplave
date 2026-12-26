import { buildRawMime } from "../../mime/compose.js";
import { ProviderError, } from "../provider.js";
import { buildCalendarDeltaUrl, isIncompleteRemoteEvent, mapGraphCalendarDeltaItems, mapGraphEventToRemote, toGraphEventPayload, } from "./graph-calendar.js";
import { mapGraphAttachmentItems, } from "./graph-attachments.js";
import { mapDeltaItemsToChanges, mapWellKnownToRole, resolveGraphMailboxRoot, } from "./graph-mapping.js";
/**
 * Microsoft 365 via Microsoft Graph (OAuth Bearer).
 * Sync: mailFolders/{id}/messages/delta — syncToken = nextLink|deltaLink.
 * Fetch: messages/{id}/$value (RFC-5322 MIME).
 * Send: POST …/sendMail mit text/plain MIME.
 */
const GRAPH_BASE = "https://graph.microsoft.com/v1.0";
const FOLDER_SELECT = "id,displayName,parentFolderId,totalItemCount,unreadItemCount,childFolderCount";
const MSG_DELTA_SELECT = "id,isRead,flag,conversationId,hasAttachments";
const WELL_KNOWN_PATHS = [
    { path: "inbox", role: "inbox" },
    { path: "sentitems", role: "sent" },
    { path: "drafts", role: "drafts" },
    { path: "deleteditems", role: "trash" },
    { path: "junkemail", role: "spam" },
    { path: "archive", role: "archive" },
];
function mapGraphHttpError(status, body) {
    if (status === 401 || status === 403) {
        return new ProviderError(`Graph auth failed (${status}): ${body.slice(0, 400)}`, "auth_failed", false);
    }
    if (status === 404) {
        return new ProviderError(`Graph not found: ${body.slice(0, 400)}`, "not_found", false);
    }
    if (status === 429) {
        return new ProviderError(`Graph throttled: ${body.slice(0, 400)}`, "throttled", true);
    }
    if (status >= 500) {
        return new ProviderError(`Graph server error (${status}): ${body.slice(0, 400)}`, "connection_failed", true);
    }
    return new ProviderError(`Graph error (${status}): ${body.slice(0, 400)}`, "unknown", true);
}
export class GraphProvider {
    account;
    kind = "microsoft365_graph";
    root;
    token;
    constructor(account) {
        this.account = account;
        if (!account.oauthAccessToken) {
            throw new ProviderError("Microsoft Graph OAuth access token missing", "invalid_config", false);
        }
        this.token = account.oauthAccessToken;
        this.root = resolveGraphMailboxRoot(account.targetMailboxAddress);
    }
    async graphFetch(pathOrUrl, init) {
        const url = pathOrUrl.startsWith("http") ? pathOrUrl : `${GRAPH_BASE}${pathOrUrl}`;
        try {
            return await fetch(url, {
                ...init,
                headers: {
                    authorization: `Bearer ${this.token}`,
                    ...(init?.headers ?? {}),
                },
                signal: init?.signal ?? AbortSignal.timeout(45_000),
            });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            throw new ProviderError(`Graph connection failed: ${message}`, "connection_failed", true);
        }
    }
    async graphJson(pathOrUrl, init) {
        const res = await this.graphFetch(pathOrUrl, init);
        const text = await res.text();
        if (!res.ok)
            throw mapGraphHttpError(res.status, text);
        if (!text)
            return {};
        return JSON.parse(text);
    }
    async testConnection() {
        await this.graphJson(`${this.root}/mailFolders/inbox?$select=id`);
    }
    async listFolders() {
        const roleById = new Map();
        for (const known of WELL_KNOWN_PATHS) {
            try {
                const folder = await this.graphJson(`${this.root}/mailFolders/${known.path}?$select=id`);
                if (folder.id)
                    roleById.set(folder.id, known.role);
            }
            catch (error) {
                // Archive o. ä. fehlt je nach Postfach — ignorieren.
                if (error instanceof ProviderError && error.code === "not_found")
                    continue;
                if (error instanceof ProviderError && /404|ErrorItemNotFound|not found/i.test(error.message)) {
                    continue;
                }
                // Andere Fehler (Auth) sollen durchschlagen
                if (error instanceof ProviderError && error.code === "auth_failed")
                    throw error;
            }
        }
        const folders = [];
        const queue = [{ id: null }];
        const seen = new Set();
        while (queue.length > 0) {
            const current = queue.shift();
            let next = current.id
                ? `${this.root}/mailFolders/${encodeURIComponent(current.id)}/childFolders?$top=100&$select=${FOLDER_SELECT}`
                : `${this.root}/mailFolders?$top=100&$select=${FOLDER_SELECT}`;
            while (next) {
                const page = await this.graphJson(next);
                for (const folder of page.value ?? []) {
                    if (!folder.id || seen.has(folder.id))
                        continue;
                    seen.add(folder.id);
                    folders.push({
                        providerFolderId: folder.id,
                        parentProviderFolderId: current.id,
                        name: folder.displayName ?? folder.id,
                        role: roleById.get(folder.id) ?? mapWellKnownToRole(folder.wellKnownName),
                        totalCount: folder.totalItemCount ?? null,
                        unreadCount: folder.unreadItemCount ?? null,
                    });
                    if ((folder.childFolderCount ?? 0) > 0) {
                        queue.push({ id: folder.id });
                    }
                }
                next = page["@odata.nextLink"] ?? null;
            }
        }
        return folders;
    }
    async syncFolder(providerFolderId, syncToken) {
        const url = syncToken?.startsWith("http")
            ? syncToken
            : `${this.root}/mailFolders/${encodeURIComponent(providerFolderId)}/messages/delta?$top=50&$select=${MSG_DELTA_SELECT}`;
        const page = await this.graphJson(url);
        const changes = mapDeltaItemsToChanges(page.value ?? []);
        const nextLink = page["@odata.nextLink"] ?? null;
        const deltaLink = page["@odata.deltaLink"] ?? null;
        if (nextLink) {
            return { changes, syncToken: nextLink, hasMore: true };
        }
        if (deltaLink) {
            return { changes, syncToken: deltaLink, hasMore: false };
        }
        // Unerwartete Antwort ohne Link — Token unverändert lassen, Sync beenden
        return { changes, syncToken: syncToken ?? "", hasMore: false };
    }
    async listFileAttachments(providerMessageId) {
        const items = [];
        let nextUrl = `${this.root}/messages/${encodeURIComponent(providerMessageId)}/attachments?$top=50`;
        while (nextUrl) {
            const page = await this.graphJson(nextUrl);
            items.push(...(page.value ?? []));
            nextUrl = page["@odata.nextLink"] ?? null;
        }
        return mapGraphAttachmentItems(items);
    }
    async fetchMessage(_providerFolderId, providerMessageId) {
        const meta = await this.graphJson(`${this.root}/messages/${encodeURIComponent(providerMessageId)}?$select=conversationId,isRead,flag`);
        const res = await this.graphFetch(`${this.root}/messages/${encodeURIComponent(providerMessageId)}/$value`);
        if (!res.ok) {
            const text = await res.text();
            throw mapGraphHttpError(res.status, text);
        }
        const raw = Buffer.from(await res.arrayBuffer());
        return {
            providerMessageId,
            raw,
            conversationId: meta.conversationId ?? null,
            isRead: meta.isRead,
            isFlagged: (meta.flag?.flagStatus ?? "").toLowerCase() === "flagged",
        };
    }
    async sendMessage(message) {
        const mime = await buildRawMime(message);
        const res = await this.graphFetch(`${this.root}/sendMail`, {
            method: "POST",
            headers: { "content-type": "text/plain" },
            body: mime,
        });
        if (!res.ok) {
            const text = await res.text();
            if (res.status === 400 || res.status === 422) {
                throw new ProviderError(`Graph send rejected: ${text.slice(0, 400)}`, "send_rejected", false);
            }
            throw mapGraphHttpError(res.status, text);
        }
        return { providerMessageId: null, internetMessageId: null };
    }
    async setRead(_providerFolderId, providerMessageId, read) {
        await this.graphJson(`${this.root}/messages/${encodeURIComponent(providerMessageId)}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ isRead: read }),
        });
    }
    async setFlagged(_providerFolderId, providerMessageId, flagged) {
        await this.graphJson(`${this.root}/messages/${encodeURIComponent(providerMessageId)}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                flag: { flagStatus: flagged ? "flagged" : "notFlagged" },
            }),
        });
    }
    async moveMessage(providerMessageId, _fromFolderId, toFolderId) {
        const moved = await this.graphJson(`${this.root}/messages/${encodeURIComponent(providerMessageId)}/move`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ destinationId: toFolderId }),
        });
        return moved.id ?? providerMessageId;
    }
    async deleteMessage(_providerFolderId, providerMessageId) {
        const res = await this.graphFetch(`${this.root}/messages/${encodeURIComponent(providerMessageId)}`, { method: "DELETE" });
        if (!res.ok && res.status !== 204) {
            const text = await res.text();
            throw mapGraphHttpError(res.status, text);
        }
    }
    // ── Kalender ────────────────────────────────────────
    async fetchFullCalendarEvent(providerEventId) {
        try {
            const raw = await this.graphJson(`${this.root}/events/${encodeURIComponent(providerEventId)}`, { headers: { Prefer: 'outlook.timezone="UTC"' } });
            return mapGraphEventToRemote(raw);
        }
        catch (error) {
            if (error instanceof ProviderError && (error.code === "not_found" || error.code === "auth_failed")) {
                return null;
            }
            // Einzelnen Stub ueberspringen, Sync nicht abbrechen
            return null;
        }
    }
    async syncCalendar(syncToken) {
        const url = buildCalendarDeltaUrl(this.root, syncToken);
        const page = await this.graphJson(url, {
            headers: { Prefer: 'odata.maxpagesize=50, outlook.timezone="UTC"' },
        });
        const rawChanges = mapGraphCalendarDeltaItems(page.value ?? []);
        const changes = [];
        for (const change of rawChanges) {
            if (change.kind === "deleted") {
                changes.push(change);
                continue;
            }
            if (!isIncompleteRemoteEvent(change.event)) {
                changes.push(change);
                continue;
            }
            // Delta-Stub ohne Betreff → vollstaendiges Event nachladen
            const full = await this.fetchFullCalendarEvent(change.event.providerEventId);
            if (!full || isIncompleteRemoteEvent(full))
                continue;
            changes.push({ kind: "updated", event: full });
        }
        const nextLink = page["@odata.nextLink"] ?? null;
        const deltaLink = page["@odata.deltaLink"] ?? null;
        if (nextLink) {
            return { changes, syncToken: nextLink, hasMore: true };
        }
        if (deltaLink) {
            return { changes, syncToken: deltaLink, hasMore: false };
        }
        return { changes, syncToken: syncToken ?? "", hasMore: false };
    }
    async createCalendarEvent(event) {
        const created = await this.graphJson(`${this.root}/events`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(toGraphEventPayload(event)),
        });
        if (!created.id) {
            throw new ProviderError("Graph create event returned no id", "unknown", true);
        }
        return { providerEventId: created.id };
    }
    async updateCalendarEvent(providerEventId, event) {
        await this.graphJson(`${this.root}/events/${encodeURIComponent(providerEventId)}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(toGraphEventPayload(event)),
        });
    }
    async deleteCalendarEvent(providerEventId) {
        const res = await this.graphFetch(`${this.root}/events/${encodeURIComponent(providerEventId)}`, {
            method: "DELETE",
        });
        if (!res.ok && res.status !== 204) {
            const text = await res.text();
            throw mapGraphHttpError(res.status, text);
        }
    }
    async close() {
        // Stateless Bearer — nichts zu schliessen.
    }
}
//# sourceMappingURL=graph-provider.js.map