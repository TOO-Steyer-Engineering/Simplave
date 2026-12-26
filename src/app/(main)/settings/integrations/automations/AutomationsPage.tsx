import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
  treePageSectionStackClass,
} from "@/components/layout/tree-page";
import { cn } from "@/lib/utils";
import { getServerTranslator } from "@/i18n/server";
import { getNodeRedStatus, requireAutomationsAdmin } from "@/lib/automations/nodered.server";
import { AutomationsClient, type AutomationsTab } from "./AutomationsClient";

export async function AutomationsPage({ tab }: { tab: AutomationsTab }) {
  const { t } = await getServerTranslator();
  const title = t(`automations.tabs.${tab}`);
  const guard = await requireAutomationsAdmin();

  if (!guard.ok) {
    return (
      <TreePageMain>
        <TreePageHeader title={title} />
        <TreePageSection>
          <p className="text-sm text-muted-foreground">{t("automations.forbidden")}</p>
        </TreePageSection>
      </TreePageMain>
    );
  }

  const status = await getNodeRedStatus();
  const expertTabAction =
    tab === "expert" && status.running ? (
      <a
        href={status.editorPath}
        target="_blank"
        rel="noreferrer"
        className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        {t("automations.editor.openNewTab")}
      </a>
    ) : undefined;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TreePageMain className="flex min-h-0 flex-1 flex-col">
        <TreePageHeader title={title} actions={expertTabAction} />
        <TreePageSection
          variant="structured"
          className={cn(
            treePageSectionStackClass,
            "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden",
          )}
        >
          <AutomationsClient initialStatus={status} tab={tab} />
        </TreePageSection>
      </TreePageMain>
    </div>
  );
}
