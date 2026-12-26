export const FILE_SUGGEST_BLOCKED_ROLES = ["trash", "spam", "drafts"] as const;

export type MailFileCatalog = {
  folders: Array<{ id: string; name: string; role: string }>;
  tagNames: string[];
  linkTargets: Array<{ entityType: string; entityId: string; label: string }>;
};

export type MailFileSuggestProposal = {
  folderId: string | null;
  tagNames: string[];
  entityLinks: Array<{ entityType: string; entityId: string; confidence: number }>;
  confidence: number;
  reason: string;
};

const UUID_RE = /^[0-9a-f-]{36}$/i;

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

function clampConfidence(value: unknown): number {
  const n = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return Math.min(1, Math.max(0, n));
}

function clampReason(value: unknown): string {
  const s = typeof value === "string" ? value : "";
  return s.slice(0, 280);
}

function catalogLinkKey(entityType: string, entityId: string): string {
  return `${entityType}\0${entityId}`;
}

export function sanitizeFileSuggestProposal(
  raw: unknown,
  catalog: MailFileCatalog,
): MailFileSuggestProposal {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  const folderIds = new Set(catalog.folders.map((folder) => folder.id));
  let folderId: string | null = null;
  if (isUuid(obj.folderId) && folderIds.has(obj.folderId)) {
    folderId = obj.folderId;
  }

  const catalogTags = new Set(catalog.tagNames);
  const tagNames: string[] = [];
  if (Array.isArray(obj.tagNames)) {
    for (const tag of obj.tagNames) {
      if (typeof tag === "string" && catalogTags.has(tag) && !tagNames.includes(tag)) {
        tagNames.push(tag);
      }
    }
  }

  const catalogLinks = new Set(
    catalog.linkTargets.map((target) => catalogLinkKey(target.entityType, target.entityId)),
  );
  const entityLinks: MailFileSuggestProposal["entityLinks"] = [];
  if (Array.isArray(obj.entityLinks)) {
    for (const link of obj.entityLinks) {
      if (!link || typeof link !== "object") continue;
      const entry = link as Record<string, unknown>;
      const entityType = typeof entry.entityType === "string" ? entry.entityType : "";
      const entityId = typeof entry.entityId === "string" ? entry.entityId : "";
      if (!catalogLinks.has(catalogLinkKey(entityType, entityId))) continue;
      entityLinks.push({
        entityType,
        entityId,
        confidence: clampConfidence(entry.confidence),
      });
    }
  }

  return {
    folderId,
    tagNames,
    entityLinks,
    confidence: clampConfidence(obj.confidence),
    reason: clampReason(obj.reason),
  };
}

export function shouldAutoApplyFileSuggest(
  proposal: MailFileSuggestProposal,
  autoThreshold: number,
  folderRole: string | null,
): boolean {
  if (proposal.confidence < autoThreshold) return false;
  if (
    folderRole !== null &&
    (FILE_SUGGEST_BLOCKED_ROLES as readonly string[]).includes(folderRole)
  ) {
    return false;
  }
  return true;
}
