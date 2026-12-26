import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { requireDocumentsPlatformManage } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { TreePageHeader, TreePageMain, TreePageSection } from "@/components/layout/tree-page";
import {
  DEFAULT_PROJECT_FOLDER_TEMPLATE,
  parseProjectFolderTemplate,
} from "@/lib/files/project-folder-template";
import { DocumentsModuleSettingsClient } from "./DocumentsModuleSettingsClient";
import { ProjectFolderTemplateClient } from "./ProjectFolderTemplateClient";
import type { DocumentsModuleSettingsInput } from "./actions";

export default async function DocumentsModuleSettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireDocumentsPlatformManage(supabase, `${Routes.settings.overview}?error=forbidden`);

  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) redirect(`${Routes.settings.overview}?error=forbidden`);

  const { data: ts, error } = await supabase
    .from("tenant_settings")
    .select(
      "documents_module_enabled, documents_ingress_manual_upload_enabled, documents_hub_sidebar_enabled, project_folder_template",
    )
    .eq("tenant_id", tenantId)
    .maybeSingle();

  const { t } = await getServerTranslator();

  if (error || !ts) {
    return (
      <TreePageMain>
        <TreePageHeader title={t("settings.documentsModule.title")} />
        <TreePageSection>
          <p className="text-sm text-[var(--status-bad-fg)]">{error?.message ?? "tenant_settings missing"}</p>
        </TreePageSection>
      </TreePageMain>
    );
  }
  const initial: DocumentsModuleSettingsInput = {
    documents_module_enabled: Boolean(ts.documents_module_enabled),
    documents_ingress_manual_upload_enabled: Boolean(ts.documents_ingress_manual_upload_enabled),
    documents_hub_sidebar_enabled: Boolean(ts.documents_hub_sidebar_enabled),
  };
  const parsed = parseProjectFolderTemplate(ts.project_folder_template);
  const initialEntries = parsed.ok ? parsed.entries : DEFAULT_PROJECT_FOLDER_TEMPLATE;

  return (
    <TreePageMain>
      <TreePageHeader title={t("settings.documentsModule.title")} />
      <TreePageSection variant="structured">
        <DocumentsModuleSettingsClient initial={initial} />
      </TreePageSection>
      <TreePageSection
        variant="structured"
        className="mt-6"
        title={t("settings.documentsModule.projectFolderTemplateTitle")}
      >
        <ProjectFolderTemplateClient initialEntries={initialEntries} />
      </TreePageSection>
    </TreePageMain>
  );
}
