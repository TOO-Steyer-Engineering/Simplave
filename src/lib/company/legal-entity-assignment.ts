/**
 * D12: Legal Entity Assignment Flow
 * Zentrale Zuweisungslogik für legal_entity_id in Projekten und Rechnungen.
 */

import { createClient } from "@/lib/database/server";

export type ProjectLegalEntityAssignmentInput = {
  tenantId: string;
  explicitLegalEntityId?: string | null;
};

export type ProjectLegalEntityAssignmentResult = {
  legalEntityId: string | null;
  source: "explicit" | "unset";
  warnings: string[];
};

export type InvoiceLegalEntityAssignmentInput = {
  tenantId: string;
  explicitLegalEntityId?: string | null;
  projectId?: string | null;
};

export type InvoiceLegalEntityAssignmentResult = {
  legalEntityId: string | null;
  source: "explicit" | "project" | "primary" | "none";
  warnings: string[];
};

const WARNING_KEYS = {
  invalidLegalEntityId: "company.legalEntityAssignment.warnings.invalidLegalEntityId",
  tenantForeignLegalEntityId: "company.legalEntityAssignment.warnings.tenantForeignLegalEntityId",
  noPrimaryLegalEntity: "company.legalEntityAssignment.warnings.noPrimaryLegalEntity",
  projectLegalEntityInvalid: "company.legalEntityAssignment.warnings.projectLegalEntityInvalid",
} as const;

const ERROR_KEYS = {
  invalidLegalEntityId: "company.legalEntityAssignment.errors.invalidLegalEntityId",
  tenantForeignLegalEntityId: "company.legalEntityAssignment.errors.tenantForeignLegalEntityId",
} as const;

export async function validateTenantLegalEntityId(
  tenantId: string,
  legalEntityId: string
): Promise<{ valid: boolean; error: string | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("hr_core_legal_entities")
    .select("id, tenant_id")
    .eq("id", legalEntityId)
    .maybeSingle();

  if (error || !data) {
    return { valid: false, error: ERROR_KEYS.invalidLegalEntityId };
  }

  if ((data.tenant_id as string) !== tenantId) {
    return { valid: false, error: ERROR_KEYS.tenantForeignLegalEntityId };
  }

  return { valid: true, error: null };
}

export async function resolveProjectLegalEntityAssignment(
  input: ProjectLegalEntityAssignmentInput
): Promise<ProjectLegalEntityAssignmentResult> {
  const { tenantId, explicitLegalEntityId } = input;

  if (!explicitLegalEntityId) {
    return { legalEntityId: null, source: "unset", warnings: [] };
  }

  const validation = await validateTenantLegalEntityId(tenantId, explicitLegalEntityId);
  if (!validation.valid) {
    throw new Error(validation.error ?? ERROR_KEYS.invalidLegalEntityId);
  }

  return { legalEntityId: explicitLegalEntityId, source: "explicit", warnings: [] };
}

export async function resolveInvoiceLegalEntityAssignment(
  input: InvoiceLegalEntityAssignmentInput
): Promise<InvoiceLegalEntityAssignmentResult> {
  const { tenantId, explicitLegalEntityId, projectId } = input;
  const warnings: string[] = [];

  if (explicitLegalEntityId) {
    const validation = await validateTenantLegalEntityId(tenantId, explicitLegalEntityId);
    if (!validation.valid) {
      throw new Error(validation.error ?? ERROR_KEYS.invalidLegalEntityId);
    }
    return { legalEntityId: explicitLegalEntityId, source: "explicit", warnings };
  }

  if (projectId) {
    const supabase = await createClient();
    const { data: project } = await supabase
      .from("projects")
      .select("legal_entity_id")
      .eq("id", projectId)
      .maybeSingle();

    const projLegalEntityId = (project?.legal_entity_id as string | null) ?? null;

    if (projLegalEntityId) {
      const validation = await validateTenantLegalEntityId(tenantId, projLegalEntityId);
      if (validation.valid) {
        return { legalEntityId: projLegalEntityId, source: "project", warnings };
      }
      warnings.push(WARNING_KEYS.projectLegalEntityInvalid);
    }
  }

  const supabase = await createClient();
  const { data: primary } = await supabase
    .from("hr_core_legal_entities")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("is_primary", true)
    .maybeSingle();

  if (primary) {
    return { legalEntityId: primary.id as string, source: "primary", warnings };
  }

  warnings.push(WARNING_KEYS.noPrimaryLegalEntity);
  const { data: entities } = await supabase
    .from("hr_core_legal_entities")
    .select("id")
    .eq("tenant_id", tenantId)
    .limit(2);
  if (entities?.length === 1) {
    return { legalEntityId: entities[0]!.id as string, source: "primary", warnings: [] };
  }

  return { legalEntityId: null, source: "none", warnings };
}
