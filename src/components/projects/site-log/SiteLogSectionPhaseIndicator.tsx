"use client";

import * as React from "react";
import { Info } from "lucide-react";
import { useT } from "@/i18n/useT";
import { Button } from "@/components/ui/button";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import {
  computeSectionPhaseProgress,
  siteLogPhaseAmpelClass,
  type SiteLogPhaseRow,
  type SiteLogPhaseStatus,
} from "@/lib/projects/site-log-phase-progress";
import { SiteLogSectionPhasesList } from "./SiteLogSectionPhasesList";

type Props = {
  sectionLabel: string;
  phases: SiteLogPhaseRow[];
  canWrite?: boolean;
  onPhaseStatusChange?: (phaseId: string, status: SiteLogPhaseStatus) => void;
  className?: string;
  /** Über Vollbild-Plan (z-[300]) anzeigen */
  elevatedOverlay?: boolean;
  /** Plan ist per CSS rotiert — Button gegenrotieren für lesbare Darstellung */
  planRotated?: boolean;
};

type TriggerContentProps = {
  percent: number;
  ampel: keyof typeof siteLogPhaseAmpelClass;
  phases: SiteLogPhaseRow[];
};

function PhaseTriggerContent({ percent, ampel, phases }: TriggerContentProps) {
  return (
    <>
      <span
        className={cn("size-2 shrink-0 rounded-full", siteLogPhaseAmpelClass[ampel])}
        aria-hidden
      />
      <Info className="size-3 shrink-0 opacity-80" aria-hidden />
      <span className="tabular-nums">{phases.length === 0 ? "—" : `${percent}%`}</span>
    </>
  );
}

export function SiteLogSectionPhaseIndicator({
  sectionLabel,
  phases,
  canWrite = false,
  onPhaseStatusChange,
  className,
  elevatedOverlay = false,
  planRotated = false,
}: Props) {
  const t = useT();
  const isMobile = useIsMobile();
  const [open, setOpen] = React.useState(false);
  const { percent, ampel } = computeSectionPhaseProgress(phases);
  const overlayClass = elevatedOverlay ? "z-[350]" : undefined;
  const usePopover = isMobile || elevatedOverlay;

  const stopPlanPointer = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const triggerButton = (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      data-site-log-phase-control
      className={cn(
        "relative z-20 h-8 min-w-[4.25rem] gap-1.5 rounded-full px-3 text-[11px] font-semibold shadow-md ring-1 ring-border/60",
        className
      )}
      onPointerDown={stopPlanPointer}
      onClick={stopPlanPointer}
      aria-label={t("projects.siteLog.phases.infoAria", {
        label: sectionLabel,
        percent,
      })}
    />
  );

  const panel = (
    <SiteLogSectionPhasesList
      sectionLabel={sectionLabel}
      phases={phases}
      canWrite={canWrite}
      onPhaseStatusChange={onPhaseStatusChange}
      compact
    />
  );

  const triggerContent = (
    <PhaseTriggerContent percent={percent} ampel={ampel} phases={phases} />
  );

  const content = usePopover ? (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger nativeButton={false} render={triggerButton}>
        {triggerContent}
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="center"
        className="w-72 p-3"
        data-site-log-phase-panel
        positionerClassName={overlayClass}
        onPointerDown={stopPlanPointer}
        onClick={stopPlanPointer}
      >
        {panel}
      </PopoverContent>
    </Popover>
  ) : (
    <HoverCard>
      <HoverCardTrigger delay={120} closeDelay={80} render={triggerButton}>
        {triggerContent}
      </HoverCardTrigger>
      <HoverCardContent
        side="top"
        align="center"
        className="w-72 p-3"
        positionerClassName={overlayClass}
        onPointerDown={stopPlanPointer}
      >
        {panel}
      </HoverCardContent>
    </HoverCard>
  );

  if (!planRotated) return content;

  return (
    <div
      className="relative z-20 flex items-center justify-center"
      style={{ transform: "rotate(90deg)" }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {content}
    </div>
  );
}
