"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ProjectTimeEntriesPanel } from "@/components/projects/ProjectTimeEntriesPanel";
import { projectHubNavLinkClass } from "@/lib/projects/project-hub-nav";
import { useI18n } from "@/i18n/I18nProvider";

const TT = "dashboard.personnel.hrPlus.timetracking.projectFilter";

type Props = {
  projectId: string;
  onOpenEntry: (employeeId: string, entryDate: string) => void;
  onClearFilter: () => void;
};

export function ProjectTimeEntriesSection({
  projectId,
  onOpenEntry,
  onClearFilter,
}: Props) {
  const { t } = useI18n();

  return (
    <div className="ui-section space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-medium">{t("projects.view.timeEntries.hrSectionTitle")}</h2>
          <p className="text-sm text-muted-foreground">
            {t("projects.view.timeEntries.hrSectionHint")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/dashboard/projects/${projectId}/work/zeiterfassung`}
            className={projectHubNavLinkClass}
          >
            {t("projects.view.timeEntries.showFullList")}
          </Link>
          <Button variant="outline" size="sm" type="button" onClick={onClearFilter}>
            {t(`${TT}.clearFilter`)}
          </Button>
        </div>
      </div>
      <ProjectTimeEntriesPanel
        projectId={projectId}
        variant="full"
        showMonthFilter
        onOpenEntry={onOpenEntry}
      />
    </div>
  );
}
