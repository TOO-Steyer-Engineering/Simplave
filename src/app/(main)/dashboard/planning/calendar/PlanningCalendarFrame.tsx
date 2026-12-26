"use client";

import { Briefcase, Building2, MapPin } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { cn } from "@/lib/utils";

export type PlanningPersonMeta = {
  department?: string | null;
  company?: string | null;
  position?: string | null;
};

type Props = {
  personMeta?: PlanningPersonMeta;
  children: ReactNode;
  className?: string;
};

/** Viewport-Layout für Planungskalender — Scroll nur im Scheduler. */
export function PlanningCalendarFrame({ personMeta, children, className }: Props) {
  const metaItems = [
    personMeta?.department
      ? { key: "department", icon: Building2, label: personMeta.department }
      : null,
    personMeta?.company ? { key: "company", icon: MapPin, label: personMeta.company } : null,
    personMeta?.position ? { key: "position", icon: Briefcase, label: personMeta.position } : null,
  ].filter((item): item is { key: string; icon: typeof Building2; label: string } => item != null);

  return (
    <ListBrowsePageFrame className={cn("gap-2", className)}>
      {metaItems.length > 0 ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {metaItems.map(({ key, icon: Icon, label }) => (
            <Badge key={key} variant="secondary" className="gap-1.5 font-normal">
              <Icon className="size-3 shrink-0 opacity-70" aria-hidden />
              {label}
            </Badge>
          ))}
        </div>
      ) : null}

      {children}
    </ListBrowsePageFrame>
  );
}
