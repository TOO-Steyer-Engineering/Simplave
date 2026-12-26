"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

type Props = {
  id?: string;
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  badge?: ReactNode;
  children: ReactNode;
  className?: string;
};

export function FinanceSteeringCollapsibleSection({
  id,
  title,
  subtitle,
  defaultOpen = false,
  badge,
  children,
  className,
}: Props) {
  const [open, setOpen] = useState(defaultOpen);

  useEffect(() => {
    if (!id) return;
    const syncFromHash = () => {
      if (window.location.hash === `#${id}`) setOpen(true);
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, [id]);

  return (
    <Collapsible
      id={id}
      open={open}
      onOpenChange={setOpen}
      className={cn("ui-section overflow-hidden", className)}
    >
      <CollapsibleTrigger className="flex w-full items-start gap-2 px-4 py-3 text-left outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50">
        <ChevronDown
          className={cn(
            "mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180",
          )}
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold ui-text-strong">{title}</span>
            {badge}
          </div>
          {subtitle ? <p className="mt-0.5 text-xs ui-text-muted">{subtitle}</p> : null}
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent className="border-t border-[var(--shell-border-subtle)] px-4 py-4">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}
