"use client";

import Link from "next/link";
import { BrowseScopePopoverTrigger } from "@/components/ui/browse-scope-popover-trigger";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

type Props = {
  financePlusEnabled: boolean;
};

export function ReceivablesReportingScopePopover({ financePlusEnabled }: Props) {
  const t = useT();
  const scopeLabel = t("finance.receivablesReporting.filtersTitle");

  const links = [
    { href: Routes.finance.openItems, label: t("financeReceivablesReporting.operationsStripWorklist") },
    {
      href: `${Routes.finance.openItems}?dunning=1`,
      label: t("financeReceivablesReporting.operationsStripDunning"),
      tone: "amber" as const,
    },
    {
      href: `${Routes.finance.openItems}?overdue=1`,
      label: t("financeReceivablesReporting.operationsStripOverdue"),
    },
    {
      href: `${Routes.finance.openItems}?dueSlice=due_soon`,
      label: t("financeReceivablesReporting.operationsStripDueSoon"),
      tone: "emerald" as const,
    },
    {
      href: `${Routes.finance.openItems}?priority=high`,
      label: t("financeReceivablesReporting.operationsStripPriorityHigh"),
      tone: "rose" as const,
    },
    ...(financePlusEnabled
      ? [
          {
            href: Routes.finance.receivablesAnalytics,
            label: t("financeReceivablesReporting.operationsStripPlusAnalytics"),
            tone: "emerald" as const,
          },
        ]
      : []),
  ];

  return (
    <Popover>
      <BrowseScopePopoverTrigger ariaLabel={scopeLabel} filtersActive={false} />
      <PopoverContent
        className="w-80 max-w-[calc(100vw-2rem)]"
        align="end"
        side="bottom"
        sideOffset={8}
      >
        <PopoverHeader>
          <PopoverTitle>{scopeLabel}</PopoverTitle>
        </PopoverHeader>

        <p className="text-xs text-muted-foreground">
          {t("finance.receivablesReporting.filtersIntro")}
        </p>

        <div className="flex flex-col gap-1.5">
          {links.map((link) => (
            <Button
              key={link.href}
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href={link.href} />}
              className={cn(
                "h-7 w-full justify-start truncate px-2.5 text-xs",
                link.tone === "amber" && "border-[var(--status-warn-border)] text-[var(--status-warn-fg)]",
                link.tone === "emerald" &&
                  "border-[var(--status-ok-border)] text-[var(--status-ok-fg)]",
                link.tone === "rose" && "border-[var(--status-bad-border)] text-[var(--status-bad-fg)]",
              )}
            >
              {link.label}
            </Button>
          ))}
        </div>

        <p className="border-t border-border/60 pt-2 text-xs text-muted-foreground">
          {t("finance.receivablesReporting.filtersFooterNote")}
        </p>
      </PopoverContent>
    </Popover>
  );
}
