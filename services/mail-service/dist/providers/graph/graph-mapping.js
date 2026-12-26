/** Graph wellKnownName → EasyERP FolderRole. */
export function mapWellKnownToRole(wellKnownName) {
    switch ((wellKnownName ?? "").toLowerCase()) {
        case "inbox":
            return "inbox";
        case "sentitems":
            return "sent";
        case "drafts":
            return "drafts";
        case "deleteditems":
            return "trash";
        case "junkemail":
            return "spam";
        case "archive":
            return "archive";
        default:
            return "custom";
    }
}
/** Graph-Pfad-Prefix fuer eigenes oder Shared-Postfach. */
export function resolveGraphMailboxRoot(targetMailboxAddress) {
    const shared = targetMailboxAddress?.trim();
    if (!shared)
        return "/me";
    return `/users/${encodeURIComponent(shared)}`;
}
/**
 * Delta-Items → SyncChange.
 * Erste Sync-Seite: alles ohne @removed als "added" (Handler fetched MIME).
 */
export function mapDeltaItemsToChanges(items) {
    const changes = [];
    for (const item of items) {
        if (!item.id)
            continue;
        if (item["@removed"]) {
            changes.push({ kind: "deleted", providerMessageId: item.id });
            continue;
        }
        changes.push({
            kind: "added",
            providerMessageId: item.id,
            isRead: item.isRead ?? false,
            isFlagged: (item.flag?.flagStatus ?? "").toLowerCase() === "flagged",
        });
    }
    return changes;
}
//# sourceMappingURL=graph-mapping.js.map