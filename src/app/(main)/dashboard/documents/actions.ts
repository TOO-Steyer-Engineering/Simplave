"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";
import {
  isDocumentReferenceEntityType,
  secondaryLinkDuplicatesPrimary,
  verifyReferencedEntityExists,
} from "@/lib/documents/platform-phase2";
import { getSessionTenantId } from "@/lib/server/sessionTenant";
import { fetchDocumentLinkCandidates } from "@/lib/documents/entity-link-candidates";
import type { HubBatchMetadataBatchRequestContract } from "@/lib/documents/documents-hub-attachment-batch-endpoint-contract";
import {
  runHubBatchMetadataRuntimeIntegration,
  type HubBatchMetadataIntegrationResult,
} from "@/lib/documents/documents-hub-attachment-batch-runtime-integration";

const BUCKET = "platform-documents";
const ALLOWED = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/markdown",
]);
const MAX = 10 * 1024 * 1024;

function revalidateDocumentPaths(documentId: string) {
  revalidatePath(Routes.documentsPlatform.root);
  revalidatePath(Routes.documentsPlatform.document(documentId));
}

/** Server action: gelistete Mandanten-Datensätze für geführte Kontext-Verknüpfung (Detail-Seite). */
export async function getDocumentLinkCandidates(entityType: string): Promise<
  { ok: true; items: { id: string; label: string }[] } | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  if (!(await hasPermission(supabase, PERMISSION_KEYS.DOCUMENTS_PLATFORM_MANAGE))) {
    return { ok: false, error: "forbidden" };
  }
  const tenantId = await getSessionTenantId();
  if (!tenantId) return { ok: false, error: "no_tenant" };
  if (!isDocumentReferenceEntityType(entityType)) return { ok: false, error: "invalid_entity_type" };
  const items = await fetchDocumentLinkCandidates(supabase, tenantId, entityType);
  return { ok: true, items };
}

async function assertModuleAllowsUpload(supabase: Awaited<ReturnType<typeof createClient>>) {
  const tenantId = await getSessionTenantId();
  if (!tenantId) return { ok: false as const, error: "no_tenant" };
  const { data: ts } = await supabase
    .from("tenant_settings")
    .select("documents_module_enabled, documents_ingress_manual_upload_enabled")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (!ts?.documents_module_enabled || !ts?.documents_ingress_manual_upload_enabled) {
    return { ok: false as const, error: "module_disabled" };
  }
  return { ok: true as const, tenantId };
}

