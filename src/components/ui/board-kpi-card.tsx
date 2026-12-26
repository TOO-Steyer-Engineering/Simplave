"use client";

import type { ComponentType } from "react";
import { cn } from "@/lib/utils";

/** Kennzahl-Karte über Kanban-Boards (CRM-Pipeline, Aufgaben). */
export function BoardKpiCard({
  label,
  value,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  tone?: "default" | "warning";
}) {
  return (
    <div className="ui-stat-card flex min-h-[4.5rem] flex-col justify-between">
      <div className="flex items-start justify-between gap-2">
        <span className="ui-stat-card-label line-clamp-2">{label}</span>
        <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </div>
      <p
        className={cn(
          "ui-stat-card-value mt-2 text-xl leading-none",
          tone === "warning" && "text-[var(--status-warn-fg)]",
        )}
      >
        {value}
      </p>
    </div>
  );
}
