"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { cn } from "@/lib/utils";

const sidebarNavTextClass = "text-[var(--shell-text-primary)]";

const sidebarLinkActiveClass =
  "border-[var(--vert-tab-active-border)] bg-[var(--vert-tab-active-bg)] font-semibold shadow-sm ring-1 ring-[color-mix(in_srgb,var(--company-primary)_16%,transparent)]";

function sidebarNavLinkClass(isActive: boolean, className?: string) {
  return buttonClasses({
    variant: "outline",
    className: cn(
      sidebarNavTextClass,
      "h-auto w-full justify-start rounded-md font-normal whitespace-normal hover:text-[var(--shell-text-primary)]",
      isActive && sidebarLinkActiveClass,
      className,
    ),
  });
}

function sidebarNavSectionClass(isOpen: boolean, className?: string) {
  return buttonClasses({
    variant: "outline",
    className: cn(
      sidebarNavTextClass,
      "h-auto w-full justify-between rounded-md text-left text-xs font-semibold uppercase tracking-wider whitespace-normal hover:text-[var(--shell-text-primary)]",
      isOpen && "rounded-b-none border-b-transparent",
      className,
    ),
  });
}

const STORAGE_KEY = "easyerp.sidebar.openSectionId";
const LEGACY_STORAGE_KEY = "easyerp.sidebar.openSections";

/** Einheitliche Abstände für die Hierarchie (ui_spec: spacing_and_indentation) */
const INDENT_LEVEL_2 = "pl-4";
const INDENT_LEVEL_3 = "ml-4 pl-2";

export type SidebarItem = {
  href: string;
  label: React.ReactNode;
  /** Pfad-Präfix(e): Wenn gesetzt, ist das Item aktiv für alle pathname unter diesen Präfixen (VT-03, Vertical Tree / Hub). Unterstützt mehrere Präfixe für Routen mit unterschiedlichen Pfadstrukturen (z. B. /company und /settings/company). */
  pathPrefix?: string | string[];
  /** Wenn true, ist das Item nur bei exakter Pfadübereinstimmung aktiv (kein Prefix-Match). Nötig für Hub-Roots wie /dashboard, die Präfix vieler Untermodule sind. */
  exact?: boolean;
  subItems?: { href: string; label: React.ReactNode }[];
  /** Optional HoverCard on the nav link (e.g. IA hints for finance entries). */
  hoverCard?: { title: string; body: string };
};

export type SidebarSection = {
  id: string;
  label: string;
  baseHref?: string;
  icon?: React.ReactNode;
  items: SidebarItem[];
};

type SidebarNavProps = {
  sections: SidebarSection[];
};

function hrefMatchesPath(href: string, pathname: string): boolean {
  if (pathname === href) return true;
  if (href === "/") return false;
  return pathname.startsWith(href + "/");
}

/** Prüft ob pathname zu einem der pathPrefix(e) gehört (für Vertical Trees / Hub-Seiten, VT-03) */
function pathPrefixMatches(pathPrefix: string | string[] | undefined, pathname: string): boolean {
  if (!pathPrefix) return false;
  const prefixes = Array.isArray(pathPrefix) ? pathPrefix : [pathPrefix];
  for (const p of prefixes) {
    if (!p || p === "/") continue;
    if (pathname === p || pathname.startsWith(p + "/")) return true;
  }
  return false;
}

/**
 * Ermittelt die längste (spezifischste) übereinstimmende href in einer Sektion.
 * Berücksichtigt: exact match, prefix match, pathPrefix (VT-03: Child-/Hub-/Detail-Routen)
 */
