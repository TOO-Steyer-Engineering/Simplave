"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { saveFinancePanelPref } from "@/app/(main)/dashboard/finance/_actions/finance-panel-prefs";
import type { FinancePanelId } from "@/lib/finance/finance-panel-prefs";
import { useClientMounted } from "@/lib/react/use-client-mounted";
import { cn } from "@/lib/utils";

type FinanceCollapsiblePanelProps = {
  panelId: FinancePanelId;
  regionId: string;
  title: string;
  intro: string;
  toggleLabel: string;
  defaultOpen: boolean;
  savedOpen?: boolean | null;
  badgeCount?: number;
  badgeAriaLabel?: string;
  /** Optional badge/chip next to the title (e.g. active watchlist name). */
  headerSlot?: ReactNode;
  className?: string;
  /** Always visible below the panel header — survives collapse (e.g. watchlist quick links). */
  persistentSlot?: ReactNode;
  children: ReactNode;
};

const triggerClassName =
  "group flex w-full gap-2 rounded-[5px] text-left outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50";

function PanelHeaderInner({
  titleId,
  title,
  open,
  badgeCount,
  badgeAriaLabel,
  headerSlot,
  compact,
}: {
  titleId: string;
  title: string;
  open: boolean;
  badgeCount?: number;
  badgeAriaLabel?: string;
  headerSlot?: ReactNode;
  compact: boolean;
}) {
  return (
    <>
      <ChevronDown
        className={cn(
          "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
          compact ? "self-center" : "mt-0.5",
          open && "rotate-180",
        )}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id={titleId} className="text-sm font-semibold text-foreground">
            {title}
          </h2>
          {headerSlot}
        </div>
      </div>
      {badgeCount != null && badgeCount > 0 ? (
        <span
          className="shrink-0 self-center rounded-[3px] border border-border bg-muted px-2 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground"
          aria-label={badgeAriaLabel}
        >
          {badgeCount}
        </span>
      ) : null}
    </>
  );
}

export function FinanceCollapsiblePanel({
  panelId,
  regionId,
  title,
  intro,
  toggleLabel,
  defaultOpen,
  savedOpen,
  badgeCount,
  badgeAriaLabel,
  headerSlot,
  className,
  persistentSlot,
  children,
}: FinanceCollapsiblePanelProps) {
  const [open, setOpen] = useState(savedOpen ?? defaultOpen);
  const mounted = useClientMounted();
  const titleId = `${regionId}-title`;
  const showHover = mounted && !open;

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    void saveFinancePanelPref(panelId, next);
  };

  const collapsedTriggerClassName = cn(triggerClassName, "items-center px-4 py-2");
  const expandedTriggerClassName = cn(
    triggerClassName,
    "items-start border-b border-border px-4 py-3",
  );

  const headerInner = (compact: boolean) => (
    <PanelHeaderInner
      titleId={titleId}
      title={title}
      open={open}
      badgeCount={badgeCount}
      badgeAriaLabel={badgeAriaLabel}
      headerSlot={headerSlot}
      compact={compact}
    />
  );

  const hoverCardContent = (
    <HoverCardContent
      side="bottom"
      align="start"
      sideOffset={4}
      className="flex w-64 flex-col gap-0.5"
    >
      <div className="font-semibold">{title}</div>
      <div className="text-xs text-muted-foreground">{intro}</div>
    </HoverCardContent>
  );

  return (
    <Collapsible
      open={open}
      onOpenChange={onOpenChange}
      className={cn("ui-section", open ? "overflow-visible" : "overflow-hidden", className)}
      aria-labelledby={titleId}
    >
      {showHover ? (
        <HoverCard>
          <HoverCardTrigger
            delay={10}
            closeDelay={100}
            render={
              <CollapsibleTrigger
                aria-label={toggleLabel}
                className={collapsedTriggerClassName}
              />
            }
          >
            {headerInner(true)}
          </HoverCardTrigger>
          {hoverCardContent}
        </HoverCard>
      ) : (
        <CollapsibleTrigger
          aria-label={toggleLabel}
          className={open ? expandedTriggerClassName : collapsedTriggerClassName}
        >
          {headerInner(!open)}
        </CollapsibleTrigger>
      )}

      {persistentSlot ? (
        <div className="border-b border-border px-4 py-3">{persistentSlot}</div>
      ) : null}

      <CollapsibleContent className="overflow-visible px-4 pb-4 pt-3">
        <p className="mb-3 text-xs text-muted-foreground">{intro}</p>
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}
