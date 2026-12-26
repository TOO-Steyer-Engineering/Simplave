"use client";

import { useT } from "@/i18n/useT";
import {
  computeSectionPhaseProgress,
  siteLogPhaseStatusDotClass,
  type SiteLogPhaseRow,
  type SiteLogPhaseStatus,
} from "@/lib/projects/site-log-phase-progress";

type Props = {
  sectionLabel: string;
  phases: SiteLogPhaseRow[];
  canWrite?: boolean;
  onPhaseStatusChange?: (phaseId: string, status: SiteLogPhaseStatus) => void;
  compact?: boolean;
};

export function SiteLogSectionPhasesList({
  sectionLabel,
  phases,
  canWrite = false,
  onPhaseStatusChange,
  compact = false,
}: Props) {
  const t = useT();
  const { percent } = computeSectionPhaseProgress(phases);

  return (
    <div className={compact ? "space-y-2" : "space-y-2"}>
      <div className="flex items-start justify-between gap-2 text-sm font-medium">
        <span className="min-w-0 leading-tight">{sectionLabel}</span>
        <span className="shrink-0 text-muted-foreground">
          {phases.length === 0
            ? t("projects.siteLog.phases.noPhases")
            : t("projects.siteLog.phases.percentDone", { percent })}
        </span>
      </div>

      {phases.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t("projects.siteLog.phases.noPhasesHint")}</p>
      ) : (
        <ul className="space-y-1">
          {phases.map((phase) => (
            <li key={phase.id} className="flex items-center gap-2 text-sm">
              <span
                className={`size-2 shrink-0 rounded-full ${siteLogPhaseStatusDotClass[phase.status]}`}
                aria-hidden
              />
              <span className="min-w-0 flex-1 truncate">{phase.name}</span>
              {canWrite && onPhaseStatusChange ? (
                <select
                  className="shrink-0 rounded-lg border bg-background px-1 py-0.5 text-xs"
                  value={phase.status}
                  onChange={(e) =>
                    onPhaseStatusChange(phase.id, e.target.value as SiteLogPhaseStatus)
                  }
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <option value="open">{t("projects.siteLog.phases.status.open")}</option>
                  <option value="in_progress">
                    {t("projects.siteLog.phases.status.inProgress")}
                  </option>
                  <option value="done">{t("projects.siteLog.phases.status.done")}</option>
                </select>
              ) : (
                <span className="shrink-0 text-xs text-muted-foreground">
                  {t(`projects.siteLog.phases.status.${phase.status}`)}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
