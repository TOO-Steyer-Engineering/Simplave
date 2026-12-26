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
import { TemplatesRenderingClient } from "./TemplatesRenderingClient";

export default async function TemplatesRenderingPage() {
  const { t } = await getServerTranslator();
  await requireAddonAccess("templates_plus");

  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("tenant_id").limit(1).single();
  const tenantId = profile?.tenant_id ?? "";
  const completionStates = await getCompletionStates(tenantId, "templates_plus");

  const showRenderingBadge = isIncomplete("templates_plus", "templates_plus_rendering", completionStates);
  const showFulltextBadge = isIncomplete("templates_plus", "templates_plus_fulltext_index", completionStates);

  return (
    <TreePageMain>
      <TreePageHeader title={t("templates.rendering.title")} />
      <TreePageSection variant="structured" className={treePageSectionStackClass}>
        <TemplatesRenderingClient
          sections={[
            {
              sectionId: "templates_plus_rendering",
              addonId: "templates_plus",
              showBadge: showRenderingBadge,
              requiredKey: "plus.section.templates_plus_rendering.required",
              title: t("templates.rendering.title"),
            },
            {
              sectionId: "templates_plus_fulltext_index",
              addonId: "templates_plus",
              showBadge: showFulltextBadge,
              requiredKey: "plus.section.templates_plus_fulltext_index.required",
              title: t("plus.addon.templates_plus.row.fulltext_index"),
            },
          ]}
        />
      </TreePageSection>
    </TreePageMain>
  );
}
