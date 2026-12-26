import { buildRawMime } from "../../mime/compose.js";
import type { NormalizedAttachment } from "../../mime/ingest.js";
import {
  ProviderError,
  type AccountConfig,
  type CalendarSyncChange,
  type CalendarSyncResult,
  type CalendarSyncTarget,
  type FetchedMessage,
  type FolderSyncResult,
  type MailProvider,
  type OutgoingCalendarEvent,
  type OutgoingMessage,
  type RemoteCalendarEvent,
  type RemoteCalendarGroup,
  type RemoteCalendarListItem,
  type RemoteFolder,
  type SendResult,
} from "../provider.js";
import {
  buildCalendarDeltaUrl,
  graphCalendarColor,
  isIncompleteRemoteEvent,
  mapGraphCalendarDeltaItems,
  mapGraphEventToRemote,
  toGraphEventPayload,
  type GraphCalendarEvent,
} from "./graph-calendar.js";
import {
  mapGraphAttachmentItems,
  type GraphAttachmentJson,
} from "./graph-attachments.js";
import {
  mapDeltaItemsToChanges,
  mapWellKnownToRole,
  resolveGraphMailboxRoot,
  type GraphDeltaItem,
} from "./graph-mapping.js";

/**
 * Microsoft 365 via Microsoft Graph (OAuth Bearer).
 * Sync: mailFolders/{id}/messages/delta — syncToken = nextLink|deltaLink.
 * Fetch: messages/{id}/$value (RFC-5322 MIME).
 * Send: POST …/sendMail mit MIME als Base64 (text/plain), Kopie landet in „Gesendete Elemente“.
 */

const GRAPH_BASE = "https://graph.microsoft.com/v1.0";
const FOLDER_SELECT =
  "id,displayName,parentFolderId,totalItemCount,unreadItemCount,childFolderCount";
const MSG_DELTA_SELECT = "id,isRead,flag,conversationId,hasAttachments";

const WELL_KNOWN_PATHS: Array<{ path: string; role: ReturnType<typeof mapWellKnownToRole> }> = [
  { path: "inbox", role: "inbox" },
  { path: "sentitems", role: "sent" },
  { path: "drafts", role: "drafts" },
  { path: "deleteditems", role: "trash" },
  { path: "junkemail", role: "spam" },
  { path: "archive", role: "archive" },
];

type GraphFolder = {
  id: string;
  displayName?: string;
  parentFolderId?: string | null;
  totalItemCount?: number;
  unreadItemCount?: number;
  childFolderCount?: number;
  wellKnownName?: string | null;
};

type GraphListResponse<T> = {
  value?: T[];
  "@odata.nextLink"?: string;
  "@odata.deltaLink"?: string;
};

/** Rumpf für `sendMail` im MIME-Format: die ganze Nachricht als Base64-Text. */
export function graphSendMailBody(mime: Buffer): string {
  return mime.toString("base64");
}

function mapGraphHttpError(status: number, body: string): ProviderError {
  if (status === 401 || status === 403) {
    return new ProviderError(`Graph auth failed (${status}): ${body.slice(0, 400)}`, "auth_failed", false);
  }
  if (status === 410) {
    return new ProviderError(`Graph sync token expired (410): ${body.slice(0, 400)}`, "not_found", true);
  }
  if (status === 429) {
    return new ProviderError(`Graph throttled: ${body.slice(0, 400)}`, "throttled", true);
  }
  if (status >= 500) {
    return new ProviderError(`Graph server error (${status}): ${body.slice(0, 400)}`, "connection_failed", true);
  }
  return new ProviderError(`Graph error (${status}): ${body.slice(0, 400)}`, "unknown", true);
}

export class GraphProvider implements MailProvider {
  readonly kind = "microsoft365_graph" as const;
  private readonly root: string;
  private readonly token: string;

  constructor(private readonly account: AccountConfig) {
    if (!account.oauthAccessToken) {
      throw new ProviderError("Microsoft Graph OAuth access token missing", "invalid_config", false);
    }
    this.token = account.oauthAccessToken;
    this.root = resolveGraphMailboxRoot(account.targetMailboxAddress);
  }

