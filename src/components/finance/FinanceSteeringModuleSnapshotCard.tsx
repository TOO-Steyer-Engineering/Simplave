"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";

type Props = {
  title: string;
  children: ReactNode;
  href?: string;
  ctaLabel?: string;
  state?: "ok" | "limited" | "unavailable";
  notice?: string;
};

export function FinanceSteeringModuleSnapshotCard({
  title,
  children,
  href,
  ctaLabel,
  state,
  notice,
}: Props) {
  return (
    <article className="ui-section-muted flex h-full flex-col gap-2 p-3">
      <h3 className="text-xs font-semibold text-[var(--shell-text-primary)]">{title}</h3>
      {state === "limited" && notice ? (
        <p className="ui-alert-warning py-1.5 text-[11px] leading-snug">{notice}</p>
      ) : null}
      {state === "unavailable" && notice ? (
        <p className="text-xs text-muted-foreground">{notice}</p>
      ) : null}
      <div className="min-h-0 flex-1 text-sm text-[var(--shell-text-secondary)]">{children}</div>
      {href && ctaLabel ? (
        <Link href={href} className={shellInlineLinkClasses("mt-auto shrink-0 text-xs")}>
          {ctaLabel}
        </Link>
      ) : null}
    </article>
  );
}