export function getActiveItemHrefInSection(
  section: SidebarSection,
  pathname: string
): string | null {
  let bestHref: string | null = null;
  let bestLen = 0;

  for (const item of section.items) {
    const href = typeof item.href === "string" ? item.href : "";
    const prefix = item.pathPrefix;

    if (item.exact) {
      if (pathname === href && href.length > bestLen) {
        bestHref = href;
        bestLen = href.length;
      }
      continue;
    }

    if (pathname === href) {
      if (href.length > bestLen) {
        bestHref = href;
        bestLen = href.length;
      }
    } else if (href !== "/" && pathname.startsWith(href + "/") && href.length > bestLen) {
      bestHref = href;
      bestLen = href.length;
    } else if (prefix && pathPrefixMatches(prefix, pathname)) {
      const hrefIsPrefix = pathname === href || pathname.startsWith(href + "/");
      const prefixArr = Array.isArray(prefix) ? prefix : [prefix];
      const maxPrefixLen = prefixArr.length > 0 ? Math.max(...prefixArr.map((p) => p.length)) : 0;
      const spec = maxPrefixLen + (hrefIsPrefix ? 10000 : 0);
      if (spec > bestLen) {
        bestHref = href;
        bestLen = spec;
      }
    }

    for (const sub of item.subItems ?? []) {
      if (hrefMatchesPath(sub.href, pathname) && sub.href.length > bestLen) {
        bestHref = sub.href;
        bestLen = sub.href.length;
      }
    }
  }
  return bestHref;
}

/** Route-aware: ermittelt die Sektion, die den Pfad enthält (für Accordion initial open) */
export function getSectionContainingPath(
  sections: SidebarSection[],
  pathname: string
): string | null {
  for (const section of sections) {
    if (getActiveItemHrefInSection(section, pathname)) return section.id;
  }
  return null;
}

function SidebarItemLink({
  href,
  isActive,
  className,
  children,
  hoverCard,
}: {
  href: string;
  isActive: boolean;
  className?: string;
  children: React.ReactNode;
  hoverCard?: { title: string; body: string };
}) {
  const linkClassName = sidebarNavLinkClass(isActive, className);

  if (!hoverCard) {
    return (
      <Link href={href} aria-current={isActive ? "page" : undefined} className={linkClassName}>
        {children}
      </Link>
    );
  }

  return (
    <HoverCard>
      <HoverCardTrigger
        delay={10}
        closeDelay={100}
        render={<Link href={href} aria-current={isActive ? "page" : undefined} className={linkClassName} />}
      >
        {children}
      </HoverCardTrigger>
      <HoverCardContent
        side="right"
        align="start"
        sideOffset={8}
        className="flex w-64 flex-col gap-0.5"
      >
        <div className="font-semibold">{hoverCard.title}</div>
        <div className="text-xs text-muted-foreground">{hoverCard.body}</div>
      </HoverCardContent>
    </HoverCard>
  );
}

function loadPersistedSectionId(sections: SidebarSection[]): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const id = raw.replace(/^"|"$/g, "");
      if (sections.some((s) => s.id === id)) return id;
    }
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy) as Record<string, boolean>;
      const firstOpen = sections.find((s) => parsed[s.id]);
      if (firstOpen) return firstOpen.id;
    }
  } catch {
    /* ignore */
  }
  return null;
}

