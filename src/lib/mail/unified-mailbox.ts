import type { MailFolder } from "@/lib/mail/types";

/** Virtuelle Ordner-ID der Sammelansicht, z. B. `unified:inbox`. */
export const UNIFIED_FOLDER_PREFIX = "unified:";

export const UNIFIED_NAV_ID = "__unified__";

const UNIFIED_ROLES = ["inbox", "drafts", "sent", "archive", "trash", "spam"] as const;

export type UnifiedFolderRole = (typeof UNIFIED_ROLES)[number];

const ACCOUNT_ORIGIN_COLORS = ["#5b8def", "#c47b4a", "#6a9a6a", "#a56bb5", "#c45b6a", "#4aa8a8"];

export function unifiedFolderId(role: UnifiedFolderRole): string {
  return `${UNIFIED_FOLDER_PREFIX}${role}`;
}

export function parseUnifiedFolderId(id: string | null | undefined): UnifiedFolderRole | null {
  if (!id?.startsWith(UNIFIED_FOLDER_PREFIX)) return null;
  const role = id.slice(UNIFIED_FOLDER_PREFIX.length);
  return (UNIFIED_ROLES as readonly string[]).includes(role) ? (role as UnifiedFolderRole) : null;
}

export function accountOriginColor(accountId: string): string {
  let hash = 0;
  for (let i = 0; i < accountId.length; i += 1) {
    hash = (hash * 31 + accountId.charCodeAt(i)) >>> 0;
  }
  return ACCOUNT_ORIGIN_COLORS[hash % ACCOUNT_ORIGIN_COLORS.length] ?? ACCOUNT_ORIGIN_COLORS[0];
}

/** Sichtbarer Kontoname im Sammel-Posteingang: Local-Part vor dem @. */
export function accountOriginLabel(email: string | null | undefined): string {
  const local = email?.split("@")[0]?.trim() ?? "";
  if (!local) return "";
  return local
    .split(/[._+-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toLocaleUpperCase("de-DE") + part.slice(1))
    .join(" ");
}

export type UnifiedFolderRow = {
  id: string;
  role: UnifiedFolderRole;
  folderIds: string[];
  unreadCount: number;
};

/** Sammelordner nur, wenn mindestens zwei Konten denselben Standardordner haben. */
export function buildUnifiedFolderRows(folders: MailFolder[]): UnifiedFolderRow[] {
  const rows: UnifiedFolderRow[] = [];
  for (const role of UNIFIED_ROLES) {
    const matching = folders.filter((folder) => folder.role === role);
    const accountIds = new Set(matching.map((folder) => folder.account_id));
    if (accountIds.size < 2) continue;
    rows.push({
      id: unifiedFolderId(role),
      role,
      folderIds: matching.map((folder) => folder.id),
      unreadCount: matching.reduce((sum, folder) => sum + folder.unread_count, 0),
    });
  }
  return rows;
}
