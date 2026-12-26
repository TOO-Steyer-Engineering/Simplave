"use server";

import { createClient } from "@/lib/database/server";
import {
  buildCrossModuleIntegrationSummary,
  detectCrossModuleGaps,
} from "@/lib/documents/document-operations-cross-module-engine";
import {
  mapToWorkspaceContextCard,
  mapToCrossModuleLinkRow,
  mapToFallbackBanner,
} from "@/lib/documents/document-operations-cross-module-view-model";
import type { OperationCrossModuleLink } from "@/lib/documents/document-operations-cross-module-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

export async function createOperationCrossModuleLink(input: {
  documentId?: string;
  operationId?: string;
  linkType: string;
  externalReferenceId: string;
  externalReferenceCode?: string;
  summaryPayload?: Record<string, unknown>;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .schema("finance")
    .from("operation_cross_module_links")
    .insert({
      tenant_id: tenantId,
      document_id: input.documentId ?? null,
      operation_id: input.operationId ?? null,
      link_type: input.linkType,
      external_reference_id: input.externalReferenceId,
      external_reference_code: input.externalReferenceCode ?? null,
      status: "active",
      summary_payload: input.summaryPayload ?? {},
      created_by: user?.user?.id ?? null,
    })
    .select("id")
    .single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updateOperationCrossModuleLink(
  id: string,
  input: Partial<{ summaryPayload: Record<string, unknown>; status: string }>
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase
    .schema("finance")
    .from("operation_cross_module_links")
    .update({
      ...(input.summaryPayload != null && { summary_payload: input.summaryPayload }),
      ...(input.status != null && { status: input.status }),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archiveOperationCrossModuleLink(id: string): Promise<{ success: boolean; error?: string }> {
  return updateOperationCrossModuleLink(id, { status: "archived" });
}

export async function loadOperationCrossModuleSummary() {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { links: [], summary: null, contextCard: null, fallbackBanner: null };

  const { data } = await supabase
    .schema("finance")
    .from("operation_cross_module_links")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("status", "active");

  const links = (data ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    documentId: r.document_id,
    operationId: r.operation_id,
    linkType: r.link_type,
    externalReferenceId: r.external_reference_id,
    externalReferenceCode: r.external_reference_code,
    status: r.status,
    summaryPayload: (r.summary_payload as Record<string, unknown>) ?? {},
    createdBy: r.created_by,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  })) as OperationCrossModuleLink[];

  const summary = buildCrossModuleIntegrationSummary(links);
  const contextCard = mapToWorkspaceContextCard(summary);
  const fallbackBanner = mapToFallbackBanner(summary);

  return { links, summary, contextCard, fallbackBanner };
}

export async function loadOperationCrossModuleLinks() {
  const { links } = await loadOperationCrossModuleSummary();
  const linkRows = links.map(mapToCrossModuleLinkRow);
  return { links, linkRows };
}
