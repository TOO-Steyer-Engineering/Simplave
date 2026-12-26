"use client";

import { usePathname, useRouter } from "next/navigation";
import { FolderKanban, LayoutGrid, MessageSquare, Search, Sparkles, Sun } from "lucide-react";

import type * as React from "react";
import Link from "next/link";
import { BrandMark } from "@/components/brand/BrandLogo";
import { SidebarUserFooter } from "@/components/sidebar/SidebarUserFooter";
import { SimplaveHubTileIcon } from "@/components/nav/SimplaveHubTileIcon";
import { ShellCreateMenu } from "@/components/shell/ShellCreateMenu";
import { useShellArea } from "@/components/shell/ShellAreaContext";
import { useMobileTabFavoriteHref } from "@/hooks/use-mobile-tab-favorite";
import { useT } from "@/i18n/useT";
import {
  OPEN_ATLAS_EVENT,
  OPEN_CHAT_EVENT,
  OPEN_GLOBAL_SEARCH_EVENT,
} from "@/lib/notifications/live-notification-diff";
import { useAiChatBridgeOptional } from "@/lib/ai/ai-chat-bridge-context";
import { useInternalChatBridgeOptional } from "@/lib/chat/internal-chat-bridge-context";
import {
  launcherTileForHref,
  resolveSimplaveActiveModuleLabelKey,
  resolveSimplaveHubTileLabelKey,
} from "@/lib/nav/simplave-hub";
import { Routes } from "@/lib/routes";
import {
  SIMPLAVE_DESKTOP_HEADER_ACTION_CLASS,
  SIMPLAVE_DESKTOP_HEADER_ICON_ACTION_CLASS,
  SIMPLAVE_DESKTOP_TOPBAR_PX,
} from "@/lib/ui/simplave-breakpoints";
import { SHELL_TAB_CHROME_ACTIVE_SURFACE } from "@/components/nav/shell-tab-chrome-styles";
import { cn } from "@/lib/utils";

