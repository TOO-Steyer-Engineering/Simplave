import { getServerTranslator } from "@/i18n/server";
import { createClient } from "@/lib/database/server";
import { requireAddonAccess } from "@/lib/plus/requireAddonAccess";
import { getCompletionStates, isIncomplete } from "@/lib/plus/completion";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
  treePageSectionStackClass,
} from "@/components/layout/tree-page";
import { DataHostingModeClient } from "./DataHostingModeClient";

export default async function DataHostingModePage() {
  const { t } = await getServerTranslator();
  await requireAddonAccess("self_hosted_enterprise");

  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("tenant_id").limit(1).single();
  const tenantId = profile?.tenant_id ?? "";
  const completionStates = await getCompletionStates(tenantId, "self_hosted_enterprise");

  const showModeBadge = isIncomplete("self_hosted_enterprise", "selfhost_mode", completionStates);

  return (
    <TreePageMain>
      <TreePageHeader title={t("nav.dataHostingMode")} />
      <TreePageSection variant="structured" className={treePageSectionStackClass}>
        <DataHostingModeClient
          sections={[
            {
              sectionId: "selfhost_mode",
              addonId: "self_hosted_enterprise",
              showBadge: showModeBadge,
              requiredKey: "plus.section.selfhost_mode.required",
              title: t("nav.dataHostingMode"),
            },
          ]}
        />
      </TreePageSection>
    </TreePageMain>
  );
}
