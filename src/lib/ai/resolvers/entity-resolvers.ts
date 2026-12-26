import type { SupabaseClient } from "@supabase/supabase-js";
import type { PickOption } from "../document-task-types";

const MAX_OPTIONS = 5;

export type EntityResolveResult =
  | { status: "resolved"; id: string; label: string }
  | { status: "ambiguous"; options: PickOption[] }
  | { status: "not_found" }
  | { status: "skipped" };

export async function resolveCustomerByName(
  supabase: SupabaseClient,
  tenantId: string,
  name: string
): Promise<EntityResolveResult> {
  return resolveNamedEntityByName(supabase, "finance", "customers", tenantId, name, mapCustomerOption);
}

/** Kanonische Debitoren-Kunden (public.finance_customers) — für offene Posten / Mahnungen. */
export async function resolveFinanceCustomerByName(
  supabase: SupabaseClient,
  tenantId: string,
  name: string,
): Promise<EntityResolveResult> {
  return resolveNamedEntityByName(
    supabase,
    "public",
    "finance_customers",
    tenantId,
    name,
    mapFinanceCustomerOption,
  );
}

export async function resolveCustomerById(
  supabase: SupabaseClient,
  customerId: string
): Promise<{ id: string; label: string } | null> {
  const { data } = await supabase
    .schema("finance")
    .from("customers")
    .select("id, name")
    .eq("id", customerId)
    .maybeSingle();
  if (!data) return null;
  return { id: data.id as string, label: data.name as string };
}

export async function resolveFinanceCustomerById(
  supabase: SupabaseClient,
  tenantId: string,
  customerId: string,
): Promise<{ id: string; label: string } | null> {
  const { data } = await supabase
    .from("finance_customers")
    .select("id, name")
    .eq("tenant_id", tenantId)
    .eq("id", customerId)
    .maybeSingle();
  if (!data) return null;
  return { id: data.id as string, label: data.name as string };
}

async function resolveNamedEntityByName(
  supabase: SupabaseClient,
  schema: "finance" | "public",
  table: string,
  tenantId: string,
  name: string,
  mapOption: (row: { id: unknown; name: unknown; customer_number?: unknown }) => PickOption,
): Promise<EntityResolveResult> {
  const query = name.trim();
  if (!query) return { status: "skipped" };

  const base =
    schema === "finance"
      ? supabase.schema("finance").from(table)
      : supabase.from(table);

  const { data, error } = await base
    .select("id, name, customer_number")
    .eq("tenant_id", tenantId)
    .ilike("name", `%${escapeIlike(query)}%`)
    .order("name", { ascending: true })
    .limit(MAX_OPTIONS + 1);

  if (error || !data?.length) return { status: "not_found" };
  if (data.length === 1) {
    const row = data[0]!;
    return { status: "resolved", id: row.id as string, label: row.name as string };
  }
  const exact = data.find((r) => String(r.name).toLowerCase() === query.toLowerCase());
  if (exact) {
    return { status: "resolved", id: exact.id as string, label: exact.name as string };
  }
  if (data.length > MAX_OPTIONS) {
    return {
      status: "ambiguous",
      options: data.slice(0, MAX_OPTIONS).map(mapOption),
    };
  }
  return {
    status: "ambiguous",
    options: data.map(mapOption),
  };
}

export async function resolveOfferByNumber(
  supabase: SupabaseClient,
  tenantId: string,
  customerId: string | undefined,
  numberOrHint: string
): Promise<EntityResolveResult> {
  const query = numberOrHint.trim();
  if (!query) return { status: "skipped" };

  let q = supabase
    .schema("finance")
    .from("offers")
    .select("id, offer_number, customer_id")
    .eq("tenant_id", tenantId)
    .ilike("offer_number", `%${escapeIlike(query)}%`)
    .order("created_at", { ascending: false })
    .limit(MAX_OPTIONS + 1);

  if (customerId) q = q.eq("customer_id", customerId);

  const { data, error } = await q;
  if (error || !data?.length) return { status: "not_found" };
  if (data.length === 1) {
    const row = data[0]!;
    return { status: "resolved", id: row.id as string, label: row.offer_number as string };
  }
  return {
    status: "ambiguous",
    options: data.slice(0, MAX_OPTIONS).map((row) => ({
      id: row.id as string,
      label: row.offer_number as string,
    })),
  };
}

export async function resolveInvoiceByNumber(
  supabase: SupabaseClient,
  tenantId: string,
  customerId: string | undefined,
  numberOrHint: string
): Promise<EntityResolveResult> {
  const query = numberOrHint.trim();
  if (!query) return { status: "skipped" };

  // Kanonische UI-Quelle — dieselbe Tabelle wie die Rechnungsdetailseite.
  let q = supabase
    .from("finance_invoices")
    .select("id, invoice_number, customer_id")
    .eq("tenant_id", tenantId)
    .ilike("invoice_number", `%${escapeIlike(query)}%`)
    .order("created_at", { ascending: false })
    .limit(MAX_OPTIONS + 1);

  if (customerId) q = q.eq("customer_id", customerId);

  const { data, error } = await q;
  if (error || !data?.length) return { status: "not_found" };
  if (data.length === 1) {
    const row = data[0]!;
    return { status: "resolved", id: row.id as string, label: row.invoice_number as string };
  }
  return {
    status: "ambiguous",
    options: data.slice(0, MAX_OPTIONS).map((row) => ({
      id: row.id as string,
      label: row.invoice_number as string,
    })),
  };
}

