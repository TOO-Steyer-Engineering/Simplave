"use client";

import { useMemo } from "react";
import { Info } from "lucide-react";

import { TreePageSection } from "@/components/layout/tree-page";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/I18nProvider";
import type { SetupWizardProgress } from "@/lib/setup/setup-wizard-progress";
import { buildWizardTaskResolution } from "@/lib/setup/setup-wizard-task-status";
import {
  getFlatWizardTasks,
  getWizardEffortLabel,
  isWizardTaskDone,
  type WizardStep,
} from "@/lib/setup-wizard-registry";

import { useSetupGuide } from "./SetupGuideProvider";

type SetupWizardOverviewProps = {
  steps: WizardStep[];
  progress: SetupWizardProgress;
  autoBlocks: Record<string, boolean>;
};

export function SetupWizardOverview({ steps, progress, autoBlocks }: SetupWizardOverviewProps) {
  const { t } = useI18n();
  const { startGuide } = useSetupGuide();

  const resolution = useMemo(
    () => buildWizardTaskResolution(progress, autoBlocks),
    [progress, autoBlocks],
  );

  const sortedSteps = useMemo(() => [...steps].sort((a, b) => a.order - b.order), [steps]);

  const totalWeight = useMemo(
    () => getFlatWizardTasks().reduce((sum, task) => sum + task.weight, 0),
    [],
  );
  const effortLabel = getWizardEffortLabel(totalWeight);

  return (
    <>
      <TreePageSection>
        <Alert>
          <Info aria-hidden />
          <AlertDescription>{t("setup.wizard_placeholder_banner")}</AlertDescription>
        </Alert>
      </TreePageSection>

      <TreePageSection>
        <Button type="button" onClick={() => startGuide()}>
          {t("settings.setupWizard.guide.startCta")}
        </Button>
      </TreePageSection>

      {sortedSteps.map((step) => {
        const doneCount = step.tasks.filter((task) => isWizardTaskDone(task, resolution)).length;
        const totalCount = step.tasks.length;

        return (
          <TreePageSection key={step.id} title={t(step.labelKey)} variant="structured">
            <div className="flex items-center justify-end">
              <span className="text-sm tabular-nums text-muted-foreground">
                {doneCount} / {totalCount} {t("setup.tasks_completed")}
              </span>
            </div>
          </TreePageSection>
        );
      })}

      <TreePageSection>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>{t("setup.total_effort")}:</span>
          <span className="rounded-md bg-muted px-2 py-0.5 text-foreground">
            {t(`setup.effort.${effortLabel}`)}
          </span>
        </div>
      </TreePageSection>
    </>
  );
}
