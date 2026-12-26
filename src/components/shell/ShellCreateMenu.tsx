"use client";

import { Plus } from "lucide-react";
import { useT } from "@/i18n/useT";
import { useAreaCreate } from "@/components/shell/AreaCreateContext";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { SHELL_TAB_CHROME_ITEM_CLASS } from "@/components/nav/ContextTabs";
import { SIMPLAVE_DESKTOP_HEADER_ACTION_CLASS } from "@/lib/ui/simplave-breakpoints";
import { MOBILE_TAB_ITEM_CLASS } from "@/lib/ui/mobile-viewport";
import {
  SIDEBAR_HEADER_CHROME_NARROW_CREATE_LABEL_CLASS,
  SIDEBAR_HEADER_CHROME_NARROW_CREATE_TRIGGER_CLASS,
  SIDEBAR_HEADER_CHROME_NARROW_CREATE_WIDTH_CLASS,
  SIDEBAR_HEADER_CHROME_NARROW_CREATE_WRAP_CLASS,
} from "@/lib/nav/sidebar-compact-layout";
import { cn } from "@/lib/utils";

/** Outline-Chrome für Shell-Header-Buttons (Erstellen, Dashboard-Anpassen, …). */
export const SHELL_HEADER_CHROME_BUTTON_CLASS = cn(
  "group inline-flex w-max items-center justify-center gap-1.5",
  SHELL_TAB_CHROME_ITEM_CLASS,
  "border-border bg-transparent text-foreground shadow-none",
  "hover:bg-muted hover:text-foreground",
  "focus:bg-muted focus:text-foreground",
  "data-open:bg-muted data-open:text-foreground data-open:hover:bg-muted data-open:focus:bg-muted",
  "data-popup-open:bg-muted data-popup-open:text-foreground data-popup-open:hover:bg-muted",
);

/**
 * Sidebar-Erstellen: gleiche Typo wie Header-Chrome, ohne Default-Kante/Fläche.
 * Hover und geöffnetes Menü behalten die gedämpfte Fläche.
 */
export const SHELL_CREATE_MENU_TRIGGER_CLASS = cn(
  "group inline-flex w-max items-center justify-center gap-1.5",
  SHELL_TAB_CHROME_ITEM_CLASS,
  "border-transparent bg-transparent text-foreground shadow-none",
  "hover:bg-muted hover:text-foreground",
  "focus:bg-muted focus:text-foreground",
  "data-open:bg-muted data-open:text-foreground data-open:hover:bg-muted data-open:focus:bg-muted",
  "data-popup-open:bg-muted data-popup-open:text-foreground data-popup-open:hover:bg-muted",
);

