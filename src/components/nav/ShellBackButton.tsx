"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

import { useT } from "@/i18n/useT";
import { flattenNavLinks, visibleModuleAreas } from "@/lib/nav/module-areas";
import { moduleSubpageLinks } from "@/lib/nav/module-subpages";
import { resolveRecentDestinations } from "@/lib/nav/recent-destinations";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";

/**
 * „‹ Vertrieb › Aufträge“: führt zur zuletzt besuchten Seite dieser Sitzung zurück, mit Reiter
 * und Filtern aus der Adresse. Ohne bekannten Namen heißt der Knopf schlicht „Zurück“.
 */
export function ShellBackButton({
  href,
  sections,
  variant = "chip",
}: {
  href: string;
  sections: readonly SidebarSection[];
  /** „rail“: Symbol mit kurzer Beschriftung für die iPad-Leiste. */
  variant?: "chip" | "rail";
}) {
  const t = useT();
  const label = useMemo(() => {
    const areas = visibleModuleAreas(sections);
    const navLinks = [...flattenNavLinks(sections), ...moduleSubpageLinks(t)];
    return resolveRecentDestinations([href], { areas, navLinks, t, limit: 1 })[0]?.label ?? null;
  }, [href, sections, t]);

  if (variant === "rail") {
    return (
      <Link
        href={href}
        data-shell-back
        title={label ?? t("common.back")}
        aria-label={label ?? t("common.back")}
        className="mt-1.5 flex w-[calc(100%-8px)] flex-col items-center gap-1 rounded-[5px] border border-[var(--color-divider)] px-0.5 py-1.5 text-[9.5px] leading-none text-[var(--theme-link)] no-underline hover:bg-[var(--color-neutral-200)]"
      >
        <ChevronLeft className="size-5" strokeWidth={1.5} aria-hidden />
        <span className="max-w-full truncate">{t("common.back")}</span>
      </Link>
    );
  }

  return (
    <Link
      href={href}
      data-shell-back
      title={t("common.back")}
      className="inline-flex h-7 max-w-[16rem] shrink-0 items-center gap-1 rounded-[5px] border border-[var(--shell-border-subtle)] pr-2.5 pl-1.5 text-[13px] text-[var(--theme-link)] no-underline hover:bg-[var(--shell-muted-bg)]"
    >
      <ChevronLeft className="size-4 shrink-0" aria-hidden />
      <span className="truncate">{label ?? t("common.back")}</span>
    </Link>
  );
}