export async function resolveProjectByName(
  supabase: SupabaseClient,
  tenantId: string,
  name: string
): Promise<EntityResolveResult> {
  const query = name.trim();
  if (!query) return { status: "skipped" };

  const { data, error } = await supabase
    .from("projects")
    .select("id, name, project_number")
    .eq("tenant_id", tenantId)
    .ilike("name", `%${escapeIlike(query)}%`)
    .order("name", { ascending: true })
    .limit(MAX_OPTIONS + 1);

  if (error || !data?.length) return { status: "not_found" };
  if (data.length === 1) {
    const row = data[0]!;
    return { status: "resolved", id: row.id as string, label: row.name as string };
  }
  return {
    status: "ambiguous",
    options: data.slice(0, MAX_OPTIONS).map((row) => ({
      id: row.id as string,
      label: String(row.project_number ? `${row.name} (${row.project_number})` : row.name),
    })),
  };
}

export async function resolveLeadByName(
  supabase: SupabaseClient,
  query: string,
): Promise<EntityResolveResult> {
  const name = query.trim();
  if (!name) return { status: "skipped" };
  const { data, error } = await supabase
    .schema("crm")
    .from("leads")
    .select("id, company, contact_name")
    .or(`company.ilike.%${escapeIlike(name)}%,contact_name.ilike.%${escapeIlike(name)}%`)
    .order("updated_at", { ascending: false })
    .limit(MAX_OPTIONS + 1);
  if (error || !data?.length) return { status: "not_found" };
  if (data.length === 1) {
    const row = data[0] as { id: string; company: string | null; contact_name: string | null };
    return { status: "resolved", id: row.id, label: row.company ?? row.contact_name ?? row.id };
  }
  return {
    status: "ambiguous",
    options: data.slice(0, MAX_OPTIONS).map((row) => {
      const r = row as { id: string; company: string | null; contact_name: string | null };
      return { id: r.id, label: r.company ?? r.contact_name ?? r.id };
    }),
  };
}

export async function resolveDocumentByTitle(
  supabase: SupabaseClient,
  query: string,
): Promise<EntityResolveResult> {
  const title = query.trim();
  if (!title) return { status: "skipped" };
  const { data, error } = await supabase
    .schema("core")
    .from("documents")
    .select("id, title")
    .ilike("title", `%${escapeIlike(title)}%`)
    .order("created_at", { ascending: false })
    .limit(MAX_OPTIONS + 1);
  if (error || !data?.length) return { status: "not_found" };
  if (data.length === 1) {
    const row = data[0] as { id: string; title: string | null };
    return { status: "resolved", id: row.id, label: row.title?.trim() || row.id };
  }
  return {
    status: "ambiguous",
    options: data.slice(0, MAX_OPTIONS).map((row) => {
      const r = row as { id: string; title: string | null };
      return { id: r.id, label: r.title?.trim() || r.id };
    }),
  };
}

export async function resolveNoteByTitle(
  supabase: SupabaseClient,
  query: string,
): Promise<EntityResolveResult> {
  const title = query.trim();
  if (!title) return { status: "skipped" };
  const { data, error } = await supabase
    .schema("notes")
    .from("notes")
    .select("id, title")
    .ilike("title", `%${escapeIlike(title)}%`)
    .order("updated_at", { ascending: false })
    .limit(MAX_OPTIONS + 1);
  if (error || !data?.length) return { status: "not_found" };
  if (data.length === 1) {
    const row = data[0] as { id: string; title: string | null };
    return { status: "resolved", id: row.id, label: row.title?.trim() || row.id };
  }
  return {
    status: "ambiguous",
    options: data.slice(0, MAX_OPTIONS).map((row) => {
      const r = row as { id: string; title: string | null };
      return { id: r.id, label: r.title?.trim() || r.id };
    }),
  };
}

function mapCustomerOption(row: { id: unknown; name: unknown; customer_number?: unknown }): PickOption {
  const name = String(row.name);
  const num = row.customer_number ? String(row.customer_number) : "";
  return {
    id: row.id as string,
    label: name,
    meta: num || undefined,
  };
}

function mapFinanceCustomerOption(row: {
  id: unknown;
  name: unknown;
  customer_number?: unknown;
}): PickOption {
  return mapCustomerOption(row);
}

function escapeIlike(value: string): string {
  return value.replace(/[%_\\]/g, "\\$&");
}
