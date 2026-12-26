import type { SupabaseClient } from "@supabase/supabase-js";

/** Sekundärverweise + Primärkontext (Phase 2, repo-gestütztes Minimum). */
export const DOCUMENT_REFERENCE_ENTITY_TYPES = [
  "invoice",
  "offer",
  "order",
  "project",
  "employee",
  "vendor",
  "customer",
  "legal_entity",
  "site",
] as const;

export type DocumentReferenceEntityType = (typeof DOCUMENT_REFERENCE_ENTITY_TYPES)[number];

export function isDocumentReferenceEntityType(s: string): s is DocumentReferenceEntityType {
  return (DOCUMENT_REFERENCE_ENTITY_TYPES as readonly string[]).includes(s);
}

export function isPrimaryEntityType(s: string): boolean {
  return s === "none" || isDocumentReferenceEntityType(s);
}

/**
 * Prüft, ob die referenzierte Entität im Mandanten existiert und (best effort) lesbar ist.
 * Finance-Entitäten schlagen fehl, wenn RLS/Finance-Rechte den Lesezugriff verwehren — dann ok: false.
 */
export async function verifyReferencedEntityExists(
  supabase: SupabaseClient,
  tenantId: string,
  entityType: DocumentReferenceEntityType,
  entityId: string
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!entityId) return { ok: false, reason: "missing_id" };

  switch (entityType) {
    case "project": {
      const { data, error } = await supabase
        .from("projects")
        .select("id")
        .eq("id", entityId)
        .eq("tenant_id", tenantId)
        .maybeSingle();
      if (error || !data) return { ok: false, reason: "project_not_found_or_invisible" };
      return { ok: true };
    }
    case "employee": {
      const { data, error } = await supabase
        .from("hr_core_employees")
        .select("id")
        .eq("id", entityId)
        .eq("tenant_id", tenantId)
        .maybeSingle();
      if (error || !data) return { ok: false, reason: "employee_not_found_or_invisible" };
      return { ok: true };
    }
    case "site": {
      const { data, error } = await supabase
        .schema("core")
        .from("sites")
        .select("id")
        .eq("id", entityId)
        .eq("tenant_id", tenantId)
        .maybeSingle();
      if (error || !data) return { ok: false, reason: "site_not_found_or_invisible" };
      return { ok: true };
    }
    case "legal_entity": {
      const { data, error } = await supabase
        .from("hr_core_legal_entities")
        .select("id")
        .eq("id", entityId)
        .eq("tenant_id", tenantId)
        .maybeSingle();
      if (error || !data) return { ok: false, reason: "legal_entity_not_found_or_invisible" };
      return { ok: true };
    }
    case "customer": {
      const { data, error } = await supabase
        .from("finance_customers")
        .select("id")
        .eq("id", entityId)
        .eq("tenant_id", tenantId)
        .maybeSingle();
      if (error || !data) return { ok: false, reason: "customer_not_found_or_invisible" };
      return { ok: true };
    }
    case "invoice": {
      const { data, error } = await supabase
        .from("finance_invoices")
        .select("id")
        .eq("id", entityId)
        .eq("tenant_id", tenantId)
        .maybeSingle();
      if (error || !data) return { ok: false, reason: "invoice_not_found_or_invisible" };
      return { ok: true };
    }
    case "offer": {
      const { data, error } = await supabase
        .schema("finance")
        .from("offers")
        .select("id")
        .eq("id", entityId)
        .eq("tenant_id", tenantId)
        .maybeSingle();
      if (error || !data) return { ok: false, reason: "offer_not_found_or_invisible" };
      return { ok: true };
    }
    case "order": {
      const { data, error } = await supabase
        .schema("finance")
        .from("orders")
        .select("id")
        .eq("id", entityId)
        .eq("tenant_id", tenantId)
        .maybeSingle();
      if (error || !data) return { ok: false, reason: "order_not_found_or_invisible" };
      return { ok: true };
    }
    case "vendor": {
      const { data, error } = await supabase
        .schema("finance")
        .from("vendors")
        .select("id")
        .eq("id", entityId)
        .eq("tenant_id", tenantId)
        .maybeSingle();
      if (error || !data) return { ok: false, reason: "vendor_not_found_or_invisible" };
      return { ok: true };
    }
    default:
      return { ok: false, reason: "unsupported_type" };
  }
}

/** Verhindert identische Sekundärverknüpfung wie Primärkontext (falls Primär gesetzt). */
export function secondaryLinkDuplicatesPrimary(
  primaryType: string | null,
  primaryId: string | null,
  secondaryType: DocumentReferenceEntityType,
  secondaryId: string
): boolean {
  if (!primaryType || primaryType === "none" || !primaryId) return false;
  return primaryType === secondaryType && primaryId === secondaryId;
}
