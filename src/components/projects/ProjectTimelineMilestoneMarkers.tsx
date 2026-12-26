"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useT } from "@/i18n/useT";
import type { PortfolioMilestone } from "@/app/(main)/dashboard/projects/portfolio/uebersicht/_lib/load-portfolio-timeline-data";
import type { PortfolioTimelineWindow } from "@/lib/projects/portfolio-timeline-window";
import { parseYmd, startOfLocalDay } from "@/lib/projects/project-timeline";
import { TIMELINE } from "@/components/projects/ProjectTimelineBar";
import { cn } from "@/lib/utils";

export function ProjectTimelineMilestoneMarkers({
  milestones,
  axis,
}: {
  milestones: PortfolioMilestone[];
  axis: PortfolioTimelineWindow;
}) {
  const t = useT();
  // Tagesgenauer Vergleich statt Uhrzeit — sonst gilt ein heute fälliger,
  // offener Meilenstein ab 00:00 Uhr als überfällig (siehe startOfLocalDay-
  // Konvention in project-timeline.ts, dort ebenso für "heute" verwendet).
  const today = startOfLocalDay(new Date()).getTime();
  const span = axis.endMs - axis.startMs;
  if (span <= 0) return null;

  return (
    <>
      {milestones.map((milestone) => {
        const due = parseYmd(milestone.dueDate);
        if (!due) return null;
        const ms = due.getTime();
        if (ms < axis.startMs || ms > axis.endMs) return null;

        const leftPct = ((ms - axis.startMs) / span) * 100;
        const done = milestone.completedAt != null;
        const overdue = !done && ms < today;
        const suffix = done
          ? ` (${t("projectPortfolio.timeline.milestoneDone")})`
          : overdue
            ? ` (${t("projectPortfolio.timeline.milestoneOverdue")})`
            : "";
        // Text-Alternative für Tastatur/Screenreader — ohne Maus wäre der
        // Tooltip-Inhalt sonst unerreichbar. Muster wie ProjectTimelineBarVisual
        // (role="img" + aria-label statt Fokus/HoverCard-Trefferfläche), weil
        // die Raute hier selbst der Tooltip-Trigger ist, nicht nur ein
        // dekorativer Punkt neben einer separaten Hit-Area (vgl. TimelineDot).
        const label = `${milestone.title}${suffix}`;

        return (
          <Tooltip key={milestone.id}>
            <TooltipTrigger
              render={
                <span
                  role="img"
                  aria-label={label}
                  className={cn(
                    // z-45: über beiden Drag-Griff-Ebenen der Portfolio-
                    // Timeline (Move-Griff z-30, Rand-Griffe z-40, siehe
                    // ProjectTimelineDragHandles.tsx) — sonst liefert
                    // elementFromPoint an jeder Rauten-Position immer den
                    // Griff statt der Raute, und der Tooltip aus Task 5 wird
                    // für verwaltende Nutzer unerreichbar (Review Fix-Runde 1,
                    // IMPORTANT 5). Die Griffe selbst bleiben ansonsten
                    // uneingeschränkt ziehbar — die Raute ist nur 8×8px groß.
                    "absolute top-1/2 z-[45] size-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border",
                    TIMELINE.dotRing,
                    overdue ? "bg-destructive" : done ? TIMELINE.actualEndDot : TIMELINE.planEndLine,
                  )}
                  style={{ left: `${leftPct}%` }}
                />
              }
            />
            <TooltipContent className="text-xs">{label}</TooltipContent>
          </Tooltip>
        );
      })}
    </>
  );
}
