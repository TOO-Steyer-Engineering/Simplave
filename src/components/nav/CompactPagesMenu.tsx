"use client";

import Link from "next/link";
import { useT } from "@/i18n/useT";
import type { NavSiblingGroup } from "@/lib/nav/collect-nav-siblings";
import { cn } from "@/lib/utils";

function siblingTabClass(isActive: boolean): string {
  return cn(
    "relative z-[1] inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
    isActive
      ? "bg-muted text-foreground shadow-sm"
      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
  );
}

function CompactPagesLinks({
  group,
  withSeparator,
}: {
  group: NavSiblingGroup;
  withSeparator: boolean;
}) {
  return (
    <>
      {group.siblings.map((sibling) => {
        const isActive = sibling.href === group.currentHref;
        return (
          <Link
            key={sibling.href}
            href={sibling.href}
            aria-current={isActive ? "page" : undefined}
            className={siblingTabClass(isActive)}
          >
            {sibling.label || sibling.href}
          </Link>
        );
      })}
      {withSeparator ? (
        <span
          aria-hidden
          data-slot="pages-separator"
          className="mx-1 my-1 w-px shrink-0 self-stretch bg-[color:var(--shell-border-strong)]"
        />
      ) : null}
    </>
  );
}

export function CompactPagesMenu({
  group,
  embedded = false,
}: {
  group: NavSiblingGroup;
  embedded?: boolean;
}) {
  const t = useT();

  if (embedded) {
    return (
      <div className="hidden md:contents">
        <CompactPagesLinks group={group} withSeparator />
      </div>
    );
  }

  return (
    <div className="sticky top-0 z-20 -mx-4 mb-4 shrink-0 bg-[var(--shell-main-bg)] px-4">
      <nav
        className="mb-0 flex flex-wrap gap-1 rounded-lg border border-[color:var(--shell-border-strong)] bg-background/95 p-1"
        aria-label={t("nav.density.pagesMenu")}
      >
        <CompactPagesLinks group={group} withSeparator={false} />
      </nav>
    </div>
  );
}

/** Kompakt navigiert nur noch über die Sidebar — keine doppelte Canvas-Seitenleiste. */
export function CompactPagesHost() {
  return null;
}
