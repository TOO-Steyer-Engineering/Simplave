import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { createServiceRoleClient } from "@/lib/database/server";
import { loadEntityLinks } from "@/lib/mail/queries";

import { FILE_SUGGEST_BLOCKED_ROLES, type MailFileSuggestProposal } from "./file-suggest";

async function enqueueMailMirrorJob(
  tenantId: string,
  accountId: string,
  jobType: string,
  payload: Record<string, unknown>,
): Promise<void> {
  const service = await createServiceRoleClient();
  await service.schema("mail").from("jobs").insert({
    tenant_id: tenantId,
    account_id: accountId,
    job_type: jobType,
    payload,
    priority: 50,
  });
}

export function mergeMailCategories(existing: string[], add: string[]): string[] {
  const result = [...existing];
  for (const tag of add) {
    if (!result.includes(tag)) result.push(tag);
  }
  return result;
}

function entityLinkKey(entityType: string, entityId: string): string {
  return `${entityType}\0${entityId}`;
}

export async function applyFileSuggestProposal(params: {
  supabase: SupabaseClient;
  tenantId: string;
  messageId: string;
  accountId: string;
  proposal: MailFileSuggestProposal;
  mode: "auto" | "accept";
  folderRoleById?: Map<string, string>;
}): Promise<void> {
  const { supabase, tenantId, messageId, accountId, proposal, mode, folderRoleById } = params;

  const { data: message } = await supabase
    .schema("mail")
    .from("email_messages")
    .select("id, folder_id, categories")
    .eq("id", messageId)
    .maybeSingle();
  if (!message) throw new Error("message not found");

  const update: Record<string, unknown> = {};
  let folderChanged = false;

  if (proposal.folderId) {
    let folderRole = folderRoleById?.get(proposal.folderId) ?? null;
    if (mode === "auto" && folderRole === null) {
      const { data: folder } = await supabase
        .schema("mail")
        .from("email_folders")
        .select("role")
        .eq("id", proposal.folderId)
        .maybeSingle();
      folderRole = folder?.role ?? null;
    }
    const blocked =
      mode === "auto" &&
      folderRole !== null &&
      (FILE_SUGGEST_BLOCKED_ROLES as readonly string[]).includes(folderRole);

    if (!blocked && proposal.folderId !== message.folder_id) {
      update.folder_id = proposal.folderId;
      folderChanged = true;
    }
  }

  if (proposal.tagNames.length > 0) {
    const existing = (message.categories as string[] | null) ?? [];
    const merged = mergeMailCategories(existing, proposal.tagNames);
    if (merged.length !== existing.length || merged.some((tag, i) => tag !== existing[i])) {
      update.categories = merged;
    }
  }

  if (Object.keys(update).length > 0) {
    const { error } = await supabase
      .schema("mail")
      .from("email_messages")
      .update(update)
      .eq("id", messageId);
    if (error) throw new Error(error.message);
  }

  if (folderChanged && proposal.folderId) {
    await enqueueMailMirrorJob(tenantId, accountId, "message.move", {
      messageId,
      targetFolderId: proposal.folderId,
    });
  }

  if (proposal.entityLinks.length === 0) return;

  const existingLinks = await loadEntityLinks(supabase, messageId);
  const activeKeys = new Set(
    existingLinks.map((link) => entityLinkKey(link.entity_type, link.entity_id)),
  );

  for (const link of proposal.entityLinks) {
    const key = entityLinkKey(link.entityType, link.entityId);
    if (activeKeys.has(key)) continue;

    const { error } = await supabase.schema("mail").rpc("link_message_as", {
      p_tenant_id: tenantId,
      p_message_id: messageId,
      p_entity_type: link.entityType,
      p_entity_id: link.entityId,
      p_link_role: "primary",
      p_secondary_entities: [],
    });
    if (error) throw new Error(error.message);
    activeKeys.add(key);
  }
}