export function ShellCreateMenu({
  className,
  variant = "sidebar",
}: {
  className?: string;
  variant?: "sidebar" | "tab" | "header";
}) {
  const t = useT();
  const { actions, openAction } = useAreaCreate();

  if (actions.length === 0) return null;

  if (variant === "tab") {
    return (
      <div data-shell-create-menu className="flex min-h-[44px] min-w-0 flex-1">
        <NavigationMenu align="start" className="flex h-full w-full max-w-none">
          <NavigationMenuList className="h-full w-full gap-0">
            <NavigationMenuItem className="h-full w-full">
              <NavigationMenuTrigger
                hideChevron
                className={cn(
                  MOBILE_TAB_ITEM_CLASS,
                  "h-full w-full flex-col border-0 bg-transparent shadow-none",
                  "hover:bg-transparent data-popup-open:bg-transparent",
                )}
              >
                <span
                  className="flex size-9 items-center justify-center rounded-[5px] bg-[var(--theme-brand-primary)] text-[var(--fg-on-accent)]"
                  aria-hidden
                >
                  <Plus className="size-5" strokeWidth={2} />
                </span>
                <span className="max-w-full truncate text-[var(--color-neutral-700,var(--shell-text-muted))]">
                  {t("nav.simplave.create")}
                </span>
              </NavigationMenuTrigger>
              <NavigationMenuContent className="min-w-[14rem] p-1">
                <ul className="flex flex-col gap-0.5">
                  {actions.map((action) => (
                    <li key={action.id}>
                      <NavigationMenuLink
                        className="cursor-pointer"
                        render={
                          <button
                            type="button"
                            onClick={() => {
                              openAction(action.id);
                            }}
                          />
                        }
                      >
                        {t(action.labelKey)}
                      </NavigationMenuLink>
                    </li>
                  ))}
                </ul>
              </NavigationMenuContent>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
      </div>
    );
  }

  if (variant === "header") {
    return (
      <div data-shell-create-menu data-variant="header" className={cn("shrink-0 flex-none", className)}>
        <NavigationMenu align="start" className="w-auto max-w-none flex-none">
          <NavigationMenuList className="w-auto gap-0">
            <NavigationMenuItem className="w-auto">
              <NavigationMenuTrigger
                className={cn(
                  SIMPLAVE_DESKTOP_HEADER_ACTION_CLASS,
                  "w-auto justify-center gap-1.5 py-0 font-medium",
                  // CTA: volle Themenfarbe, hebt sich von den Outline-Knöpfen der Zeile ab.
                  "border-transparent bg-[var(--theme-button-primary-bg)] text-[var(--fg-on-accent)] shadow-sm",
                  "hover:bg-[color-mix(in_srgb,var(--theme-button-primary-bg)_88%,black)] hover:text-[var(--fg-on-accent)]",
                  "focus:bg-[var(--theme-button-primary-bg)] focus:text-[var(--fg-on-accent)]",
                  // Geöffnet (auch beim Überfahren/Fokus): dunklere Themenfarbe statt der grauen Fläche
                  // der Menü-Grundform, sonst steht weiße Schrift auf Hellgrau.
                  "data-popup-open:bg-[color-mix(in_srgb,var(--theme-button-primary-bg)_88%,black)] data-popup-open:text-[var(--fg-on-accent)]",
                  "data-popup-open:hover:bg-[color-mix(in_srgb,var(--theme-button-primary-bg)_88%,black)] data-popup-open:focus:bg-[color-mix(in_srgb,var(--theme-button-primary-bg)_88%,black)]",
                  "data-open:bg-[color-mix(in_srgb,var(--theme-button-primary-bg)_88%,black)] data-open:text-[var(--fg-on-accent)]",
                  "data-open:hover:bg-[color-mix(in_srgb,var(--theme-button-primary-bg)_88%,black)] data-open:focus:bg-[color-mix(in_srgb,var(--theme-button-primary-bg)_88%,black)]",
                )}
              >
                <Plus className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>{t("common.create")}</span>
              </NavigationMenuTrigger>
              <NavigationMenuContent className="min-w-[14rem] p-1">
                <ul className="flex flex-col gap-0.5">
                  {actions.map((action) => (
                    <li key={action.id}>
                      <NavigationMenuLink
                        className="cursor-pointer"
                        render={
                          <button
                            type="button"
                            onClick={() => {
                              openAction(action.id);
                            }}
                          />
                        }
                      >
                        {t(action.labelKey)}
                      </NavigationMenuLink>
                    </li>
                  ))}
                </ul>
              </NavigationMenuContent>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
      </div>
    );
  }

  return (
    <div
      data-shell-create-menu
      className={cn(SIDEBAR_HEADER_CHROME_NARROW_CREATE_WRAP_CLASS, className)}
    >
      <NavigationMenu
        align="start"
        className={SIDEBAR_HEADER_CHROME_NARROW_CREATE_WIDTH_CLASS}
      >
        <NavigationMenuList className={cn("gap-0", SIDEBAR_HEADER_CHROME_NARROW_CREATE_WIDTH_CLASS)}>
          <NavigationMenuItem className={SIDEBAR_HEADER_CHROME_NARROW_CREATE_WIDTH_CLASS}>
            <NavigationMenuTrigger
              className={cn(
                SHELL_CREATE_MENU_TRIGGER_CLASS,
                SIDEBAR_HEADER_CHROME_NARROW_CREATE_TRIGGER_CLASS,
              )}
            >
              <Plus className="size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              <span className={SIDEBAR_HEADER_CHROME_NARROW_CREATE_LABEL_CLASS}>{t("common.create")}</span>
            </NavigationMenuTrigger>
            <NavigationMenuContent className="min-w-[14rem] p-1">
              <ul className="flex flex-col gap-0.5">
                {actions.map((action) => (
                  <li key={action.id}>
                    <NavigationMenuLink
                      className="cursor-pointer"
                      render={
                        <button
                          type="button"
                          onClick={() => {
                            openAction(action.id);
                          }}
                        />
                      }
                    >
                      {t(action.labelKey)}
                    </NavigationMenuLink>
                  </li>
                ))}
              </ul>
            </NavigationMenuContent>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    </div>
  );
}
