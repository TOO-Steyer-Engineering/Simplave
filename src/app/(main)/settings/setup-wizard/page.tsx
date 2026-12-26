import { SetupWizardOverview } from "@/components/setup/SetupWizardOverview";
import { TreePageHeader, TreePageMain } from "@/components/layout/tree-page";
import { getServerTranslator } from "@/i18n/server";
import { createClient } from "@/lib/database/server";
import { getSessionTenantId } from "@/lib/server/sessionTenant";
import { loadSetupWizardState } from "@/lib/setup/setup-wizard-progress.server";
import { WIZARD_STEPS } from "@/lib/setup-wizard-registry";

const EMPTY_PROGRESS = { completedTaskIds: [] as string[], skippedTaskIds: [] as string[] };

export default async function SetupWizardPage() {
  const { t } = await getServerTranslator();
  const tenantId = await getSessionTenantId();
  const supabase = await createClient();

  const { progress, autoBlocks } = tenantId
    ? await loadSetupWizardState(supabase, tenantId)
    : { progress: EMPTY_PROGRESS, autoBlocks: {} as Record<string, boolean> };

  return (
    <TreePageMain>
      <TreePageHeader title={t("nav.setupWizard")} />
      <SetupWizardOverview steps={WIZARD_STEPS} progress={progress} autoBlocks={autoBlocks} />
    </TreePageMain>
  );
}
