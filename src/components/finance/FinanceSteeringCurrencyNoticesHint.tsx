"use client";

import { Info } from "lucide-react";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";

type Props = {
  title: string;
  notices: readonly string[];
};

export function FinanceSteeringCurrencyNoticesHint({ title, notices }: Props) {
  if (notices.length === 0) return null;

  return (
    <HoverCard>
      <HoverCardTrigger
        className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-[5px] text-[var(--shell-text-muted)] transition-colors hover:bg-[var(--shell-muted-bg)] hover:text-[var(--shell-text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-focus-ring)]"
        aria-label={title}
      >
        <Info className="size-4" aria-hidden />
      </HoverCardTrigger>
      <HoverCardContent
        side="bottom"
        align="end"
        className="w-80 max-w-[min(20rem,calc(100vw-2rem))] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-3 text-xs text-[var(--shell-text-secondary)] shadow-sm ring-0"
      >
        <p className="mb-2 font-medium ui-text-strong">{title}</p>
        <ul className="space-y-1.5 leading-relaxed">
          {notices.map((notice, i) => (
            <li key={i}>{notice}</li>
          ))}
        </ul>
      </HoverCardContent>
    </HoverCard>
  );
}
