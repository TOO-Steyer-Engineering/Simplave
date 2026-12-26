import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import {
  hasPermission,
  PERMISSION_KEYS,
  requireDocumentsPlatformRead,
} from "@/lib/permissions/requirePermission";
import { TreePageHeader, TreePageMain, TreePageSection } from "@/components/layout/tree-page";
import { DocumentsPlatformClient } from "./DocumentsPlatformClient";
import {
  mapDocumentsHubRowsFromDb,
  type DocumentsHubRowFromDb,
} from "@/lib/documents/documents-hub-attachment-read-model";
import {
  hubCreatedAtRangeLowerBoundIso,
  hubCreatedAtRangeUpperBoundIso,
  parseDocumentsHubListFiltersFromSearchParams,
} from "@/lib/documents/documents-hub-filter-and-taxonomy-runtime-use";

export default async function DocumentsPlatformPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const prefillPrimaryType =
    typeof sp.prefillPrimaryType === "string" ? sp.prefillPrimaryType.trim() || null : null;
  const prefillPrimaryId =
    typeof sp.prefillPrimaryId === "string" ? sp.prefillPrimaryId.trim() || null : null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  await requireDocumentsPlatformRead(supabase, "/dashboard?error=forbidden");
  const { t } = await getServerTranslator();

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).single();
  const tenantId = profile?.tenant_id;
  if (!tenantId) redirect("/dashboard?error=forbidden");

  const { data: ts } = await supabase
    .from("tenant_settings")
    .select("documents_module_enabled")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (!ts?.documents_module_enabled) {
    redirect("/settings/modules/documents");
  }

  const listFilters = parseDocumentsHubListFiltersFromSearchParams(sp);

  let documentsQuery = supabase
    .schema("core")
    .from("documents")
    .select("id, title, status, created_at, current_file_id, primary_entity_type");

  if (listFilters.queryText) {
    documentsQuery = documentsQuery.ilike("title", `%${listFilters.queryText}%`);
  }
  if (listFilters.primaryEntityType) {
    documentsQuery = documentsQuery.eq("primary_entity_type", listFilters.primaryEntityType);
  }
  if (listFilters.dateFromDay) {
    documentsQuery = documentsQuery.gte("created_at", hubCreatedAtRangeLowerBoundIso(listFilters.dateFromDay));
  }
  if (listFilters.dateToDay) {
    documentsQuery = documentsQuery.lte("created_at", hubCreatedAtRangeUpperBoundIso(listFilters.dateToDay));
  }

  const { data: docs, error } = await documentsQuery.order("created_at", { ascending: false });

  if (error) {
    return (
      <TreePageMain>
        <TreePageHeader title={t("documentsPlatform.pageTitle")} />
        <TreePageSection>
          <p className="text-sm text-[var(--status-bad-fg)]">{error.message}</p>
          {error.hint ? (
            <p className="mt-1 text-sm text-[var(--status-warn-fg)]">{error.hint}</p>
          ) : null}
        </TreePageSection>
      </TreePageMain>
    );
  }

  const rows = mapDocumentsHubRowsFromDb((docs ?? []) as DocumentsHubRowFromDb[]);
  const canManage = await hasPermission(supabase, PERMISSION_KEYS.DOCUMENTS_PLATFORM_MANAGE);

  return (
    <TreePageMain>
      <TreePageHeader title={t("documentsPlatform.pageTitle")} />
      <TreePageSection>
        <p className="text-sm text-[var(--shell-text-secondary)]">{t("documentsPlatform.pageIntro")}</p>
      </TreePageSection>
      <TreePageSection variant="structured">
        <DocumentsPlatformClient
          rows={rows}
          canManage={canManage}
          prefillPrimaryType={prefillPrimaryType}
          prefillPrimaryId={prefillPrimaryId}
          hubFilterDefaults={{
            q: listFilters.queryText ?? "",
            pet: listFilters.primaryEntityType ?? "",
            date_from: listFilters.dateFromDay ?? "",
            date_to: listFilters.dateToDay ?? "",
          }}
        />
      </TreePageSection>
    </TreePageMain>
  );
}
