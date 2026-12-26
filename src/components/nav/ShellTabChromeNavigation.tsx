"use client";

import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { HorizontalTabsOverflowScroll } from "@/components/nav/HorizontalTabsOverflowScroll";
import {
  SHELL_CONTEXT_TABS_LIST_CLASS,
  SHELL_TAB_CHROME_ACTIVE_SURFACE,
} from "@/components/nav/shell-tab-chrome-styles";
import { useSimplaveLayout } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

export type ShellTabChromeItem = {
  id: string;
  label: string;
  /** Hover-Dropdown wie Shell-Erstellen / shadcn Navigation Menu. */
  children?: Array<{ id: string; label: string }>;
};

export const SHELL_CONTEXT_NAV_LINK_CLASS = cn(
  "h-7 min-h-7 max-h-7 shrink-0 rounded-lg border border-transparent px-2.5 py-0.5",
  "text-sm font-medium leading-none whitespace-nowrap text-foreground",
  "flex-none w-max cursor-pointer shadow-none",
  "hover:bg-transparent hover:text-foreground focus:bg-transparent focus:text-foreground",
  "data-active:bg-[color-mix(in_srgb,var(--theme-brand-secondary)_22%,var(--shell-card-bg))] data-active:text-foreground",
  "dark:data-active:border-transparent dark:data-active:bg-[color-mix(in_srgb,var(--theme-brand-secondary)_28%,transparent)] dark:data-active:text-foreground",
);

export const SHELL_CONTEXT_NAV_MENU_TRIGGER_CLASS = cn(
  SHELL_CONTEXT_NAV_LINK_CLASS,
  "data-open:bg-[color-mix(in_srgb,var(--theme-brand-secondary)_22%,var(--shell-card-bg))] data-open:text-foreground",
  "data-popup-open:bg-[color-mix(in_srgb,var(--theme-brand-secondary)_22%,var(--shell-card-bg))] data-popup-open:text-foreground",
  "dark:data-open:border-transparent dark:data-open:bg-[color-mix(in_srgb,var(--theme-brand-secondary)_28%,transparent)]",
  "dark:data-popup-open:border-transparent dark:data-popup-open:bg-[color-mix(in_srgb,var(--theme-brand-secondary)_28%,transparent)]",
  "[&_svg]:size-3",
);

type ShellTabChromeNavigationProps = {
  items: ShellTabChromeItem[];
  activeId: string;
  onSelect: (id: string) => void;
  variant?: "shell" | "content";
  className?: string;
};

export function ShellTabChromeNavigation({
  items,
  activeId,
  onSelect,
  variant = "shell",
  className,
}: ShellTabChromeNavigationProps) {
  const inShell = variant === "shell";
  const layout = useSimplaveLayout();
  const listClass = inShell ? SHELL_CONTEXT_TABS_LIST_CLASS : "gap-1 bg-transparent p-0";
  const linkClass = inShell ? SHELL_CONTEXT_NAV_LINK_CLASS : undefined;
  const triggerClass = inShell ? SHELL_CONTEXT_NAV_MENU_TRIGGER_CLASS : undefined;

  return (
    <NavigationMenu
      align="start"
      side={layout === "phone" ? "top" : "bottom"}
      className={cn("min-w-0 flex-1 max-w-none flex-nowrap justify-start", className)}
    >
      <HorizontalTabsOverflowScroll fullWidth={inShell}>
        <NavigationMenuList className={listClass} data-shell-tab-nav-list="">
          {items.map((item) => {
            if (item.children && item.children.length > 0) {
              const activeChild = item.children.find((child) => child.id === activeId);
              const clusterActive = Boolean(activeChild);
              const triggerLabel = activeChild?.label ?? item.label;

              return (
                <NavigationMenuItem key={item.id} value={item.id}>
                  <NavigationMenuTrigger
                    className={cn(
                      triggerClass,
                      clusterActive && SHELL_TAB_CHROME_ACTIVE_SURFACE,
                    )}
                  >
                    {triggerLabel}
                  </NavigationMenuTrigger>
                  <NavigationMenuContent className="min-w-[14rem] p-1">
                    <ul className="flex flex-col gap-0.5">
                      {item.children.map((child) => {
                        const isActive = child.id === activeId;
                        return (
                          <li key={child.id}>
                            <NavigationMenuLink
                              className={cn(
                                linkClass,
                                "w-full justify-start",
                                isActive && SHELL_TAB_CHROME_ACTIVE_SURFACE,
                              )}
                              data-active={isActive ? "" : undefined}
                              render={
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSelect(child.id);
                                  }}
                                />
                              }
                            >
                              {child.label}
                            </NavigationMenuLink>
                          </li>
                        );
                      })}
                    </ul>
                  </NavigationMenuContent>
                </NavigationMenuItem>
              );
            }

            const isActive = item.id === activeId;
            return (
              <NavigationMenuItem key={item.id}>
                <NavigationMenuLink
                  className={cn(linkClass, isActive && SHELL_TAB_CHROME_ACTIVE_SURFACE)}
                  data-active={isActive ? "" : undefined}
                  render={
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(item.id);
                      }}
                    />
                  }
                >
                  {item.label}
                </NavigationMenuLink>
              </NavigationMenuItem>
            );
          })}
        </NavigationMenuList>
      </HorizontalTabsOverflowScroll>
    </NavigationMenu>
  );
}
