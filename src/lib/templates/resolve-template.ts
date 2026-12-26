/**
 * D15: Template Resolution with Legal Entity Support
 * Resolves template by explicit selection, legal_entity_specific match, or tenant_default.
 */

import { createClient } from "@/lib/database/server";

export type TemplateScope = "tenant_default" | "customer_override" | "legal_entity_specific";

export type TemplateResolutionInput = {
  tenantId: string;
  documentTypeId: string;
  explicitTemplateId?: string | null;
  legalEntityId?: string | null;
};

export type TemplateResolutionResult = {
  templateId: string;
  templateName: string;
  scope: TemplateScope;
  source: "explicit" | "legal_entity_specific" | "tenant_default";
  legalEntityId: string | null;
};

export async function resolveTemplate(
  input: TemplateResolutionInput
): Promise<TemplateResolutionResult | null> {
  const { tenantId, documentTypeId, explicitTemplateId, legalEntityId } = input;
  const supabase = await createClient();

  if (explicitTemplateId) {
    const { data } = await supabase
      .schema("templates_core")
      .from("template_definitions")
      .select("id, name, scope, legal_entity_id")
      .eq("id", explicitTemplateId)
      .eq("tenant_id", tenantId)
      .single();

    if (data) {
      return {
        templateId: data.id as string,
        templateName: (data.name as string) ?? "",
        scope: (data.scope as TemplateScope) ?? "tenant_default",
        source: "explicit",
        legalEntityId: (data.legal_entity_id as string | null) ?? null,
      };
    }
  }

  if (legalEntityId) {
    const { data } = await supabase
      .schema("templates_core")
      .from("template_definitions")
      .select("id, name, scope, legal_entity_id")
      .eq("tenant_id", tenantId)
      .eq("document_type_id", documentTypeId)
      .eq("scope", "legal_entity_specific")
      .eq("legal_entity_id", legalEntityId)
      .eq("status", "active")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data) {
      return {
        templateId: data.id as string,
        templateName: (data.name as string) ?? "",
        scope: "legal_entity_specific",
        source: "legal_entity_specific",
        legalEntityId: (data.legal_entity_id as string | null) ?? null,
      };
    }
  }

  const { data: defaultTpl } = await supabase
    .schema("templates_core")
    .from("template_definitions")
    .select("id, name, scope, legal_entity_id")
    .eq("tenant_id", tenantId)
    .eq("document_type_id", documentTypeId)
    .eq("scope", "tenant_default")
    .eq("status", "active")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (defaultTpl) {
    return {
      templateId: defaultTpl.id as string,
      templateName: (defaultTpl.name as string) ?? "",
      scope: "tenant_default",
      source: "tenant_default",
      legalEntityId: null,
    };
  }

  return null;
}
