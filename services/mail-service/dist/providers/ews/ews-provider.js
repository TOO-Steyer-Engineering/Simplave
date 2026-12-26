import { XhrApi } from "@ewsjs/xhr";
import { Appointment, AppointmentSchema, BasePropertySet, BodyType, ConflictResolutionMode, ConnectingIdType, Contact, ContactSchema, DateTime, DeleteMode, EmailAddressKey, EmailMessage, EmailMessageSchema, EventType, ExchangeService, ExchangeVersion, FolderId, FolderSchema, FolderTraversal, FolderView, ImpersonatedUserId, ItemId, ItemSchema, Mailbox, MeetingResponseType, MessageBody, MimeContent, PhoneNumberKey, PropertySet, SendCancellationsMode, SendInvitationsMode, SendInvitationsOrCancellationsMode, StreamingSubscriptionConnection, SyncFolderItemsScope, Uri, WebCredentials, WellKnownFolderName, } from "ews-javascript-api";
import { buildRawMime } from "../../mime/compose.js";
import { ProviderError, } from "../provider.js";
/**
 * Exchange on-premise via EWS (ews-javascript-api).
 * Auth: Basic oder NTLM (via @ewsjs/xhr, pro Service-Instanz).
 * Shared-Mailboxen: Impersonation via SmtpAddress (target_mailbox_address).
 * Sync: SyncFolderItems mit persistiertem SyncState als sync_token.
 */
