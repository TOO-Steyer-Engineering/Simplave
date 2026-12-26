"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { useT } from "@/i18n/useT";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  siteLogPhaseAmpelClass,
  siteLogPhaseStatusDotClass,
} from "@/lib/projects/site-log-phase-progress";
import type { SiteLogTradeOption } from "@/lib/projects/site-log-trade-options";

type Props = {
  value: string;
  onChange: (value: string) => void;
  options: SiteLogTradeOption[];
  className?: string;
};

export function SiteLogTradePicker({ value, onChange, options, className }: Props) {
  const t = useT();
  const [open, setOpen] = React.useState(false);
  const [expandedId, setExpandedId] = React.useState<string | null>(null);

  const matched = options.find(
    (opt) => opt.label === value.trim() || (opt.trade && opt.trade === value.trim())
  );

  return (
    <div className={cn("relative", className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          nativeButton={false}
          aria-expanded={open}
          aria-label={t("projects.siteLog.entries.tradePickerOpen")}
          render={<div className="flex w-full gap-1" />}
        >
          <Input
            className="min-w-0 flex-1"
            placeholder={t("projects.siteLog.entries.tradeOptional")}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onFocus={() => options.length > 0 && setOpen(true)}
          />
          {options.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="shrink-0"
              tabIndex={-1}
              onClick={(e) => {
                e.preventDefault();
                setOpen((prev) => !prev);
              }}
            >
              <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
            </Button>
          ) : null}
        </PopoverTrigger>

        {options.length > 0 ? (
          <PopoverContent
            side="top"
            align="start"
            sideOffset={4}
            className="z-[1100] w-[var(--anchor-width)] max-h-64 overflow-y-auto p-1"
          >
            <p className="px-2 py-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              {t("projects.siteLog.entries.tradePickerFromPlan")}
            </p>
            <ul className="space-y-0.5">
              {options.map((opt) => {
                const isExpanded = expandedId === opt.sectionId;
                const isSelected = value.trim() === opt.label || value.trim() === (opt.trade ?? "");
                return (
                  <li key={opt.sectionId}>
                    <div
                      className={cn(
                        "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent",
                        isSelected && "bg-accent/60"
                      )}
                    >
                      <button
                        type="button"
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        onClick={() => {
                          onChange(opt.label);
                          setOpen(false);
                        }}
                      >
                        <span
                          className={cn("size-2 shrink-0 rounded-full", siteLogPhaseAmpelClass[opt.ampel])}
                          aria-hidden
                        />
                        <span className="min-w-0 flex-1 truncate font-medium">{opt.label}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {opt.phases.length === 0
                            ? t("projects.siteLog.phases.noPhases")
                            : t("projects.siteLog.entries.tradePickerPercent", { percent: opt.percent })}
                        </span>
                      </button>
                      {opt.phases.length > 0 ? (
                        <button
                          type="button"
                          className="shrink-0 rounded px-1 text-[10px] text-muted-foreground hover:bg-muted"
                          aria-expanded={isExpanded}
                          aria-label={t("projects.siteLog.entries.tradePickerTogglePhases")}
                          onClick={() =>
                            setExpandedId((prev) => (prev === opt.sectionId ? null : opt.sectionId))
                          }
                        >
                          {isExpanded ? "−" : "+"}
                        </button>
                      ) : null}
                    </div>
                    {isExpanded && opt.phases.length > 0 ? (
                      <ul className="mb-1 ml-4 space-y-0.5 border-l border-border/60 pl-2">
                        {opt.phases.map((phase) => (
                          <li
                            key={phase.id}
                            className="flex items-center gap-1.5 py-0.5 text-[11px] text-muted-foreground"
                          >
                            <span
                              className={cn(
                                "size-1.5 shrink-0 rounded-full",
                                siteLogPhaseStatusDotClass[phase.status]
                              )}
                              aria-hidden
                            />
                            <span className="min-w-0 flex-1 truncate">{phase.name}</span>
                            <span className="shrink-0">
                              {t(`projects.siteLog.phases.status.${phase.status}`)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </PopoverContent>
        ) : null}
      </Popover>

      {matched ? (
        <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <span
            className={cn("size-2 rounded-full", siteLogPhaseAmpelClass[matched.ampel])}
            aria-hidden
          />
          {t("projects.siteLog.entries.tradePickerLinked", { percent: matched.percent })}
        </p>
      ) : null}
    </div>
  );
}