export async function createPlatformDocumentWithUpload(formData: FormData): Promise<
  { ok: true; documentId: string; fileId: string } | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  if (!(await hasPermission(supabase, PERMISSION_KEYS.DOCUMENTS_PLATFORM_MANAGE))) {
    return { ok: false, error: "forbidden" };
  }
  const gate = await assertModuleAllowsUpload(supabase);
  if (!gate.ok) return { ok: false, error: gate.error };

  const title = String(formData.get("title") ?? "").trim();
  const file = formData.get("file") as File | null;
  if (!title) return { ok: false, error: "title_required" };
  if (!file || file.size === 0) return { ok: false, error: "file_required" };
  if (file.size > MAX) return { ok: false, error: "file_too_large" };
  if (!ALLOWED.has(file.type)) return { ok: false, error: "invalid_type" };

  const ptRaw = String(formData.get("primary_entity_type") ?? "").trim();
  const pidRaw = String(formData.get("primary_entity_id") ?? "").trim();
  let primaryType = "none";
  let primaryId: string | null = null;
  if (ptRaw && pidRaw && isDocumentReferenceEntityType(ptRaw)) {
    const v = await verifyReferencedEntityExists(supabase, gate.tenantId, ptRaw, pidRaw);
    if (v.ok) {
      primaryType = ptRaw;
      primaryId = pidRaw;
    }
  }

  const { data: docRow, error: docErr } = await supabase
    .schema("core")
    .from("documents")
    .insert({
      tenant_id: gate.tenantId,
      title,
      status: "draft",
      primary_entity_type: primaryType,
      primary_entity_id: primaryId,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (docErr || !docRow?.id) {
    return { ok: false, error: docErr?.message ?? "document_insert_failed" };
  }

  const docId = docRow.id as string;
  const safe = file.name.replace(/[^a-zA-Z0-9.-]/g, "_").slice(0, 80);
  const objectPath = `${gate.tenantId}/${docId}/${Date.now()}_${safe}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: upErr } = await supabase.storage.from(BUCKET).upload(objectPath, buffer, {
    contentType: file.type,
    upsert: false,
  });
  if (upErr) {
    await supabase.schema("core").from("documents").delete().eq("id", docId);
    return { ok: false, error: upErr.message };
  }

  const storagePath = `${BUCKET}/${objectPath}`;
  const { data: fileRow, error: fileErr } = await supabase
    .schema("core")
    .from("files")
    .insert({
      tenant_id: gate.tenantId,
      storage_path: storagePath,
      file_name: file.name,
      mime_type: file.type,
      size_bytes: file.size,
      uploaded_by: user.id,
    })
    .select("id")
    .single();

  if (fileErr || !fileRow?.id) {
    await supabase.storage.from(BUCKET).remove([objectPath]);
    await supabase.schema("core").from("documents").delete().eq("id", docId);
    return { ok: false, error: fileErr?.message ?? "file_row_failed" };
  }

  const { error: updErr } = await supabase
    .schema("core")
    .from("documents")
    .update({
      current_file_id: fileRow.id,
      status: "ingested",
      updated_at: new Date().toISOString(),
    })
    .eq("id", docId);

  if (updErr) return { ok: false, error: updErr.message };

  revalidateDocumentPaths(docId);
  return { ok: true, documentId: docId, fileId: fileRow.id as string };
}

export async function renamePlatformDocumentTitle(
  documentId: string,
  title: string,
  fileName?: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  if (!(await hasPermission(supabase, PERMISSION_KEYS.DOCUMENTS_PLATFORM_MANAGE))) {
    return { ok: false, error: "forbidden" };
  }
  const nextTitle = title.trim();
  if (!documentId || !nextTitle) return { ok: false, error: "title_required" };

  const { data: doc, error: loadErr } = await supabase
    .schema("core")
    .from("documents")
    .select("id, current_file_id")
    .eq("id", documentId)
    .maybeSingle();
  if (loadErr || !doc?.id) return { ok: false, error: loadErr?.message ?? "not_found" };

  const { error: updErr } = await supabase
    .schema("core")
    .from("documents")
    .update({ title: nextTitle, updated_at: new Date().toISOString() })
    .eq("id", documentId);
  if (updErr) return { ok: false, error: updErr.message };

  const nextFileName = fileName?.trim();
  if (nextFileName && doc.current_file_id) {
    await supabase.schema("core").from("files").update({ file_name: nextFileName }).eq("id", doc.current_file_id);
  }
  revalidateDocumentPaths(documentId);
  return { ok: true };
}

export async function setPlatformDocumentReview(documentId: string): Promise<
  { ok: true } | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  if (!(await hasPermission(supabase, PERMISSION_KEYS.DOCUMENTS_PLATFORM_MANAGE))) {
    return { ok: false, error: "forbidden" };
  }
  const { error } = await supabase
    .schema("core")
    .from("documents")
    .update({ status: "under_review", updated_at: new Date().toISOString() })
    .eq("id", documentId)
    .in("status", ["ingested", "draft"]);
  if (error) return { ok: false, error: error.message };
  revalidateDocumentPaths(documentId);
  return { ok: true };
}

export async function validatePlatformDocument(documentId: string): Promise<
  { ok: true } | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  if (!(await hasPermission(supabase, PERMISSION_KEYS.DOCUMENTS_PLATFORM_MANAGE))) {
    return { ok: false, error: "forbidden" };
  }
  const { error } = await supabase
    .schema("core")
    .from("documents")
    .update({
      status: "validated",
      validated_at: new Date().toISOString(),
      validated_by: user.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", documentId)
    .eq("status", "under_review");
  if (error) return { ok: false, error: error.message };
  revalidateDocumentPaths(documentId);
  return { ok: true };
}

export async function addDocumentSecondaryLink(
  documentId: string,
  referencedEntityType: string,
  referencedEntityId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  if (!(await hasPermission(supabase, PERMISSION_KEYS.DOCUMENTS_PLATFORM_MANAGE))) {
    return { ok: false, error: "forbidden" };
  }
  if (!isDocumentReferenceEntityType(referencedEntityType)) {
    return { ok: false, error: "invalid_entity_type" };
  }
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).single();
  const tenantId = profile?.tenant_id;
  if (!tenantId) return { ok: false, error: "no_tenant" };

  const { data: doc, error: docErr } = await supabase
    .schema("core")
    .from("documents")
    .select("id, tenant_id, primary_entity_type, primary_entity_id, status")
    .eq("id", documentId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (docErr || !doc) return { ok: false, error: "document_not_found" };

  const v = await verifyReferencedEntityExists(supabase, tenantId, referencedEntityType, referencedEntityId);
  if (!v.ok) return { ok: false, error: v.reason };

  if (
    secondaryLinkDuplicatesPrimary(
      doc.primary_entity_type as string,
      doc.primary_entity_id as string | null,
      referencedEntityType,
      referencedEntityId
    )
  ) {
    return { ok: false, error: "duplicate_primary" };
  }

  const { error } = await supabase.schema("core").from("document_secondary_links").insert({
    tenant_id: tenantId,
    document_id: documentId,
    referenced_entity_type: referencedEntityType,
    referenced_entity_id: referencedEntityId,
  });
  if (error) {
    if (error.code === "23505") return { ok: false, error: "duplicate_link" };
    return { ok: false, error: error.message };
  }
  revalidateDocumentPaths(documentId);
  return { ok: true };
}

export async function removeDocumentSecondaryLink(
  linkId: string,
  documentId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  if (!(await hasPermission(supabase, PERMISSION_KEYS.DOCUMENTS_PLATFORM_MANAGE))) {
    return { ok: false, error: "forbidden" };
  }
  const { error } = await supabase
    .schema("core")
    .from("document_secondary_links")
    .delete()
    .eq("id", linkId)
    .eq("document_id", documentId);
  if (error) return { ok: false, error: error.message };
  revalidateDocumentPaths(documentId);
  return { ok: true };
}

export async function setDocumentPrimaryContext(
  documentId: string,
  primaryEntityType: string,
  primaryEntityId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  if (!(await hasPermission(supabase, PERMISSION_KEYS.DOCUMENTS_PLATFORM_MANAGE))) {
    return { ok: false, error: "forbidden" };
  }
  if (!isDocumentReferenceEntityType(primaryEntityType)) {
    return { ok: false, error: "invalid_entity_type" };
  }
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).single();
  const tenantId = profile?.tenant_id;
  if (!tenantId) return { ok: false, error: "no_tenant" };

  const { data: doc, error: docErr } = await supabase
    .schema("core")
    .from("documents")
    .select("id, status, tenant_id")
    .eq("id", documentId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (docErr || !doc) return { ok: false, error: "document_not_found" };
  if (doc.status === "validated" || doc.status === "archived") {
    return { ok: false, error: "immutable_status" };
  }

  const v = await verifyReferencedEntityExists(supabase, tenantId, primaryEntityType, primaryEntityId);
  if (!v.ok) return { ok: false, error: v.reason };

  const { error } = await supabase
    .schema("core")
    .from("documents")
    .update({
      primary_entity_type: primaryEntityType,
      primary_entity_id: primaryEntityId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", documentId);
  if (error) return { ok: false, error: error.message };
  revalidateDocumentPaths(documentId);
  return { ok: true };
}

export async function upsertDocumentValidatedFact(
  documentId: string,
  fieldKey: string,
  valueJsonText: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  if (!(await hasPermission(supabase, PERMISSION_KEYS.DOCUMENTS_PLATFORM_MANAGE))) {
    return { ok: false, error: "forbidden" };
  }
  const key = fieldKey.trim();
  if (!key || key.length > 128) return { ok: false, error: "invalid_field_key" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(valueJsonText) as unknown;
  } catch {
    return { ok: false, error: "invalid_json" };
  }

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).single();
  const tenantId = profile?.tenant_id;
  if (!tenantId) return { ok: false, error: "no_tenant" };

  const { data: doc, error: docErr } = await supabase
    .schema("core")
    .from("documents")
    .select("id, status, tenant_id")
    .eq("id", documentId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (docErr || !doc) return { ok: false, error: "document_not_found" };
  if (doc.status !== "validated") return { ok: false, error: "document_not_validated" };

  const { data: existing } = await supabase
    .schema("core")
    .from("document_validated_facts")
    .select("id")
    .eq("document_id", documentId)
    .eq("field_key", key)
    .maybeSingle();

  const payload = {
    tenant_id: tenantId,
    document_id: documentId,
    field_key: key,
    value_json: parsed,
    validated_by: user.id,
    validated_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const { error } = existing?.id
    ? await supabase
        .schema("core")
        .from("document_validated_facts")
        .update({
          value_json: parsed,
          validated_by: user.id,
          validated_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
    : await supabase.schema("core").from("document_validated_facts").insert(payload);
  if (error) return { ok: false, error: error.message };
  revalidateDocumentPaths(documentId);
  return { ok: true };
}

/**
 * Erste serverseitige Integrationskante für Hub-Batch-Metadaten (Runtime-Fetch mit Gates).
 * Keine Hub-UI, keine Preview-/Viewer-Logik — nur typisiertes Ergebnis für spätere Aufrufer.
 */
export async function fetchHubBatchMetadataSlicesForAuthenticatedUser(
  request: HubBatchMetadataBatchRequestContract
): Promise<HubBatchMetadataIntegrationResult> {
  return runHubBatchMetadataRuntimeIntegration(request);
}
