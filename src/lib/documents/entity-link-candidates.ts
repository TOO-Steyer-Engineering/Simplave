import type { SupabaseClient } from "@supabase/supabase-js";
import { isDocumentReferenceEntityType, type DocumentReferenceEntityType } from "@/lib/documents/platform-phase2";

/**
 * Liest wählbare Datensätze für Kontext-Verknüpfung (Documents Hub Detail).
 * Nutzt dieselben Tabellen/Filter wie verifyReferencedEntityExists — nur lesend, tenantgebunden.
 */
export async function fetchDocumentLinkCandidates(
  supabase: SupabaseClient,
  tenantId: string,
  entityType: DocumentReferenceEntityType
): Promise<{ id: string; label: string }[]> {
  const limit = 500;

  switch (entityType) {
    case "project": {
      const { data, error } = await supabase
        .from("projects")
        .select("id, code, name")
        .eq("tenant_id", tenantId)
        .order("name")
        .limit(limit);
      if (error || !data) return [];
      return data.map((r) => ({
        id: r.id as string,
        label: [r.code, r.name].filter(Boolean).join(" · ") || (r.id as string),
      }));
    }
    case "employee": {
      const { data, error } = await supabase
        .from("hr_core_employees")
        .select("id, first_name, last_name, employee_number")
        .eq("tenant_id", tenantId)
        .order("last_name")
        .limit(limit);
      if (error || !data) return [];
      return data.map((r) => {
        const parts = [r.employee_number, r.last_name, r.first_name].filter(Boolean);
        return { id: r.id as string, label: parts.join(" · ") || (r.id as string) };
      });
    }
    case "customer": {
      const { data, error } = await supabase
        .from("finance_customers")
        .select("id, name")
        .eq("tenant_id", tenantId)
        .order("name")
        .limit(limit);
      if (error || !data) return [];
      return data.map((r) => ({ id: r.id as string, label: (r.name as string) || (r.id as string) }));
    }
    case "legal_entity": {
      const { data, error } = await supabase
        .from("hr_core_legal_entities")
        .select("id, name")
        .eq("tenant_id", tenantId)
        .order("name")
        .limit(limit);
      if (error || !data) return [];
      return data.map((r) => ({ id: r.id as string, label: (r.name as string) || (r.id as string) }));
    }
    case "site": {
      const { data, error } = await supabase
        .schema("core")
        .from("sites")
        .select("id, code, name")
        .eq("tenant_id", tenantId)
        .order("code")
        .limit(limit);
      if (error || !data) return [];
      return data.map((r) => ({
        id: r.id as string,
        label: [r.code, r.name].filter(Boolean).join(" · ") || (r.id as string),
      }));
    }
    case "invoice": {
      const { data, error } = await supabase
        .from("finance_invoices")
        .select("id, invoice_number")
        .eq("tenant_id", tenantId)
        .order("issue_date", { ascending: false })
        .limit(limit);
      if (error || !data) return [];
      return data.map((r) => ({
        id: r.id as string,
        label: (r.invoice_number as string) || (r.id as string),
      }));
    }
    case "offer": {
      const { data, error } = await supabase
        .schema("finance")
        .from("offers")
        .select("id, offer_number")
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error || !data) return [];
      return data.map((r) => ({
        id: r.id as string,
        label: (r.offer_number as string) || (r.id as string),
      }));
    }
    case "order": {
      const { data, error } = await supabase
        .schema("finance")
        .from("orders")
        .select("id, order_number")
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error || !data) return [];
      return data.map((r) => ({
        id: r.id as string,
        label: (r.order_number as string) || (r.id as string),
      }));
    }
    case "vendor": {
      const { data, error } = await supabase
        .schema("finance")
        .from("vendors")
        .select("id, name, vendor_number")
        .eq("tenant_id", tenantId)
        .order("name")
        .limit(limit);
      if (error || !data) return [];
      return data.map((r) => ({
        id: r.id as string,
        label: [r.vendor_number, r.name].filter(Boolean).join(" · ") || (r.id as string),
      }));
    }
    default:
      return [];
  }
}

/** Einzelbeschriftung für Anzeige auf der Detailseite (ohne UUID als Hauptlabel). */
export async function fetchEntityDisplayLabel(
  supabase: SupabaseClient,
  tenantId: string,
  entityType: string,
  entityId: string
): Promise<string | null> {
  if (!entityId || !isDocumentReferenceEntityType(entityType)) return null;

  switch (entityType as DocumentReferenceEntityType) {
    case "project": {
      const { data } = await supabase
        .from("projects")
        .select("code, name")
        .eq("tenant_id", tenantId)
        .eq("id", entityId)
        .maybeSingle();
      if (!data) return null;
      return [data.code, data.name].filter(Boolean).join(" · ") || null;
    }
    case "employee": {
      const { data } = await supabase
        .from("hr_core_employees")
        .select("first_name, last_name, employee_number")
        .eq("tenant_id", tenantId)
        .eq("id", entityId)
        .maybeSingle();
      if (!data) return null;
      return [data.employee_number, data.last_name, data.first_name].filter(Boolean).join(" · ") || null;
    }
    case "customer": {
      const { data } = await supabase
        .from("finance_customers")
        .select("name")
        .eq("tenant_id", tenantId)
        .eq("id", entityId)
        .maybeSingle();
      return (data?.name as string) ?? null;
    }
    case "legal_entity": {
      const { data } = await supabase
        .from("hr_core_legal_entities")
        .select("name")
        .eq("tenant_id", tenantId)
        .eq("id", entityId)
        .maybeSingle();
      return (data?.name as string) ?? null;
    }
    case "site": {
      const { data } = await supabase
        .schema("core")
        .from("sites")
        .select("code, name")
        .eq("tenant_id", tenantId)
        .eq("id", entityId)
        .maybeSingle();
      if (!data) return null;
      return [data.code, data.name].filter(Boolean).join(" · ") || null;
    }
    case "invoice": {
      const { data } = await supabase
        .from("finance_invoices")
        .select("invoice_number")
        .eq("tenant_id", tenantId)
        .eq("id", entityId)
        .maybeSingle();
      return (data?.invoice_number as string) ?? null;
    }
    case "offer": {
      const { data } = await supabase
        .schema("finance")
        .from("offers")
        .select("offer_number")
        .eq("tenant_id", tenantId)
        .eq("id", entityId)
        .maybeSingle();
      return (data?.offer_number as string) ?? null;
    }
    case "order": {
      const { data } = await supabase
        .schema("finance")
        .from("orders")
        .select("order_number")
        .eq("tenant_id", tenantId)
        .eq("id", entityId)
        .maybeSingle();
      return (data?.order_number as string) ?? null;
    }
    case "vendor": {
      const { data } = await supabase
        .schema("finance")
        .from("vendors")
        .select("name, vendor_number")
        .eq("tenant_id", tenantId)
        .eq("id", entityId)
        .maybeSingle();
      if (!data) return null;
      return [data.vendor_number, data.name].filter(Boolean).join(" · ") || null;
    }
    default:
      return null;
  }
}
