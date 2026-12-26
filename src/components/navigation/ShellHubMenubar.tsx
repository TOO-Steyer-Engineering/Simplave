"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Menubar } from "@/components/ui/menubar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { isShellHubNavItemActive } from "@/components/navigation/shell-hub-nav-utils";

export type ShellHubMenubarItem = { href: string; label: string };

type ShellHubMenubarProps = {
  items: ShellHubMenubarItem[];
  pathname: string | null;
  className?: string;
  /** Schmale Viewports: Tabs umbrechen statt horizontal scrollen. */
  wrapOnMobile?: boolean;
  /** Mobile: kompaktes Dropdown statt mehrzeiliger Tab-Leiste. */
  mobileSelect?: boolean;
  /** Volle Breite: Tabs gleichmäßig verteilen (Desktop). */
  stretchTabs?: boolean;
};

/**
 * Flache Hub-Navigation im Shadcn-Menubar-Look (ohne Dropdowns).
 * Styling: `.ui-shell-hub-menubar*` in `globals.css`.
 */
export function ShellHubMenubar({
  items,
  pathname,
  className,
  wrapOnMobile = false,
  mobileSelect = false,
  stretchTabs = false,
}: ShellHubMenubarProps) {
  const router = useRouter();

  if (items.length === 0) return null;

  const activeHref =
    items.find((item) => isShellHubNavItemActive(item.href, pathname))?.href ??
    items[0]?.href ??
    "";

  const menubar = (
    <Menubar
      className={cn(
        "ui-shell-hub-menubar gap-px rounded-[5px] p-px shadow-none",
        stretchTabs ? "w-full max-w-none" : "max-w-full",
        stretchTabs && "ui-shell-hub-menubar--stretch",
        mobileSelect
          ? "h-7 overflow-x-visible"
          : wrapOnMobile
            ? "ui-shell-hub-menubar--wrap h-auto min-h-7 flex-wrap overflow-x-visible md:h-7 md:flex-nowrap md:overflow-x-visible"
            : "h-7 overflow-x-auto",
      )}
    >
      {items.map(({ href, label }) => {
        const active = isShellHubNavItemActive(href, pathname);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            title={label}
            className={cn(
              "ui-shell-hub-menubar-item",
              stretchTabs && "ui-shell-hub-menubar-item--stretch",
              active && "ui-shell-hub-menubar-item--active",
            )}
          >
            {label}
          </Link>
        );
      })}
    </Menubar>
  );

  if (mobileSelect) {
    return (
      <nav
        aria-label="Bereichs-Navigation"
        className={cn("min-w-0", stretchTabs && "w-full", className)}
      >
        <div className="md:hidden">
          <Select
            value={activeHref}
            onValueChange={(value) => {
              if (value && value !== activeHref) router.push(value);
            }}
          >
            <SelectTrigger size="sm" className="ui-shell-hub-mobile-select h-7 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="start" positionerClassName="z-50">
              {items.map(({ href, label }) => (
                <SelectItem key={href} value={href}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className={cn("hidden md:block", stretchTabs && "w-full")}>{menubar}</div>
      </nav>
    );
  }

  return (
    <nav aria-label="Bereichs-Navigation" className={cn("min-w-0", stretchTabs && "w-full", className)}>
      {menubar}
    </nav>
  );
}
