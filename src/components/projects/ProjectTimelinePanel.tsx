"use client";

import { useT } from "@/i18n/useT";
import {
  resolveProjectTimeline,
  type ProjectTimelineInput,
} from "@/lib/projects/project-timeline";
import { ProjectTimelineBarVisual } from "@/components/projects/ProjectTimelineBar";
import { ProjectTimelineStats } from "@/components/projects/ProjectTimelineStats";

type Props = ProjectTimelineInput & {
  ariaLabel?: string;
};

export function ProjectTimelinePanel({
  plannedStart,
  plannedEnd,
  actualStart,
  actualEnd,
  ariaLabel,
}: Props) {
  const t = useT();
  const timeline = resolveProjectTimeline({
    plannedStart,
    plannedEnd,
    actualStart,
    actualEnd,
  });

  if (!timeline) {
    return null;
  }

  return (
    <section className="space-y-3 rounded-lg border border-border/60 bg-muted/20 p-4">
      <h3 className="text-sm font-semibold">{t("projects.view.timelineStats")}</h3>
      <ProjectTimelineBarVisual
        timeline={timeline}
        ariaLabel={ariaLabel}
        size="lg"
        interactive
      />
      <ProjectTimelineStats timeline={timeline} showDates={false} />
    </section>
  );
}
