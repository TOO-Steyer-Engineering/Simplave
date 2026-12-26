"use client";

import type { ReactElement, ReactNode } from "react";
import { useBrowseMobileToolsMenu } from "@/components/ui/browse-mobile-tools-menu-context";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";

type Side = "top" | "right" | "bottom" | "left";
type Align = "start" | "center" | "end";

type Props = {
  title: string;
  body: string;
  /** Trigger-Element (Referenz: SidebarNav, FinanceListCsvExportActions). */
  render: ReactElement;
  children?: ReactNode;
  side?: Side;
  align?: Align;
  contentClassName?: string;
};

/** Kurzer Mouse-Overlay-Hinweis (Referenz: Sidebar-Nav Partner/Sales/Budget). */
export function BrowseHoverHint({
  title,
  body,
  render,
  children,
  side = "bottom",
  align = "end",
  contentClassName,
}: Props) {
  const inline = useBrowseMobileToolsMenu();
  if (inline) {
    return (
      <div data-browse-mobile-hover-hint="" className="flex flex-col gap-0.5 px-2 py-1.5">
        {title ? <div className="text-sm font-medium">{title}</div> : null}
        {body ? <div className="text-xs text-muted-foreground">{body}</div> : null}
      </div>
    );
  }

  return (
    <HoverCard>
      <HoverCardTrigger delay={10} closeDelay={100} render={render}>
        {children}
      </HoverCardTrigger>
      <HoverCardContent
        side={side}
        align={align}
        sideOffset={8}
        className={contentClassName ?? "flex w-64 flex-col gap-0.5"}
      >
        {title ? <div className="font-semibold">{title}</div> : null}
        {body ? <div className="text-xs text-muted-foreground">{body}</div> : null}
      </HoverCardContent>
    </HoverCard>
  );
}
