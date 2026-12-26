"use server";

import {
  prepareInternalAnnouncement,
  type InternalAnnouncementScope,
} from "@/lib/notifications/internal-announcement";
import {
  loadInternalAnnouncementMembers,
  requireInternalAnnouncementSender,
} from "@/lib/notifications/internal-announcement.server";
import { notifyInternalAnnouncement } from "@/lib/notifications/notify-internal-announcement";
import type { InternalAnnouncementMember } from "@/lib/notifications/internal-announcement.server";

export type SendInternalAnnouncementInput = {
  title: string;
  body?: string | null;
  link?: string | null;
  scope: InternalAnnouncementScope;
  selectedUserIds: string[];
};

export type SendInternalAnnouncementResult =
  | { ok: true; sentCount: number }
  | {
      ok: false;
      error:
        | "auth"
        | "no_tenant"
        | "forbidden"
        | "title_required"
        | "recipients_required"
        | "invalid_link"
        | "failed";
    };

export async function listInternalAnnouncementMembers(): Promise<
  { ok: true; members: InternalAnnouncementMember[] } | { ok: false; error: "auth" | "no_tenant" | "forbidden" }
> {
  const ctx = await requireInternalAnnouncementSender();
  if (!ctx.ok) return ctx;
  return {
    ok: true,
    members: await loadInternalAnnouncementMembers(ctx.supabase, ctx.tenantId, ctx.user.id),
  };
}

export async function sendInternalAnnouncement(
  input: SendInternalAnnouncementInput,
): Promise<SendInternalAnnouncementResult> {
  const ctx = await requireInternalAnnouncementSender();
  if (!ctx.ok) return ctx;

  const members = await loadInternalAnnouncementMembers(ctx.supabase, ctx.tenantId, ctx.user.id);
  const prepared = prepareInternalAnnouncement({
    actorUserId: ctx.user.id,
    tenantMemberIds: [
      ctx.user.id,
      ...members.map((member) => member.userId),
    ],
    title: input.title,
    body: input.body,
    link: input.link,
    scope: input.scope === "tenant" ? "tenant" : "selected",
    selectedUserIds: Array.isArray(input.selectedUserIds) ? input.selectedUserIds : [],
  });
  if (!prepared.ok) return prepared;

  try {
    const sentCount = await notifyInternalAnnouncement({
      tenantId: ctx.tenantId,
      userIds: prepared.value.userIds,
      title: prepared.value.title,
      body: prepared.value.body,
      link: prepared.value.link,
      announcementId: crypto.randomUUID(),
    });
    if (sentCount === 0) return { ok: false, error: "failed" };
    return { ok: true, sentCount };
  } catch {
    return { ok: false, error: "failed" };
  }
}
