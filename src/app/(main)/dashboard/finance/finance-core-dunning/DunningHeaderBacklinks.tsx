"use client";

import Link from "next/link";
import { BarChart3, FileWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ShellHeaderInset } from "@/components/shell/ShellHeaderInset";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";

type Props = {
  openItemsHref: string;
  openItemsLabel: string;
  reportingHref: string;
  reportingLabel: string;
  intro: string;
};

/** Mounts the dunning backlinks as icon buttons in the main shell header. */
export function DunningHeaderBacklinks({
  openItemsHref,
  openItemsLabel,
  reportingHref,
  reportingLabel,
  intro,
}: Props) {
  return (
    <ShellHeaderInset order={10}>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <HoverCard>
          <HoverCardTrigger
            delay={10}
            closeDelay={100}
            render={
              <Button
                variant="outline"
                size="icon-sm"
                nativeButton={false}
                render={<Link href={openItemsHref} aria-label={openItemsLabel} />}
              />
            }
          >
            <FileWarning aria-hidden />
          </HoverCardTrigger>
          <HoverCardContent
            side="bottom"
            align="end"
            sideOffset={8}
            className="flex w-64 flex-col gap-0.5"
          >
            <div className="font-semibold">{openItemsLabel}</div>
            <div className="text-xs text-muted-foreground">{intro}</div>
          </HoverCardContent>
        </HoverCard>
        <HoverCard>
          <HoverCardTrigger
            delay={10}
            closeDelay={100}
            render={
              <Button
                variant="outline"
                size="icon-sm"
                nativeButton={false}
                render={<Link href={reportingHref} aria-label={reportingLabel} />}
              />
            }
          >
            <BarChart3 aria-hidden />
          </HoverCardTrigger>
          <HoverCardContent
            side="bottom"
            align="end"
            sideOffset={8}
            className="flex w-64 flex-col gap-0.5"
          >
            <div className="font-semibold">{reportingLabel}</div>
            <div className="text-xs text-muted-foreground">{intro}</div>
          </HoverCardContent>
        </HoverCard>
      </div>
    </ShellHeaderInset>
  );
}