  private async graphFetch(pathOrUrl: string, init?: RequestInit): Promise<Response> {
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
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new ProviderError(`Graph connection failed: ${message}`, "connection_failed", true);
    }
  }

  private async graphJson<T>(pathOrUrl: string, init?: RequestInit): Promise<T> {
    const res = await this.graphFetch(pathOrUrl, init);
    const text = await res.text();
    if (!res.ok) throw mapGraphHttpError(res.status, text);
    if (!text) return {} as T;
    return JSON.parse(text) as T;
  }

  async testConnection(): Promise<void> {
    await this.graphJson(`${this.root}/mailFolders/inbox?$select=id`);
  }

  async listFolders(): Promise<RemoteFolder[]> {
    const roleById = new Map<string, ReturnType<typeof mapWellKnownToRole>>();
    for (const known of WELL_KNOWN_PATHS) {
      try {
        const folder = await this.graphJson<{ id?: string }>(
          `${this.root}/mailFolders/${known.path}?$select=id`,
        );
        if (folder.id) roleById.set(folder.id, known.role);
      } catch (error) {
        // Archive o. ä. fehlt je nach Postfach — ignorieren.
        if (error instanceof ProviderError && error.code === "not_found") continue;
        if (error instanceof ProviderError && /404|ErrorItemNotFound|not found/i.test(error.message)) {
          continue;
        }
        // Andere Fehler (Auth) sollen durchschlagen
        if (error instanceof ProviderError && error.code === "auth_failed") throw error;
      }
    }

    const folders: RemoteFolder[] = [];
    const queue: Array<{ id: string | null }> = [{ id: null }];
    const seen = new Set<string>();

    while (queue.length > 0) {
      const current = queue.shift()!;
      let next: string | null = current.id
        ? `${this.root}/mailFolders/${encodeURIComponent(current.id)}/childFolders?$top=100&$select=${FOLDER_SELECT}`
        : `${this.root}/mailFolders?$top=100&$select=${FOLDER_SELECT}`;

      while (next) {
        const page: GraphListResponse<GraphFolder> = await this.graphJson(next);
        for (const folder of page.value ?? []) {
          if (!folder.id || seen.has(folder.id)) continue;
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

  async syncFolder(providerFolderId: string, syncToken: string | null): Promise<FolderSyncResult> {
    const url =
      syncToken?.startsWith("http")
        ? syncToken
        : `${this.root}/mailFolders/${encodeURIComponent(providerFolderId)}/messages/delta?$top=50&$select=${MSG_DELTA_SELECT}`;

    const page = await this.graphJson<GraphListResponse<GraphDeltaItem>>(url);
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

  async listFileAttachments(providerMessageId: string): Promise<NormalizedAttachment[]> {
    const items: GraphAttachmentJson[] = [];
    let nextUrl: string | null =
      `${this.root}/messages/${encodeURIComponent(providerMessageId)}/attachments?$top=50`;
    while (nextUrl) {
      const page: GraphListResponse<GraphAttachmentJson> = await this.graphJson(nextUrl);
      items.push(...(page.value ?? []));
      nextUrl = page["@odata.nextLink"] ?? null;
    }
    return mapGraphAttachmentItems(items);
  }

  async fetchMessage(_providerFolderId: string, providerMessageId: string): Promise<FetchedMessage> {
    const meta = await this.graphJson<{
      conversationId?: string;
      isRead?: boolean;
      flag?: { flagStatus?: string };
    }>(
      `${this.root}/messages/${encodeURIComponent(providerMessageId)}?$select=conversationId,isRead,flag`,
    );

    const res = await this.graphFetch(
      `${this.root}/messages/${encodeURIComponent(providerMessageId)}/$value`,
    );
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

  async sendMessage(message: OutgoingMessage): Promise<SendResult> {
    const mime = await buildRawMime(message);
    // Graph erwartet die MIME-Nachricht Base64-kodiert; roh gesendet antwortet es mit 400.
    const res = await this.graphFetch(`${this.root}/sendMail`, {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: graphSendMailBody(mime),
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

  async saveDraft(message: OutgoingMessage): Promise<SendResult> {
    const mime = await buildRawMime(message);
    // POST /messages mit Base64-MIME legt einen Entwurf im Ordner „Entwürfe“ an.
    const res = await this.graphFetch(`${this.root}/messages`, {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: graphSendMailBody(mime),
    });
    if (!res.ok) {
      const text = await res.text();
      if (res.status === 400 || res.status === 422) {
        throw new ProviderError(`Graph draft rejected: ${text.slice(0, 400)}`, "send_rejected", false);
      }
      throw mapGraphHttpError(res.status, text);
    }
    const created = (await res.json().catch(() => ({}))) as { id?: string };
    return { providerMessageId: created.id ?? null, internetMessageId: null };
  }

  async setRead(_providerFolderId: string, providerMessageId: string, read: boolean): Promise<void> {
    await this.graphJson(`${this.root}/messages/${encodeURIComponent(providerMessageId)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isRead: read }),
    });
  }

  async setFlagged(
    _providerFolderId: string,
    providerMessageId: string,
    flagged: boolean,
  ): Promise<void> {
    await this.graphJson(`${this.root}/messages/${encodeURIComponent(providerMessageId)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        flag: { flagStatus: flagged ? "flagged" : "notFlagged" },
      }),
    });
  }

  async moveMessage(
    providerMessageId: string,
    _fromFolderId: string,
    toFolderId: string,
  ): Promise<string> {
    const moved = await this.graphJson<{ id?: string }>(
      `${this.root}/messages/${encodeURIComponent(providerMessageId)}/move`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ destinationId: toFolderId }),
      },
    );
    return moved.id ?? providerMessageId;
  }

  async deleteMessage(_providerFolderId: string, providerMessageId: string): Promise<void> {
    const res = await this.graphFetch(
      `${this.root}/messages/${encodeURIComponent(providerMessageId)}`,
      { method: "DELETE" },
    );
    if (!res.ok && res.status !== 204) {
      const text = await res.text();
      throw mapGraphHttpError(res.status, text);
    }
  }

  // ── Kalender ────────────────────────────────────────

  /**
   * Vollständiges Event zu einem Delta-Stub. Gelöscht/kein Zugriff → null (überspringen).
   * Drosselung oder Netzfehler: einmal neu versuchen, dann Fehler werfen, damit der Sync-Lauf
   * den Stand nicht weiterschiebt und der Termin beim nächsten Lauf nachkommt (früher ging
   * er still verloren).
   */
  private async fetchFullCalendarEvent(providerEventId: string): Promise<RemoteCalendarEvent | null> {
    for (let attempt = 0; ; attempt++) {
      try {
        const raw = await this.graphJson<GraphCalendarEvent>(
          `${this.root}/events/${encodeURIComponent(providerEventId)}`,
          { headers: { Prefer: 'outlook.timezone="UTC"' } },
        );
        return mapGraphEventToRemote(raw);
      } catch (error) {
        if (error instanceof ProviderError && (error.code === "not_found" || error.code === "auth_failed")) {
          return null;
        }
        // Dauerhafte Fehler (z. B. 400 bei einem einzelnen Eintrag) dürfen nicht den ganzen
        // Kalender blockieren: überspringen. Nur Drosselung/Netz zählt als vorübergehend.
        if (error instanceof ProviderError && !error.retryable) return null;
        if (attempt >= 1) throw error;
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    }
  }

  async listCalendars(): Promise<RemoteCalendarListItem[]> {
    const page = await this.graphJson<
      GraphListResponse<{
        id?: string;
        name?: string | null;
        color?: string | null;
        hexColor?: string | null;
        isDefaultCalendar?: boolean | null;
        canEdit?: boolean | null;
        owner?: { address?: string | null } | null;
      }>
    >(`${this.root}/calendars?$top=100&$select=id,name,color,hexColor,isDefaultCalendar,canEdit,owner`);
    return (page.value ?? [])
      .filter((row) => row.id)
      .map((row) => ({
        providerCalendarId: row.id!,
        name: row.name?.trim() || "Kalender",
        color: graphCalendarColor(row.color, row.hexColor),
        isDefault: Boolean(row.isDefaultCalendar),
        canEdit: row.canEdit !== false,
        ownerEmail: row.owner?.address?.trim() || null,
      }));
  }

  async listJoinedGroups(): Promise<RemoteCalendarGroup[]> {
    const page = await this.graphJson<
      GraphListResponse<{ id?: string; displayName?: string | null; mail?: string | null }>
    >("/me/memberOf/microsoft.graph.group?$top=50&$select=id,displayName,mail");
    return (page.value ?? [])
      .filter((row) => row.id)
      .map((row) => ({
        id: row.id!,
        name: row.displayName?.trim() || row.mail?.trim() || "Gruppe",
        email: row.mail?.trim() || null,
      }));
  }

  async syncCalendar(syncToken: string | null, target?: CalendarSyncTarget): Promise<CalendarSyncResult> {
    let resource = "calendarView";
    if (target?.providerCalendarId) {
      resource = `calendars/${encodeURIComponent(target.providerCalendarId)}/calendarView`;
    } else if (target?.userEmail) {
      resource = `/users/${encodeURIComponent(target.userEmail)}/calendarView`;
    } else if (target?.groupId) {
      resource = `/groups/${encodeURIComponent(target.groupId)}/calendarView`;
    }
    const url = buildCalendarDeltaUrl(this.root, syncToken, new Date(), resource);
    const page = await this.graphJson<GraphListResponse<GraphCalendarEvent>>(url, {
      headers: { Prefer: 'odata.maxpagesize=50, outlook.timezone="UTC"' },
    });
    const rawChanges = mapGraphCalendarDeltaItems(page.value ?? []);
    const changes: CalendarSyncChange[] = [];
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
      if (!full || isIncompleteRemoteEvent(full)) continue;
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

  async createCalendarEvent(event: OutgoingCalendarEvent): Promise<{ providerEventId: string }> {
    const created = await this.graphJson<{ id?: string }>(`${this.root}/events`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(toGraphEventPayload(event)),
    });
    if (!created.id) {
      throw new ProviderError("Graph create event returned no id", "unknown", true);
    }
    return { providerEventId: created.id };
  }

  async updateCalendarEvent(providerEventId: string, event: OutgoingCalendarEvent): Promise<void> {
    await this.graphJson(`${this.root}/events/${encodeURIComponent(providerEventId)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(toGraphEventPayload(event)),
    });
  }

  async deleteCalendarEvent(providerEventId: string): Promise<void> {
    const res = await this.graphFetch(`${this.root}/events/${encodeURIComponent(providerEventId)}`, {
      method: "DELETE",
    });
    if (!res.ok && res.status !== 204) {
      const text = await res.text();
      throw mapGraphHttpError(res.status, text);
    }
  }

  async close(): Promise<void> {
    // Stateless Bearer — nichts zu schliessen.
  }
}
