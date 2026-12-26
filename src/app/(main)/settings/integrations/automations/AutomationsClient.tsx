"use client";

import { useCallback, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/I18nProvider";
import { ContextTabs } from "@/components/nav/ContextTabs";
import {
  useAreaCreateActionBridge,
  useRegisterAreaCreateActions,
} from "@/components/shell/AreaCreateContext";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import type { NodeRedStatus } from "@/lib/automations/nodered.server";
import type { AreaCreateAction } from "@/lib/shell/filter-area-create-actions";
import { Routes } from "@/lib/routes";
import {
  getNodeRedStatusAction,
  resumeNodeRedAction,
  startNodeRedAction,
  stopNodeRedAction,
} from "./nodered-actions";
import type { AutomationsEngineFeedback } from "./AutomationsEngineStatusBadge";
import { EasyWorkflowsSection } from "./EasyWorkflowsSection";
import { WorkflowRunsSection } from "./WorkflowRunsSection";

export type AutomationsTab = "workflows" | "runs" | "expert";

const WORKFLOW_CREATE_ACTION: AreaCreateAction = {
  id: "automations.workflow",
  areaKey: "automations",
  labelKey: "automations.easy.newWorkflow",
  permissionAnyOf: [],
};

const AUTOMATIONS_TAB_HREF: Record<AutomationsTab, string> = {
  workflows: Routes.settings.integrations.automations,
  runs: Routes.settings.integrations.automationsRuns,
  expert: Routes.settings.integrations.automationsExpert,
};

const WORKFLOWS_CREATE_HREF = `${Routes.settings.integrations.automations}?create=1`;

const AUTOMATIONS_TAB_LABEL_KEY: Record<AutomationsTab, string> = {
  workflows: "automations.tabs.workflows",
  runs: "automations.tabs.runs",
  expert: "automations.tabs.expert",
};

const AUTOMATIONS_TAB_IDS = ["workflows", "runs", "expert"] as const satisfies readonly AutomationsTab[];

type Props = {
  initialStatus: NodeRedStatus;
  tab: AutomationsTab;
};

export function AutomationsClient({ initialStatus, tab }: Props) {
  const { t } = useI18n();
  const router = useRouter();
  const [status, setStatus] = useState<NodeRedStatus>(initialStatus);
  const [feedback, setFeedback] = useState<AutomationsEngineFeedback>(null);
  const [pending, startTransition] = useTransition();

  const refresh = useCallback(() => {
    startTransition(async () => {
      const next = await getNodeRedStatusAction();
      if (!("error" in next)) setStatus(next);
    });
  }, []);

  const run = useCallback(
    (action: () => Promise<{ status: "success" | "error"; message: string }>) => {
      setFeedback(null);
      startTransition(async () => {
        const result = await action();
        setFeedback({
          kind: result.status === "success" ? "success" : "error",
          text: result.message,
        });
        const next = await getNodeRedStatusAction();
        if (!("error" in next)) setStatus(next);
      });
    },
    [],
  );

  // Erstellen bleibt auf Läufe/Experte sichtbar (nicht nur im Workflows-Tab).
  useRegisterAreaCreateActions(status.running ? [WORKFLOW_CREATE_ACTION] : []);
  useAreaCreateActionBridge("automations.workflow", () => {
    if (tab === "workflows") return;
    router.push(WORKFLOWS_CREATE_HREF);
  });

  return (
    <ListBrowsePageFrame className="min-h-0 gap-2">
      <ContextTabs
        placement="shell"
        ariaLabel={t("automations.tabs.navAriaLabel")}
        tabs={AUTOMATIONS_TAB_IDS.map((id) => ({
          id,
          label: t(AUTOMATIONS_TAB_LABEL_KEY[id]),
        }))}
        activeTab={tab}
        onTabChange={(id) => {
          const next = id as AutomationsTab;
          if (next === tab) return;
          router.push(AUTOMATIONS_TAB_HREF[next]);
        }}
      />
      {tab === "workflows" ? (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden px-4 pb-4">
          <EasyWorkflowsSection engineRunning={status.running} />
        </div>
      ) : null}
      {tab === "runs" ? (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden px-4 pb-4">
          <WorkflowRunsSection
            status={status}
            pending={pending}
            feedback={feedback}
            onRefresh={refresh}
            onStart={() => run(status.exists ? resumeNodeRedAction : startNodeRedAction)}
            onStop={() => run(stopNodeRedAction)}
          />
        </div>
      ) : null}
      {tab === "expert" ? (
        status.running ? (
          <iframe
            title="Node-RED"
            src={status.editorPath}
            className="min-h-0 w-full flex-1 border-0"
            sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-downloads"
          />
        ) : (
          <div className="flex min-h-0 flex-1 items-center justify-center px-4 pb-4 pt-2 text-center">
            <p className="text-sm text-muted-foreground">
              {t("automations.easy.engineStoppedHint")}
            </p>
          </div>
        )
      ) : null}
    </ListBrowsePageFrame>
  );
}
