import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { loadEntityLinks, loadMailFolders, loadMailTags, loadMessageDetail } from "@/lib/mail/queries";

import type { MailFileCatalog } from "./file-suggest";

const SEARCH_ENTITY_TYPES = ["customer", "supplier", "project"] as const;

function linkTargetKey(entityType: string, entityId: string): string {
  return `${entityType}\0${entityId}`;
}

export async function loadFileSuggestCatalog(
  supabase: SupabaseClient,
  messageId: string,
  tenantId: string,
): Promise<MailFileCatalog | null> {
  const message = await loadMessageDetail(supabase, messageId);
  if (!message) return null;

  const [allFolders, tags, existingLinks] = await Promise.all([
    loadMailFolders(supabase),
    loadMailTags(supabase, tenantId),
    loadEntityLinks(supabase, messageId),
  ]);

  const folders = allFolders
    .filter((folder) => folder.account_id === message.account_id)
    .map((folder) => ({ id: folder.id, name: folder.name, role: folder.role }));

  if (folders.length === 0) return null;

  const linkMap = new Map<string, MailFileCatalog["linkTargets"][number]>();
  const addTarget = (entityType: string, entityId: string, label: string) => {
    const key = linkTargetKey(entityType, entityId);
    if (!linkMap.has(key)) {
      linkMap.set(key, { entityType, entityId, label });
    }
  };

  for (const link of existingLinks) {
    addTarget(
      link.entity_type,
      link.entity_id,
      link.entity_label?.trim() || link.entity_id,
    );
  }

  const query = message.from_address?.trim() ?? "";
  if (query) {
    const searchResults = await Promise.all(
      SEARCH_ENTITY_TYPES.map((entityType) =>
        supabase.schema("mail").rpc("search_link_targets_as", {
          p_tenant_id: tenantId,
          p_entity_type: entityType,
          p_query: query,
          p_limit: 5,
        }),
      ),
    );

    for (let i = 0; i < SEARCH_ENTITY_TYPES.length; i++) {
      const entityType = SEARCH_ENTITY_TYPES[i];
      const rows =
        (searchResults[i].data as Array<{ entity_id: string; label: string }> | null) ?? [];
      for (const row of rows) {
        if (!row?.entity_id) continue;
        addTarget(entityType, String(row.entity_id), row.label?.trim() || String(row.entity_id));
      }
    }
  }

  return {
    folders,
    tagNames: tags.map((tag) => tag.name),
    linkTargets: [...linkMap.values()],
  };
}
