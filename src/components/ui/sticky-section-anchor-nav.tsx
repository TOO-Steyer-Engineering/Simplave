"use client";

import { useEffect, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { prefersReducedMotion, tabIndicatorTransitionStyle } from "@/lib/ui/tab-indicator";
import { useSlidingTabIndicator } from "@/lib/ui/use-sliding-tab-indicator";
import { useNavDensityContext } from "@/lib/nav/nav-density-context";
import { cn } from "@/lib/utils";

function CompactStickyLeading({
  anchors: _anchors,
}: {
  anchors: readonly StickySectionAnchor[];
}) {
  // Kompakt: Seitenwechsel läuft über die Sidebar, keine doppelte Pill-Leiste.
  return null;
}

export type StickySectionAnchor = {
  id: string;
  label: string;
  /** Route statt In-Page-Hash (z. B. Settings-Cluster, gleicher Look wie Umsatz → Gewinn). */
  href?: string;
  icon?: ReactNode;
};

type Props = {
  anchors: readonly StickySectionAnchor[];
  activeId: string;
  ariaLabel: string;
  onAnchorClick?: (event: MouseEvent<HTMLAnchorElement | HTMLButtonElement>, id: string) => void;
  className?: string;
  /** false: nur Pill-Chrome, ohne sticky Shell-Ausgleich (In-Page-Tabs). */
  sticky?: boolean;
  /** Erstes Kind in der nav (Tests / Override). */
  leading?: ReactNode;
};

function tabClassName(isActive: boolean): string {
  return cn(
    "relative z-[1] inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
    isActive
      ? "bg-muted text-foreground shadow-sm md:bg-transparent md:shadow-none"
      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
  );
}

function navClassName(className?: string): string {
  return cn(
    "relative mb-4 flex flex-wrap gap-1 rounded-lg border border-[color:var(--shell-border-strong)] bg-background/95 p-1 backdrop-blur supports-[backdrop-filter]:bg-background/80",
    className,
  );
}

/**
 * Sticky Anker-/Tab-Leiste für Shell-One-Pager (Vorlage: Umsatz → Gewinn).
 * Wrapper mit -mx-4 gleicht Shell-Padding aus, damit sticky im Scroll-Container greift.
 */
export function StickySectionAnchorNav({
  anchors,
  activeId,
  ariaLabel,
  onAnchorClick,
  className,
  sticky = true,
  leading,
}: Props) {
  const { containerRef, indicator } = useSlidingTabIndicator(activeId);
  const density = useNavDensityContext();

  useEffect(() => {
    if (!density) return;
    density.registerStickyNav();
    return () => density.unregisterStickyNav();
  }, [density]);

  const autoLeading = leading ?? (density ? <CompactStickyLeading anchors={anchors} /> : null);

  const nav = (
    <nav
      ref={containerRef}
      className={navClassName(sticky ? undefined : className)}
      aria-label={ariaLabel}
    >
      <span
        aria-hidden
        data-slot="sliding-tab-indicator"
        className="pointer-events-none absolute hidden rounded-md bg-muted shadow-sm md:block"
        style={
          indicator
            ? {
                left: indicator.left,
                top: indicator.top,
                width: indicator.width,
                height: indicator.height,
                transition: tabIndicatorTransitionStyle(prefersReducedMotion()),
              }
            : undefined
        }
      />
      {autoLeading}
      {anchors.map((anchor) => {
        const isActive = activeId === anchor.id;
        const body = (
          <>
            {anchor.icon}
            {anchor.label}
          </>
        );
        if (anchor.href) {
          return (
            <Link
              key={anchor.id}
              href={anchor.href}
              aria-current={isActive ? "page" : undefined}
              className={tabClassName(isActive)}
            >
              {body}
            </Link>
          );
        }
        if (onAnchorClick) {
          return (
            <button
              key={anchor.id}
              type="button"
              aria-current={isActive ? "true" : undefined}
              className={tabClassName(isActive)}
              onClick={(event) => onAnchorClick(event, anchor.id)}
            >
              {body}
            </button>
          );
        }
        return (
          <a
            key={anchor.id}
            href={`#${anchor.id}`}
            aria-current={isActive ? "location" : undefined}
            className={tabClassName(isActive)}
          >
            {body}
          </a>
        );
      })}
    </nav>
  );

  if (!sticky) return nav;

  return (
    <div
      className={cn(
        "sticky top-0 z-20 -mx-4 shrink-0 bg-[var(--shell-main-bg)] px-4",
        className,
      )}
    >
      {nav}
    </div>
  );
}