export function SimplaveDesktopTopbar({
  atlasEnabled,
  chatEnabled,
  heuteOpen = false,
  onHeuteToggle,
  userEmail,
  userDisplayName,
  userAvatarUrl,
  currentLocale,
  sidebarLabels,
  back = null,
}: {
  /** Zurück zur letzten Seite; sitzt hier statt in einer eigenen Zeile über der Seite. */
  back?: React.ReactNode;
  atlasEnabled?: boolean;
  chatEnabled?: boolean;
  heuteOpen?: boolean;
  onHeuteToggle?: () => void;
  userEmail?: string | null;
  userDisplayName?: string | null;
  userAvatarUrl?: string | null;
  currentLocale?: string;
  sidebarLabels?: React.ComponentProps<typeof SidebarUserFooter>["labels"];
}) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const { setLauncherOpen, lastProjectHref } = useShellArea();
  const shortcutHref = useMobileTabFavoriteHref();
  const shortcutIsProjects = shortcutHref === Routes.projects.root;
  const shortcutLabelKey =
    launcherTileForHref(shortcutHref)?.labelKey ??
    resolveSimplaveHubTileLabelKey(shortcutHref) ??
    "nav.simplave.projects";
  const activeModuleLabelKey = resolveSimplaveActiveModuleLabelKey(pathname);
  const ai = useAiChatBridgeOptional();
  const chat = useInternalChatBridgeOptional();
  const unread = chat?.unreadCount ?? 0;

  return (
    <header
      data-simplave-desktop-topbar
      className="relative z-40 flex shrink-0 items-center gap-3.5 border-b border-[var(--color-divider,var(--shell-border-subtle))] bg-[var(--color-bg,var(--shell-main-bg))] px-6"
      style={{ height: SIMPLAVE_DESKTOP_TOPBAR_PX }}
    >
      <Link href={Routes.heute} aria-label={t("nav.simplave.heute")} className="flex shrink-0 items-center">
        <BrandMark height={24} decorative />
      </Link>
      <span className="font-[family-name:var(--font-heading)] text-[15px] font-semibold tracking-[0.02em] uppercase">
        {t(activeModuleLabelKey)}
      </span>
      {back}
      <span className="flex-1" />
      <button
        type="button"
        className={cn(
          SIMPLAVE_DESKTOP_HEADER_ACTION_CLASS,
          "gap-2",
          heuteOpen && SHELL_TAB_CHROME_ACTIVE_SURFACE,
        )}
        aria-label={t("nav.simplave.heute")}
        aria-expanded={heuteOpen}
        aria-controls="simplave-day-column"
        data-simplave-heute-toggle
        onClick={onHeuteToggle}
      >
        <Sun className="size-4" strokeWidth={1.5} aria-hidden />
        {t("nav.simplave.heute")}
      </button>
      <button
        type="button"
        className={cn(SIMPLAVE_DESKTOP_HEADER_ACTION_CLASS, "gap-2")}
        onClick={() => setLauncherOpen(true)}
      >
        <LayoutGrid className="size-4" strokeWidth={1.5} aria-hidden />
        {t("nav.simplave.modules")}
      </button>
      <button
        type="button"
        className={SIMPLAVE_DESKTOP_HEADER_ICON_ACTION_CLASS}
        aria-label={t("nav.simplave.search")}
        onClick={() => window.dispatchEvent(new Event(OPEN_GLOBAL_SEARCH_EVENT))}
      >
        <Search className="size-4" strokeWidth={1.5} />
      </button>
      {chatEnabled ? (
        <button
          type="button"
          className={cn(SIMPLAVE_DESKTOP_HEADER_ICON_ACTION_CLASS, "relative")}
          aria-label={t("nav.simplave.chat")}
          onClick={() => {
            chat?.setOpen(true);
            window.dispatchEvent(new Event(OPEN_CHAT_EVENT));
          }}
        >
          <MessageSquare className="size-4" strokeWidth={1.5} />
          {unread > 0 ? (
            <span
              data-testid="internal-chat-unread"
              className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-[3px] bg-[var(--status-bad)] px-0.5 text-[9px] font-semibold text-white"
              aria-hidden
            >
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </button>
      ) : null}
      {atlasEnabled ? (
        <button
          type="button"
          className={SIMPLAVE_DESKTOP_HEADER_ICON_ACTION_CLASS}
          aria-label={t("nav.simplave.atlas")}
          onClick={() => {
            ai?.setOpen(true);
            window.dispatchEvent(new Event(OPEN_ATLAS_EVENT));
          }}
        >
          <Sparkles className="size-4" strokeWidth={1.5} />
        </button>
      ) : null}
      <ShellCreateMenu variant="header" />
      <button
        type="button"
        className={cn(SIMPLAVE_DESKTOP_HEADER_ACTION_CLASS, "gap-2 font-[family-name:var(--font-sans)]")}
        onClick={() => {
          if (shortcutHref === "#chat") {
            chat?.setOpen(true);
            window.dispatchEvent(new Event(OPEN_CHAT_EVENT));
            return;
          }
          if (shortcutIsProjects) {
            router.push(lastProjectHref || Routes.projects.root);
            return;
          }
          router.push(shortcutHref);
        }}
      >
        {shortcutIsProjects ? (
          <FolderKanban className="size-4" strokeWidth={1.5} aria-hidden />
        ) : (
          <SimplaveHubTileIcon href={shortcutHref} className="size-4" />
        )}
        {t(shortcutLabelKey)}
      </button>
      {/* Kontomenü (Profil, Sprache, Design, Abmelden) – am Desktop sonst nirgends erreichbar. */}
      <SidebarUserFooter
        placement="header"
        userEmail={userEmail ?? undefined}
        userDisplayName={userDisplayName}
        userAvatarUrl={userAvatarUrl}
        currentLocale={currentLocale}
        labels={sidebarLabels}
      />
    </header>
  );
}
