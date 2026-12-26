"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Grid3x3, Search, Sparkles } from "lucide-react";

import { SimplaveHubTileIcon } from "@/components/nav/SimplaveHubTileIcon";
import { ShellCreateMenu } from "@/components/shell/ShellCreateMenu";
import { useAreaCreate } from "@/components/shell/AreaCreateContext";
import { useT } from "@/i18n/useT";
import { useInternalChatBridgeOptional } from "@/lib/chat/internal-chat-bridge-context";
import {
  MOBILE_TAB_FAVORITE_CHANGE_EVENT,
  MOBILE_TAB_FAVORITE_DEFAULT_HREF,
  readMobileTabFavoriteHref,
} from "@/lib/nav/mobile-tab-favorite";
import { resolveMobileTabActions, type MobileTabAction } from "@/lib/nav/mobile-sidebar-items";
import {
  isSimplaveHubTileActive,
  resolveSimplaveHubTileLabelKey,
} from "@/lib/nav/simplave-hub";
import { OPEN_ATLAS_EVENT, OPEN_CHAT_EVENT, OPEN_GLOBAL_SEARCH_EVENT } from "@/lib/notifications/live-notification-diff";
import { Routes } from "@/lib/routes";
import { MOBILE_TAB_BAR_SAFE_AREA_CLASS, MOBILE_TAB_ITEM_CLASS } from "@/lib/ui/mobile-viewport";
import { cn } from "@/lib/utils";
import { useSidebar } from "@/components/ui/sidebar";
import { useAiChatBridgeOptional } from "@/lib/ai/ai-chat-bridge-context";

function tabActiveClass(active: boolean): string {
  return active
    ? "font-semibold text-[var(--color-accent-800,var(--theme-brand-primary))]"
    : "text-[var(--color-neutral-700,var(--shell-text-muted))]";
}

function favoriteTabLabel(href: string, t: (key: string) => string): string {
  const key = resolveSimplaveHubTileLabelKey(href);
  if (key) return t(key);
  if (href === MOBILE_TAB_FAVORITE_DEFAULT_HREF) return t("nav.simplave.projects");
  return t("nav.simplave.modules");
}

function isFavoriteTabActive(
  href: string,
  pathname: string,
  chatOpen: boolean,
): boolean {
  if (href === "#chat") return chatOpen;
  if (href === MOBILE_TAB_FAVORITE_DEFAULT_HREF) {
    return pathname === Routes.projects.root || pathname.startsWith(`${Routes.projects.root}/`);
  }
  return isSimplaveHubTileActive(href, pathname, [{ href }]);
}

export function MobileTabBar({
  chatEnabled = false,
  atlasEnabled = false,
}: {
  chatEnabled?: boolean;
  atlasEnabled?: boolean;
}) {
  const t = useT();
  const pathname = usePathname() ?? "";
  const { actions } = useAreaCreate();
  const { openMobile, setOpenMobile } = useSidebar();
  const atlas = useAiChatBridgeOptional();
  const chat = useInternalChatBridgeOptional();
  const chatOpen = chat?.open ?? false;
  const [favoriteHref, setFavoriteHref] = useState(() => readMobileTabFavoriteHref());
  const slots = resolveMobileTabActions({
    chatEnabled,
    atlasEnabled,
    createEnabled: actions.length > 0,
  });

  useEffect(() => {
    const syncFavorite = () => setFavoriteHref(readMobileTabFavoriteHref());
    window.addEventListener(MOBILE_TAB_FAVORITE_CHANGE_EVENT, syncFavorite);
    return () => window.removeEventListener(MOBILE_TAB_FAVORITE_CHANGE_EVENT, syncFavorite);
  }, []);

  function renderSlot(action: MobileTabAction) {
    if (action === "modules") {
      return (
        <button
          key={action}
          type="button"
          className={cn(MOBILE_TAB_ITEM_CLASS, tabActiveClass(openMobile))}
          aria-pressed={openMobile}
          aria-label={t("nav.simplave.modules")}
          onClick={() => setOpenMobile(!openMobile)}
        >
          <Grid3x3 className="size-5 shrink-0" strokeWidth={1.5} aria-hidden />
          <span className="max-w-full truncate">{t("nav.simplave.modules")}</span>
        </button>
      );
    }
    if (action === "search") {
      return (
        <button
          key={action}
          type="button"
          className={cn(MOBILE_TAB_ITEM_CLASS, tabActiveClass(false))}
          aria-label={t("nav.simplave.search")}
          onClick={() => window.dispatchEvent(new Event(OPEN_GLOBAL_SEARCH_EVENT))}
        >
          <Search className="size-5 shrink-0" strokeWidth={1.5} aria-hidden />
          <span className="max-w-full truncate">{t("nav.simplave.search")}</span>
        </button>
      );
    }
    if (action === "create") {
      return <ShellCreateMenu key={action} variant="tab" />;
    }
    if (action === "favorite") {
      const label = favoriteTabLabel(favoriteHref, t);
      const active = isFavoriteTabActive(favoriteHref, pathname, chatOpen);

      if (favoriteHref === "#chat") {
        return (
          <button
            key={action}
            type="button"
            className={cn(MOBILE_TAB_ITEM_CLASS, tabActiveClass(active))}
            aria-pressed={active}
            aria-label={label}
            onClick={() => {
              setOpenMobile(false);
              if (!chatEnabled) return;
              chat?.setOpen(true);
              window.dispatchEvent(new Event(OPEN_CHAT_EVENT));
            }}
          >
            <SimplaveHubTileIcon href={favoriteHref} className="size-5 shrink-0" />
            <span className="max-w-full truncate">{label}</span>
          </button>
        );
      }

      return (
        <Link
          key={action}
          href={favoriteHref}
          aria-current={active ? "page" : undefined}
          className={cn(MOBILE_TAB_ITEM_CLASS, tabActiveClass(active))}
          onClick={() => setOpenMobile(false)}
        >
          <SimplaveHubTileIcon href={favoriteHref} className="size-5 shrink-0" />
          <span className="max-w-full truncate">{label}</span>
        </Link>
      );
    }
    return (
      <button
        key={action}
        type="button"
        className={cn(MOBILE_TAB_ITEM_CLASS, tabActiveClass(false))}
        aria-label={t("nav.simplave.atlas")}
        onClick={() => {
          setOpenMobile(false);
          if (!atlasEnabled) return;
          atlas?.setOpen(true);
          window.dispatchEvent(new Event(OPEN_ATLAS_EVENT));
        }}
      >
        <Sparkles className="size-5 shrink-0" strokeWidth={1.5} aria-hidden />
        <span className="max-w-full truncate">{t("nav.simplave.atlas")}</span>
      </button>
    );
  }

  return (
    <nav
      data-mobile-tab-bar
      aria-label={t("nav.mobileTabs")}
      className={cn(
        "z-40 flex shrink-0 items-stretch border-t border-[var(--color-divider,var(--shell-border-subtle))] bg-[var(--color-bg,var(--shell-main-bg))]",
        MOBILE_TAB_BAR_SAFE_AREA_CLASS,
      )}
    >
      {slots.map((action) => renderSlot(action))}
    </nav>
  );
}
