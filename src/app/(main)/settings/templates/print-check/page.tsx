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
import { TemplatesPrintCheckClient } from "./TemplatesPrintCheckClient";

export default async function TemplatesPrintCheckPage() {
  const { t } = await getServerTranslator();
  await requireAddonAccess("templates_plus");

  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("tenant_id").limit(1).single();
  const tenantId = profile?.tenant_id ?? "";
  const completionStates = await getCompletionStates(tenantId, "templates_plus");

  const showPrintCheckBadge = isIncomplete("templates_plus", "templates_plus_print_check", completionStates);

  return (
    <TreePageMain>
      <TreePageHeader title={t("templates.printcheck.title")} />
      <TreePageSection variant="structured" className={treePageSectionStackClass}>
        <TemplatesPrintCheckClient
          sections={[
            {
              sectionId: "templates_plus_print_check",
              addonId: "templates_plus",
              showBadge: showPrintCheckBadge,
              requiredKey: "plus.section.templates_plus_print_check.required",
              title: t("templates.printcheck.title"),
            },
          ]}
        />
      </TreePageSection>
    </TreePageMain>
  );
}
