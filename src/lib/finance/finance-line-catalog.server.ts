import { createClient } from "@/lib/database/server";
import { requireFinanceRead, requireFinanceWrite } from "@/lib/permissions/requirePermission";
import {
  normalizeCatalogLabel,
  type LineCatalogKind,
} from "@/lib/finance/finance-line-catalog";

async function catalogClient(mode: "read" | "write") {
  const supabase = await createClient();
  if (mode === "write") {
    await requireFinanceWrite(supabase, "/dashboard?error=forbidden");
  } else {
    await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("unauthorized");
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).single();
  if (!profile?.tenant_id) throw new Error("no_tenant");
  return { supabase, tenantId: profile.tenant_id as string };
}

export async function rememberLineCatalogLabel(
  supabase: Awaited<ReturnType<typeof catalogClient>>["supabase"],
  tenantId: string,
  kind: LineCatalogKind,
  label: string,
): Promise<void> {
  const normalized = normalizeCatalogLabel(label);
  if (!normalized) return;
  const { error } = await supabase.schema("finance").from("document_line_catalogs").insert({
    tenant_id: tenantId,
    kind,
    label: normalized,
  });
  if (error && error.code !== "23505") {
    throw new Error(error.message);
  }
}

export async function listDocumentLineCatalog(): Promise<{
  units: string[];
  descriptions: string[];
  subjects: string[];
}> {
  const { supabase, tenantId } = await catalogClient("read");
  const { data, error } = await supabase
    .schema("finance")
    .from("document_line_catalogs")
    .select("kind, label")
    .eq("tenant_id", tenantId)
    .order("label");
  if (error) throw new Error(error.message);
  const units: string[] = [];
  const descriptions: string[] = [];
  const subjects: string[] = [];
  for (const row of data ?? []) {
    if (row.kind === "unit") units.push(String(row.label));
    if (row.kind === "description") descriptions.push(String(row.label));
    if (row.kind === "subject") subjects.push(String(row.label));
  }
  return { units, descriptions, subjects };
}

export async function rememberDocumentLineCatalog(
  kind: LineCatalogKind,
  label: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { supabase, tenantId } = await catalogClient("write");
    await rememberLineCatalogLabel(supabase, tenantId, kind, label);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "remember_failed" };
  }
}

export async function forgetDocumentLineCatalog(
  kind: LineCatalogKind,
  label: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { supabase, tenantId } = await catalogClient("write");
    const normalized = normalizeCatalogLabel(label);
    if (!normalized) return { ok: true };
    const { error } = await supabase
      .schema("finance")
      .from("document_line_catalogs")
      .delete()
      .eq("tenant_id", tenantId)
      .eq("kind", kind)
      .eq("label_norm", normalized.toLowerCase());
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "forget_failed" };
  }
}