const SYNC_BATCH_SIZE = 100;
function mapEwsError(error) {
    const message = error instanceof Error ? error.message : String(error);
    const name = error instanceof Error ? error.constructor.name : "";
    if (/401|unauthorized|credentials/i.test(message)) {
        return new ProviderError(`EWS auth failed: ${message}`, "auth_failed", false);
    }
    if (name === "ServerBusyException" || /server\s*busy|throttl/i.test(message)) {
        return new ProviderError(`EWS throttled: ${message}`, "throttled", true);
    }
    if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|ECONNRESET|certificate/i.test(message)) {
        return new ProviderError(`EWS connection failed: ${message}`, "connection_failed", true);
    }
    if (/ErrorItemNotFound|ErrorFolderNotFound/i.test(message)) {
        return new ProviderError(`EWS not found: ${message}`, "not_found", false);
    }
    return new ProviderError(`EWS error: ${message}`, "unknown", true);
}
function roleForWellKnownName(name) {
    switch (name) {
        case WellKnownFolderName.Inbox:
            return "inbox";
        case WellKnownFolderName.SentItems:
            return "sent";
        case WellKnownFolderName.Drafts:
            return "drafts";
        case WellKnownFolderName.DeletedItems:
            return "trash";
        case WellKnownFolderName.JunkEmail:
            return "spam";
        default:
            return "custom";
    }
}
const WELL_KNOWN_FOLDERS = [
    WellKnownFolderName.Inbox,
    WellKnownFolderName.SentItems,
    WellKnownFolderName.Drafts,
    WellKnownFolderName.DeletedItems,
    WellKnownFolderName.JunkEmail,
];
export class EwsProvider {
    account;
    kind = "ews";
    service;
    mailbox;
    constructor(account) {
        this.account = account;
        if (!account.ewsUrl) {
            throw new ProviderError("EWS URL missing", "invalid_config", false);
        }
        if (!account.username || !account.password) {
            throw new ProviderError("EWS credentials missing", "invalid_config", false);
        }
        this.service = new ExchangeService(ExchangeVersion.Exchange2013_SP1);
        this.service.Url = new Uri(account.ewsUrl);
        if (account.authMethod === "ntlm") {
            const xhr = new XhrApi({ rejectUnauthorized: !account.allowSelfSigned }).useNtlmAuthentication(account.username, account.password);
            this.service.XHRApi = xhr;
        }
        else {
            if (account.allowSelfSigned) {
                this.service.XHRApi = new XhrApi({ rejectUnauthorized: false });
            }
            this.service.Credentials = new WebCredentials(account.username, account.password);
        }
        // Shared-/Team-Postfach via Impersonation
        this.mailbox = account.targetMailboxAddress ? new Mailbox(account.targetMailboxAddress) : null;
        if (account.targetMailboxAddress) {
            this.service.ImpersonatedUserId = new ImpersonatedUserId(ConnectingIdType.SmtpAddress, account.targetMailboxAddress);
        }
    }
    folderId(wellKnown) {
        return this.mailbox ? new FolderId(wellKnown, this.mailbox) : new FolderId(wellKnown);
    }
    async testConnection() {
        try {
            const view = new FolderView(1);
            await this.service.FindFolders(this.folderId(WellKnownFolderName.Inbox), view);
        }
        catch (error) {
            throw mapEwsError(error);
        }
    }
    async listFolders() {
        try {
            // 1) Well-known-Ordner aufloesen (Rollen-Zuordnung)
            const roleByFolderId = new Map();
            for (const wellKnown of WELL_KNOWN_FOLDERS) {
                try {
                    const folder = await import("ews-javascript-api").then(({ Folder }) => Folder.Bind(this.service, this.folderId(wellKnown), new PropertySet(BasePropertySet.IdOnly)));
                    roleByFolderId.set(folder.Id.UniqueId, roleForWellKnownName(wellKnown));
                }
                catch {
                    // Ordner existiert nicht (z. B. Archive) — ueberspringen
                }
            }
            // 2) Komplette Hierarchie unterhalb MsgFolderRoot
            const view = new FolderView(512);
            view.Traversal = FolderTraversal.Deep;
            view.PropertySet = new PropertySet(BasePropertySet.IdOnly, FolderSchema.DisplayName, FolderSchema.ParentFolderId, FolderSchema.TotalCount, FolderSchema.UnreadCount, FolderSchema.FolderClass);
            const results = await this.service.FindFolders(this.folderId(WellKnownFolderName.MsgFolderRoot), view);
            const folders = [];
            for (const folder of results.Folders) {
                const folderClass = folder.FolderClass ?? "IPF.Note";
                if (folderClass && !folderClass.startsWith("IPF.Note"))
                    continue; // nur Mail-Ordner (Phase 3: Calendar/Contacts)
                folders.push({
                    providerFolderId: folder.Id.UniqueId,
                    parentProviderFolderId: folder.ParentFolderId?.UniqueId ?? null,
                    name: folder.DisplayName,
                    role: roleByFolderId.get(folder.Id.UniqueId) ?? "custom",
                    totalCount: folder.TotalCount ?? null,
                    unreadCount: folder.UnreadCount ?? null,
                });
            }
            return folders;
        }
        catch (error) {
            throw mapEwsError(error);
        }
    }
    async syncFolder(providerFolderId, syncToken) {
        try {
            const propertySet = new PropertySet(BasePropertySet.IdOnly, EmailMessageSchema.IsRead, ItemSchema.Importance);
            const result = await this.service.SyncFolderItems(new FolderId(providerFolderId), propertySet, [], SYNC_BATCH_SIZE, SyncFolderItemsScope.NormalItems, syncToken ?? "");
            const changes = [];
            for (const change of result.GetEnumerator()) {
                const changeType = String(change.ChangeType);
                const itemId = change.ItemId?.UniqueId ?? change.Item?.Id?.UniqueId;
                if (!itemId)
                    continue;
                if (changeType === "Delete" || changeType === "3" /* ChangeType.Delete */) {
                    changes.push({ kind: "deleted", providerMessageId: itemId });
                }
                else if (changeType === "Create" || changeType === "0" /* ChangeType.Create */) {
                    changes.push({ kind: "added", providerMessageId: itemId });
                }
                else {
                    changes.push({ kind: "updated", providerMessageId: itemId });
                }
            }
            return {
                changes,
                syncToken: result.SyncState,
                hasMore: result.MoreChangesAvailable,
            };
        }
        catch (error) {
            throw mapEwsError(error);
        }
    }
    async fetchMessage(_providerFolderId, providerMessageId) {
        try {
            const propertySet = new PropertySet(BasePropertySet.IdOnly, ItemSchema.MimeContent, ItemSchema.ConversationId, EmailMessageSchema.IsRead);
            const message = await EmailMessage.Bind(this.service, new ItemId(providerMessageId), propertySet);
            const mime = message.MimeContent;
            if (!mime?.Content) {
                throw new ProviderError("EWS returned empty MimeContent", "unknown", true);
            }
            return {
                providerMessageId,
                raw: Buffer.from(mime.Content, "base64"),
                conversationId: message.ConversationId?.UniqueId ?? null,
                isRead: message.IsRead ?? undefined,
            };
        }
        catch (error) {
            if (error instanceof ProviderError)
                throw error;
            throw mapEwsError(error);
        }
    }
    async sendMessage(outgoing) {
        try {
            const raw = await buildRawMime(outgoing);
            const message = new EmailMessage(this.service);
            message.MimeContent = new MimeContent("UTF-8", raw.toString("base64"));
            // Versand inkl. Kopie in "Gesendete Elemente"
            await message.SendAndSaveCopy();
            return { providerMessageId: null, internetMessageId: null };
        }
        catch (error) {
            const mapped = mapEwsError(error);
            if (mapped.code === "unknown") {
                throw new ProviderError(mapped.message, "send_rejected", mapped.retryable);
            }
            throw mapped;
        }
    }
    async setRead(_providerFolderId, providerMessageId, read) {
        try {
            const message = await EmailMessage.Bind(this.service, new ItemId(providerMessageId), new PropertySet(BasePropertySet.IdOnly, EmailMessageSchema.IsRead));
            message.IsRead = read;
            await message.Update(ConflictResolutionMode.AutoResolve);
        }
        catch (error) {
            throw mapEwsError(error);
        }
    }
    async moveMessage(providerMessageId, _fromFolderId, toFolderId) {
        try {
            const message = await EmailMessage.Bind(this.service, new ItemId(providerMessageId), new PropertySet(BasePropertySet.IdOnly));
            const moved = await message.Move(new FolderId(toFolderId));
            return moved.Id?.UniqueId ?? providerMessageId;
        }
        catch (error) {
            throw mapEwsError(error);
        }
    }
    async deleteMessage(_providerFolderId, providerMessageId) {
        try {
            const message = await EmailMessage.Bind(this.service, new ItemId(providerMessageId), new PropertySet(BasePropertySet.IdOnly));
            await message.Delete(DeleteMode.MoveToDeletedItems);
        }
        catch (error) {
            throw mapEwsError(error);
        }
    }
    /**
     * StreamingSubscription auf der Inbox. Die Verbindung laeuft max. 30 Minuten;
     * bei Disconnect wird sie automatisch neu geoeffnet (Recycle uebernimmt EWS).
     */
    async subscribePush(onChange, onError) {
        try {
            const subscription = await this.service.SubscribeToStreamingNotifications([this.folderId(WellKnownFolderName.Inbox)], EventType.NewMail, EventType.Created, EventType.Modified, EventType.Moved, EventType.Deleted);
            const connection = new StreamingSubscriptionConnection(this.service, 30);
            connection.AddSubscription(subscription);
            connection.OnNotificationEvent.push(() => onChange());
            connection.OnSubscriptionError.push((_conn, args) => {
                onError(new Error(`EWS subscription error: ${args?.Exception?.Message ?? "unknown"}`));
            });
            connection.OnDisconnect.push((conn) => {
                // 30-Minuten-Recycle: Verbindung einfach wieder oeffnen
                try {
                    if (!conn.IsOpen)
                        conn.Open();
                }
                catch (error) {
                    onError(error instanceof Error ? error : new Error(String(error)));
                }
            });
            connection.Open();
            return async () => {
                try {
                    if (connection.IsOpen)
                        connection.Close();
                }
                catch {
                    // bereits geschlossen
                }
                try {
                    await subscription.Unsubscribe();
                }
                catch {
                    // Subscription serverseitig bereits abgelaufen
                }
            };
        }
        catch (error) {
            throw mapEwsError(error);
        }
    }
    // ── Kalender ────────────────────────────────────────
    mapMyResponse(response) {
        switch (response) {
            case MeetingResponseType.Accept:
                return "accepted";
            case MeetingResponseType.Decline:
                return "declined";
            case MeetingResponseType.Tentative:
                return "tentative";
            case MeetingResponseType.Organizer:
                return "organizer";
            default:
                return "none";
        }
    }
    collectAttendees(appointment) {
        const attendees = [];
        const collect = (collection, role) => {
            const enumerable = collection;
            const items = enumerable?.GetEnumerator?.() ?? [];
            for (const item of items) {
                const attendee = item;
                if (!attendee.Address)
                    continue;
                const mapped = this.mapMyResponse(attendee.ResponseType);
                attendees.push({
                    address: attendee.Address.toLowerCase(),
                    name: attendee.Name ?? null,
                    role,
                    response: mapped === "organizer" || mapped === null ? "none" : mapped,
                });
            }
        };
        try {
            collect(appointment.RequiredAttendees, "required");
            collect(appointment.OptionalAttendees, "optional");
            collect(appointment.Resources, "resource");
        }
        catch {
            // Teilnehmerlisten optional — Sync nicht daran scheitern lassen
        }
        return attendees;
    }
    async syncCalendar(syncToken) {
        try {
            const result = await this.service.SyncFolderItems(this.folderId(WellKnownFolderName.Calendar), new PropertySet(BasePropertySet.IdOnly), [], SYNC_BATCH_SIZE, SyncFolderItemsScope.NormalItems, syncToken ?? "");
            const detailProps = new PropertySet(BasePropertySet.IdOnly, ItemSchema.Subject, ItemSchema.Body, AppointmentSchema.Start, AppointmentSchema.End, AppointmentSchema.IsAllDayEvent, AppointmentSchema.Location, AppointmentSchema.Organizer, AppointmentSchema.RequiredAttendees, AppointmentSchema.OptionalAttendees, AppointmentSchema.Resources, AppointmentSchema.ICalUid, AppointmentSchema.IsCancelled, AppointmentSchema.MyResponseType, ItemSchema.ReminderMinutesBeforeStart);
            detailProps.RequestedBodyType = BodyType.HTML;
            const changes = [];
            for (const change of result.GetEnumerator()) {
                const changeType = String(change.ChangeType);
                const itemId = change.ItemId?.UniqueId ?? change.Item?.Id?.UniqueId;
                if (!itemId)
                    continue;
                if (changeType === "Delete" || changeType === "3") {
                    changes.push({ kind: "deleted", providerEventId: itemId });
                    continue;
                }
                let appointment;
                try {
                    appointment = await Appointment.Bind(this.service, new ItemId(itemId), detailProps);
                }
                catch {
                    continue; // Nicht-Termin-Item im Kalenderordner ueberspringen
                }
                const event = {
                    providerEventId: itemId,
                    icalUid: appointment.ICalUid ?? null,
                    subject: appointment.Subject ?? "",
                    bodyHtml: appointment.Body?.Text ?? null,
                    location: appointment.Location ?? null,
                    onlineMeetingUrl: null,
                    startsAt: appointment.Start ? new Date(appointment.Start.TotalMilliSeconds) : null,
                    endsAt: appointment.End ? new Date(appointment.End.TotalMilliSeconds) : null,
                    allDay: appointment.IsAllDayEvent ?? false,
                    organizerAddress: appointment.Organizer?.Address?.toLowerCase() ?? null,
                    status: appointment.IsCancelled ? "cancelled" : "confirmed",
                    myResponse: this.mapMyResponse(appointment.MyResponseType),
                    reminderMinutes: appointment.ReminderMinutesBeforeStart ?? null,
                    attendees: this.collectAttendees(appointment),
                };
                changes.push({
                    kind: changeType === "Create" || changeType === "0" ? "added" : "updated",
                    event,
                });
            }
            return { changes, syncToken: result.SyncState, hasMore: result.MoreChangesAvailable };
        }
        catch (error) {
            throw mapEwsError(error);
        }
    }
    async createCalendarEvent(event) {
        try {
            const appointment = new Appointment(this.service);
            appointment.Subject = event.subject;
            if (event.bodyHtml)
                appointment.Body = new MessageBody(BodyType.HTML, event.bodyHtml);
            appointment.Start = DateTime.Parse(event.startsAt.toISOString());
            appointment.End = DateTime.Parse(event.endsAt.toISOString());
            appointment.IsAllDayEvent = event.allDay ?? false;
            if (event.location)
                appointment.Location = event.location;
            if (event.reminderMinutes != null)
                appointment.ReminderMinutesBeforeStart = event.reminderMinutes;
            for (const attendee of event.attendees ?? []) {
                if (attendee.optional)
                    appointment.OptionalAttendees.Add(attendee.address);
                else
                    appointment.RequiredAttendees.Add(attendee.address);
            }
            const mode = event.sendInvitations && (event.attendees?.length ?? 0) > 0
                ? SendInvitationsMode.SendToAllAndSaveCopy
                : SendInvitationsMode.SendToNone;
            await appointment.Save(mode);
            return { providerEventId: appointment.Id.UniqueId };
        }
        catch (error) {
            throw mapEwsError(error);
        }
    }
    async updateCalendarEvent(providerEventId, event) {
        try {
            const appointment = await Appointment.Bind(this.service, new ItemId(providerEventId), new PropertySet(BasePropertySet.FirstClassProperties));
            appointment.Subject = event.subject;
            if (event.bodyHtml != null)
                appointment.Body = new MessageBody(BodyType.HTML, event.bodyHtml);
            appointment.Start = DateTime.Parse(event.startsAt.toISOString());
            appointment.End = DateTime.Parse(event.endsAt.toISOString());
            appointment.IsAllDayEvent = event.allDay ?? false;
            appointment.Location = event.location ?? "";
            if (event.reminderMinutes != null)
                appointment.ReminderMinutesBeforeStart = event.reminderMinutes;
            const mode = event.sendInvitations
                ? SendInvitationsOrCancellationsMode.SendToAllAndSaveCopy
                : SendInvitationsOrCancellationsMode.SendToNone;
            await appointment.Update(ConflictResolutionMode.AutoResolve, mode);
        }
        catch (error) {
            throw mapEwsError(error);
        }
    }
    async deleteCalendarEvent(providerEventId) {
        try {
            const appointment = await Appointment.Bind(this.service, new ItemId(providerEventId), new PropertySet(BasePropertySet.IdOnly));
            await appointment.Delete(DeleteMode.MoveToDeletedItems, SendCancellationsMode.SendToNone);
        }
        catch (error) {
            throw mapEwsError(error);
        }
    }
    // ── Kontakte ────────────────────────────────────────
    async syncContacts(syncToken) {
        try {
            const result = await this.service.SyncFolderItems(this.folderId(WellKnownFolderName.Contacts), new PropertySet(BasePropertySet.IdOnly), [], SYNC_BATCH_SIZE, SyncFolderItemsScope.NormalItems, syncToken ?? "");
            const detailProps = new PropertySet(BasePropertySet.IdOnly, ContactSchema.DisplayName, ContactSchema.GivenName, ContactSchema.Surname, ContactSchema.CompanyName, ContactSchema.JobTitle, ContactSchema.EmailAddresses, ContactSchema.PhoneNumbers);
            const changes = [];
            for (const change of result.GetEnumerator()) {
                const changeType = String(change.ChangeType);
                const itemId = change.ItemId?.UniqueId ?? change.Item?.Id?.UniqueId;
                if (!itemId)
                    continue;
                if (changeType === "Delete" || changeType === "3") {
                    changes.push({ kind: "deleted", providerContactId: itemId });
                    continue;
                }
                let contact;
                try {
                    contact = await Contact.Bind(this.service, new ItemId(itemId), detailProps);
                }
                catch {
                    continue; // Verteilerlisten etc. ueberspringen
                }
                const emails = [];
                for (const key of [EmailAddressKey.EmailAddress1, EmailAddressKey.EmailAddress2, EmailAddressKey.EmailAddress3]) {
                    try {
                        // IOutParam verlangt non-null Startwert — Cast auf das Laufzeitverhalten
                        const out = { outValue: null };
                        if (contact.EmailAddresses?.TryGetValue(key, out) &&
                            out.outValue?.Address) {
                            emails.push(out.outValue.Address.toLowerCase());
                        }
                    }
                    catch {
                        // Key nicht gesetzt
                    }
                }
                const phones = [];
                for (const key of [PhoneNumberKey.BusinessPhone, PhoneNumberKey.MobilePhone, PhoneNumberKey.HomePhone]) {
                    try {
                        const out = { outValue: null };
                        if (contact.PhoneNumbers?.TryGetValue(key, out) && out.outValue) {
                            phones.push(String(out.outValue));
                        }
                    }
                    catch {
                        // Key nicht gesetzt
                    }
                }
                const remote = {
                    providerContactId: itemId,
                    displayName: contact.DisplayName ?? "",
                    firstName: contact.GivenName ?? null,
                    lastName: contact.Surname ?? null,
                    emails,
                    phones,
                    company: contact.CompanyName ?? null,
                    jobTitle: contact.JobTitle ?? null,
                };
                changes.push({
                    kind: changeType === "Create" || changeType === "0" ? "added" : "updated",
                    contact: remote,
                });
            }
            return { changes, syncToken: result.SyncState, hasMore: result.MoreChangesAvailable };
        }
        catch (error) {
            throw mapEwsError(error);
        }
    }
    async close() {
        // EWS ist request-basiert — keine persistente Verbindung zu schliessen.
    }
}
//# sourceMappingURL=ews-provider.js.map