function savePersistedSectionId(id: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (id) localStorage.setItem(STORAGE_KEY, JSON.stringify(id));
    else localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export function SidebarNav({ sections }: SidebarNavProps) {
  const pathname = usePathname();
  const activeSectionId = useMemo(
    () => getSectionContainingPath(sections, pathname ?? ""),
    [sections, pathname]
  );

  /** Verhindert Accordion-Reset bei jeder neuen `sections`-Array-Referenz vom Server. */
  const sectionKey = useMemo(() => sections.map((s) => s.id).join("|"), [sections]);

  const [openSectionId, setOpenSectionId] = useState<string | null>(() =>
    activeSectionId ?? sections[0]?.id ?? null
  );

  const sectionsRef = useRef(sections);
  sectionsRef.current = sections;

  useEffect(() => {
    const secs = sectionsRef.current;
    const persisted = loadPersistedSectionId(secs);
    const next = activeSectionId ?? persisted ?? (secs[0]?.id ?? null);
    setOpenSectionId(next);
    if (activeSectionId) savePersistedSectionId(activeSectionId);
  }, [activeSectionId, pathname, sectionKey]);

  // Genau eine geöffnete Hauptkategorie: Klick auf andere schließt die vorherige.
  // Klick auf dieselbe wie zuvor: zuklappen → wieder Sektion der aktuellen Route (oder erste).
  const isSectionOpen = (id: string) => openSectionId === id;

  const toggle = useCallback((id: string) => {
    setOpenSectionId((prev) => {
      const first = sectionsRef.current[0]?.id ?? null;
      if (prev === id) {
        const fallback = activeSectionId ?? first;
        savePersistedSectionId(fallback);
        return fallback;
      }
      savePersistedSectionId(id);
      return id;
    });
  }, [activeSectionId]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent, id: string) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggle(id);
      }
    },
    [toggle]
  );

  return (
    <nav
      className="space-y-5 p-3 text-[var(--shell-text-primary)]"
      aria-label="Main navigation"
    >
      {sections.map((section) => {
        const isOpen = isSectionOpen(section.id);
        const contentId = `sidebar-section-${section.id}`;
        const activeHref = pathname
          ? getActiveItemHrefInSection(section, pathname)
          : null;

        // SBF-05: Sektion mit nur einem Eintrag (ohne Unterpunkte) wird zum direkten
        // Link auf diesen Eintrag – kein Aufklappen nötig (z. B. Dashboard → Übersicht,
        // Planung → Kalender). Klick auf den Gruppenkopf navigiert direkt zum Ziel.
        const singleItem =
          section.items.length === 1 && !(section.items[0]?.subItems?.length)
            ? section.items[0]
            : null;

        if (singleItem) {
          const isActive = activeHref === singleItem.href;
          return (
            <div key={section.id}>
              <Link
                href={singleItem.href}
                aria-current={isActive ? "page" : undefined}
                className={sidebarNavLinkClass(
                  isActive,
                  "gap-2 px-3 py-2.5 text-xs font-semibold uppercase tracking-wider",
                )}
              >
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  {section.icon}
                  <span className="truncate">{section.label}</span>
                </span>
              </Link>
            </div>
          );
        }

        return (
          <div
            key={section.id}
            className={`ui-shell-nav-group ${isOpen ? "ui-shell-nav-group--open" : ""}`}
          >
            <Button
              type="button"
              variant="outline"
              className={sidebarNavSectionClass(isOpen, "gap-2 px-3 py-2.5")}
              onClick={() => toggle(section.id)}
              onKeyDown={(e) => handleKeyDown(e, section.id)}
              aria-expanded={isOpen}
              aria-controls={contentId}
            >
              <span className="flex min-w-0 flex-1 items-center gap-2">
                {section.icon}
                <span className="truncate">{section.label}</span>
              </span>
              <span
                className={`ml-1 shrink-0 transition-transform duration-200 ${isOpen ? "rotate-0" : "-rotate-90"}`}
                aria-hidden
              >
                ▾
              </span>
            </Button>
            <div
              id={contentId}
              role="region"
              aria-label={section.label}
              hidden={!isOpen}
              className={isOpen ? "ui-shell-nav-group-panel" : ""}
            >
              <ul className="space-y-0.5 py-1.5 pr-2">
                {section.items.map((item) => {
                  const href = item.href;
                  const isActive = activeHref === href;
                  return (
                    <li key={href}>
                      <SidebarItemLink
                        href={href}
                        isActive={isActive}
                        hoverCard={item.hoverCard}
                        className={cn("py-2 pr-3 text-sm", INDENT_LEVEL_2, "pl-[13px]")}
                      >
                        {item.label}
                      </SidebarItemLink>
                      {item.subItems && item.subItems.length > 0 && (
                        <ul
                          className={`${INDENT_LEVEL_3} mt-0.5 space-y-0.5 border-l border-[var(--shell-border-subtle)]`}
                        >
                          {item.subItems.map((sub) => {
                            const subActive = activeHref === sub.href;
                            return (
                              <li key={sub.href}>
                                <Link
                                  className={sidebarNavLinkClass(
                                    subActive,
                                    "py-1.5 pl-[9px] pr-2 text-sm",
                                  )}
                                  href={sub.href}
                                  aria-current={subActive ? "page" : undefined}
                                >
                                  {sub.label}
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        );
      })}
    </nav>
  );
}
