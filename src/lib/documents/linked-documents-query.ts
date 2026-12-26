import type { SupabaseClient } from "@supabase/supabase-js";
import { hasAnyPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import type { DocumentReferenceEntityType } from "@/lib/documents/platform-phase2";
import { isDocumentReferenceEntityType } from "@/lib/documents/platform-phase2";

export type LinkedDocumentMatchVia = "primary" | "secondary" | "both";

/** Minimales Listen-Contract für schreibgeschützte Entitäts-Sichten (Phase 3). */
export type LinkedDocumentListRow = {
  id: string;
  title: string;
  status: string;
  primary_entity_type: string;
  primary_entity_id: string | null;
  confidentiality: string;
  created_at: string;
  updated_at: string;
  matchVia: LinkedDocumentMatchVia;
};

type DocumentSelectRow = {
  id: string;
  title: string;
  status: string;
  primary_entity_type: string;
  primary_entity_id: string | null;
  confidentiality: string;
  created_at: string;
  updated_at: string;
};

/**
 * Primär- und Sekundärkandidaten zusammenführen: keine doppelten Zeilen pro Dokument-ID.
 * Bei Treffer auf beiden Pfaden: `matchVia: "both"`. Sortierung: `updated_at` absteigend.
 */
export function mergePrimaryAndSecondaryDocumentRows(
  primary: DocumentSelectRow[],
  secondary: DocumentSelectRow[]
): LinkedDocumentListRow[] {
  const map = new Map<string, LinkedDocumentListRow>();

  for (const r of primary) {
    map.set(r.id, {
      id: r.id,
      title: r.title,
      status: r.status,
      primary_entity_type: r.primary_entity_type,
      primary_entity_id: r.primary_entity_id,
      confidentiality: r.confidentiality,
      created_at: r.created_at,
      updated_at: r.updated_at,
      matchVia: "primary",
    });
  }

  for (const r of secondary) {
    const existing = map.get(r.id);
    if (existing) {
      existing.matchVia = "both";
    } else {
      map.set(r.id, {
        id: r.id,
        title: r.title,
        status: r.status,
        primary_entity_type: r.primary_entity_type,
        primary_entity_id: r.primary_entity_id,
        confidentiality: r.confidentiality,
        created_at: r.created_at,
        updated_at: r.updated_at,
        matchVia: "secondary",
      });
    }
  }

  return [...map.values()].sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
  );
}

export type FetchLinkedDocumentsResult =
  | { ok: true; rows: LinkedDocumentListRow[] }
  | { ok: false; reason: "no_permission" | "invalid_anchor" };

/** Props für `LinkedDocumentsReadOnlySection` aus Fetch-Ergebnis ableiten (ohne JSX in der Lib). */
export function resolveLinkedReadSectionState(
  result: FetchLinkedDocumentsResult,
  hubPrefillHref: string
): {
  access: "list" | "empty" | "no_permission" | "invalid_anchor";
  rows: LinkedDocumentListRow[];
  hubPrefillHref: string;
  showHubCta: boolean;
} {
  if (!result.ok && result.reason === "no_permission") {
    return { access: "no_permission", rows: [], hubPrefillHref, showHubCta: false };
  }
  if (!result.ok) {
    return { access: "invalid_anchor", rows: [], hubPrefillHref, showHubCta: false };
  }
  return {
    access: result.rows.length > 0 ? "list" : "empty",
    rows: result.rows,
    hubPrefillHref,
    showHubCta: true,
  };
}

/**
 * Liest verknüpfte Plattform-Dokumente für eine Entität (Primärkontext und/oder Sekundärlinks).
 * Nutzt bestehende RLS (documents.platform.read); keine Auth-Umgehung.
 */
export async function fetchLinkedDocumentsForEntity(
  supabase: SupabaseClient,
  tenantId: string,
  entityType: string,
  entityId: string
): Promise<FetchLinkedDocumentsResult> {
  if (!tenantId || !entityId || !isDocumentReferenceEntityType(entityType)) {
    return { ok: false, reason: "invalid_anchor" };
  }

  const et = entityType as DocumentReferenceEntityType;

  const canRead = await hasAnyPermission(supabase, [
    PERMISSION_KEYS.DOCUMENTS_PLATFORM_READ,
    PERMISSION_KEYS.DOCUMENTS_PLATFORM_MANAGE,
  ]);
  if (!canRead) {
    return { ok: false, reason: "no_permission" };
  }

  const primaryPromise = supabase
    .schema("core")
    .from("documents")
    .select("id, title, status, primary_entity_type, primary_entity_id, confidentiality, created_at, updated_at")
    .eq("tenant_id", tenantId)
    .eq("primary_entity_type", et)
    .eq("primary_entity_id", entityId)
    .order("updated_at", { ascending: false });

  const linksPromise = supabase
    .schema("core")
    .from("document_secondary_links")
    .select("document_id")
    .eq("tenant_id", tenantId)
    .eq("referenced_entity_type", et)
    .eq("referenced_entity_id", entityId);

  const [{ data: primaryDocs, error: e1 }, { data: linkRows, error: e2 }] = await Promise.all([
    primaryPromise,
    linksPromise,
  ]);

  if (e1 || e2) {
    return { ok: true, rows: [] };
  }

  const primary = (primaryDocs ?? []) as DocumentSelectRow[];
  const linkIds = [...new Set((linkRows ?? []).map((l) => l.document_id).filter(Boolean))] as string[];

  let secondary: DocumentSelectRow[] = [];
  if (linkIds.length > 0) {
    const { data: secDocs, error: e3 } = await supabase
      .schema("core")
      .from("documents")
      .select("id, title, status, primary_entity_type, primary_entity_id, confidentiality, created_at, updated_at")
      .eq("tenant_id", tenantId)
      .in("id", linkIds);
    if (!e3 && secDocs) {
      secondary = secDocs as DocumentSelectRow[];
    }
  }

  return { ok: true, rows: mergePrimaryAndSecondaryDocumentRows(primary, secondary) };
}
