export const INTERNAL_ANNOUNCEMENT_TITLE_MAX = 200;
export const INTERNAL_ANNOUNCEMENT_BODY_MAX = 1000;
export const INTERNAL_ANNOUNCEMENT_LINK_MAX = 500;

export type InternalAnnouncementScope = "selected" | "tenant";

export type InternalAnnouncementError =
  | "title_required"
  | "recipients_required"
  | "invalid_link";

export type PreparedInternalAnnouncement = {
  title: string;
  body: string | null;
  link: string | null;
  userIds: string[];
};

export function sanitizeInternalAnnouncementLink(
  raw: string | null | undefined,
): { ok: true; link: string | null } | { ok: false } {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return { ok: true, link: null };
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return { ok: false };
  if (/[\s\\]/.test(trimmed)) return { ok: false };
  if (trimmed.includes("://")) return { ok: false };
  return { ok: true, link: trimmed.slice(0, INTERNAL_ANNOUNCEMENT_LINK_MAX) };
}

export function resolveInternalAnnouncementRecipients(input: {
  actorUserId: string;
  scope: InternalAnnouncementScope;
  selectedUserIds: string[];
  tenantMemberIds: string[];
}): string[] {
  const members = new Set(input.tenantMemberIds.filter(Boolean));
  const pool =
    input.scope === "tenant"
      ? [...members]
      : input.selectedUserIds.filter((id) => members.has(id));
  const actor = input.actorUserId.trim();
  return [...new Set(pool.filter((id) => id && id !== actor))];
}

export function prepareInternalAnnouncement(input: {
  actorUserId: string;
  tenantMemberIds: string[];
  title: string;
  body?: string | null;
  link?: string | null;
  scope: InternalAnnouncementScope;
  selectedUserIds: string[];
}): { ok: true; value: PreparedInternalAnnouncement } | { ok: false; error: InternalAnnouncementError } {
  const title = input.title.trim().slice(0, INTERNAL_ANNOUNCEMENT_TITLE_MAX);
  if (!title) return { ok: false, error: "title_required" };

  const linkResult = sanitizeInternalAnnouncementLink(input.link);
  if (!linkResult.ok) return { ok: false, error: "invalid_link" };

  const bodyRaw = (input.body ?? "").trim();
  const body = bodyRaw ? bodyRaw.slice(0, INTERNAL_ANNOUNCEMENT_BODY_MAX) : null;

  const userIds = resolveInternalAnnouncementRecipients({
    actorUserId: input.actorUserId,
    scope: input.scope,
    selectedUserIds: input.selectedUserIds,
    tenantMemberIds: input.tenantMemberIds,
  });
  if (userIds.length === 0) return { ok: false, error: "recipients_required" };

  return {
    ok: true,
    value: {
      title,
      body,
      link: linkResult.link,
      userIds,
    },
  };
}
