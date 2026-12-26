"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ShellHeaderInset } from "@/components/shell/ShellHeaderInset";
import {
  ShellTabChromeNavigation,
  type ShellTabChromeItem,
} from "@/components/nav/ShellTabChromeNavigation";
import { resolveContextTab } from "@/lib/nav/arni-menu-ia";
import { cn } from "@/lib/utils";

export type ContextTabItem = ShellTabChromeItem;

export { CONTEXT_TABS_SCROLL_SLOT } from "@/components/nav/HorizontalTabsOverflowScroll";
export {
  SHELL_CONTEXT_TABS_LIST_CLASS,
  SHELL_CONTEXT_TABS_TRIGGER_CLASS,
  SHELL_TAB_CHROME_ACTIVE_SURFACE,
  SHELL_TAB_CHROME_GAP_CLASS,
  SHELL_TAB_CHROME_ITEM_CLASS,
  SHELL_TAB_CHROME_NATIVE_SELECT_CLASS,
  SHELL_TAB_CHROME_RADIUS_CLASS,
} from "@/components/nav/shell-tab-chrome-styles";

/** L3 tabs in the page subheader (Erstellen lives in the global shell header). */
export const SHELL_CONTEXT_TABS_ORDER = -20;

/** Nested L4 tabs still after L3 in the subheader chrome track. */
export const SHELL_NESTED_CONTEXT_TABS_ORDER = -15;

type ContextTabsProps = {
  tabs: ContextTabItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  className?: string;
  /** `shell` = sticky page subheader tab chrome. */
  placement?: "content" | "shell";
  order?: number;
  ariaLabel?: string;
};

export function ContextTabs({
  tabs,
  activeTab,
  onTabChange,
  className,
  placement = "content",
  order = SHELL_CONTEXT_TABS_ORDER,
  ariaLabel,
}: ContextTabsProps) {
  const inShell = placement === "shell";
  const list = (
    <ShellTabChromeNavigation
      items={tabs}
      activeId={activeTab}
      onSelect={onTabChange}
      variant={inShell ? "shell" : "content"}
      className={cn(inShell ? "min-w-0 flex-1" : className)}
    />
  );

  const labeled = ariaLabel ? (
    <nav
      aria-label={ariaLabel}
      data-shell-context-tabs={inShell ? "" : undefined}
      className={inShell ? "min-w-0 flex-1" : undefined}
    >
      {list}
    </nav>
  ) : inShell ? (
    <div data-shell-context-tabs="" className="min-w-0 flex-1">
      {list}
    </div>
  ) : (
    list
  );

  if (inShell) {
    return <ShellHeaderInset order={order}>{labeled}</ShellHeaderInset>;
  }
  return labeled;
}

export function useContextTabParam<T extends string>(
  allowed: readonly T[],
  fallback: T,
): { tab: T; setTab: (id: T) => void } {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const tab = resolveContextTab(searchParams.get("tab"), allowed, fallback);

  const setTab = useCallback(
    (id: T) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("tab", id);
      router.replace(`${pathname}?${params.toString()}`);
    },
    [pathname, router, searchParams],
  );

  return { tab, setTab };
}
