import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  fetchDocumentLinkCandidates,
  fetchEntityDisplayLabel,
} from "@/lib/documents/entity-link-candidates";
import {
  isDocumentReferenceEntityType,
  verifyReferencedEntityExists,
  type DocumentReferenceEntityType,
} from "@/lib/documents/platform-phase2";
import type { NoteLinkEntityType } from "@/lib/notes/note-link-types";
import { getTenantTaskById, listTenantTasks } from "@/lib/tasks/tenant-tasks-service";

export async function verifyNoteLinkTargetExists(
  supabase: SupabaseClient,
  tenantId: string,
  entityType: NoteLinkEntityType,
  entityId: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!entityId) return { ok: false, reason: "missing_id" };

  if (entityType === "site_log") {
    return verifyReferencedEntityExists(supabase, tenantId, "project", entityId);
  }

  if (entityType === "mail_message") {
    const { data, error } = await supabase
      .schema("mail")
      .from("email_messages")
      .select("id")
      .eq("id", entityId)
      .maybeSingle();
    if (error || !data) return { ok: false, reason: "mail_message_not_found_or_invisible" };
    return { ok: true };
  }

  if (entityType === "task") {
    const task = await getTenantTaskById(supabase, tenantId, entityId);
    if (!task) return { ok: false, reason: "task_not_found_or_invisible" };
    return { ok: true };
  }

  if (entityType === "work_collection") {
    const { data, error } = await supabase
      .from("work_collections")
      .select("id")
      .eq("id", entityId)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (error || !data) return { ok: false, reason: "work_collection_not_found_or_invisible" };
    return { ok: true };
  }

  if (!isDocumentReferenceEntityType(entityType)) {
    return { ok: false, reason: "unsupported_type" };
  }
  return verifyReferencedEntityExists(
    supabase,
    tenantId,
    entityType as DocumentReferenceEntityType,
    entityId,
  );
}

export async function fetchNoteLinkCandidates(
  supabase: SupabaseClient,
  tenantId: string,
  entityType: NoteLinkEntityType,
  query?: string,
): Promise<{ id: string; label: string }[]> {
  const q = (query ?? "").trim().toLowerCase();

  if (entityType === "site_log") {
    const items = await fetchDocumentLinkCandidates(supabase, tenantId, "project");
    if (!q) return items.slice(0, 80);
    return items.filter((item) => item.label.toLowerCase().includes(q)).slice(0, 80);
  }

  if (entityType === "mail_message") {
    let req = supabase
      .schema("mail")
      .from("email_messages")
      .select("id, subject, from_address")
      .order("received_at", { ascending: false })
      .limit(80);
    if (q.length > 0) {
      req = req.or(`subject.ilike.%${q}%,from_address.ilike.%${q}%`);
    }
    const { data, error } = await req;
    if (error || !data) return [];
    return data.map((row) => ({
      id: row.id as string,
      label:
        [row.subject, row.from_address].filter(Boolean).join(" · ") || (row.id as string),
    }));
  }

  if (entityType === "task") {
    const tasks = await listTenantTasks(supabase, tenantId, { limit: 80 });
    const filtered = q
      ? tasks.filter((task) => task.title.toLowerCase().includes(q))
      : tasks;
    return filtered.slice(0, 80).map((task) => ({ id: task.id, label: task.title }));
  }

  if (entityType === "work_collection") {
    return [];
  }

  if (!isDocumentReferenceEntityType(entityType)) return [];
  const items = await fetchDocumentLinkCandidates(
    supabase,
    tenantId,
    entityType as DocumentReferenceEntityType,
  );
  if (!q) return items.slice(0, 80);
  return items.filter((item) => item.label.toLowerCase().includes(q)).slice(0, 80);
}

export async function fetchNoteLinkDisplayLabel(
  supabase: SupabaseClient,
  tenantId: string,
  entityType: NoteLinkEntityType,
  entityId: string,
): Promise<string | null> {
  if (entityType === "site_log") {
    return fetchEntityDisplayLabel(supabase, tenantId, "project", entityId);
  }

  if (entityType === "mail_message") {
    const { data } = await supabase
      .schema("mail")
      .from("email_messages")
      .select("subject, from_address")
      .eq("id", entityId)
      .maybeSingle();
    if (!data) return null;
    return [data.subject, data.from_address].filter(Boolean).join(" · ") || entityId;
  }

  if (entityType === "task") {
    const task = await getTenantTaskById(supabase, tenantId, entityId);
    return task?.title ?? null;
  }

  if (entityType === "work_collection") {
    const { data } = await supabase
      .from("work_collections")
      .select("name")
      .eq("id", entityId)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    return typeof data?.name === "string" ? data.name : null;
  }

  return fetchEntityDisplayLabel(supabase, tenantId, entityType, entityId);
}
