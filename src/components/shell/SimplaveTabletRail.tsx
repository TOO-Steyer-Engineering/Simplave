"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import {
  Banknote,
  CalendarDays,
  Clock,
  Files,
  Folder,
  HardHat,
  LayoutDashboard,
  LayoutGrid,
  ListTodo,
  Mail,
  MessageSquare,
  NotebookPen,
  Search,
  Sparkles,
  Sun,
  Truck,
  Users,
} from "lucide-react";

import { BrandMark } from "@/components/brand/BrandLogo";
import { SidebarUserFooter } from "@/components/sidebar/SidebarUserFooter";
import { useT } from "@/i18n/useT";
import {
  hubTileIconId,
  isSimplaveRailPathActive,
  SIMPLAVE_TABLET_RAIL,
  type HubTileIconId,
} from "@/lib/nav/simplave-hub";
import { OPEN_ATLAS_EVENT, OPEN_CHAT_EVENT, OPEN_GLOBAL_SEARCH_EVENT } from "@/lib/notifications/live-notification-diff";
import { useAiChatBridgeOptional } from "@/lib/ai/ai-chat-bridge-context";
import { SIMPLAVE_TABLET_RAIL_PX } from "@/lib/ui/simplave-breakpoints";
import { useShellArea } from "@/components/shell/ShellAreaContext";
import { cn } from "@/lib/utils";

const RAIL_ICONS: Record<HubTileIconId, LucideIcon> = {
  chat: MessageSquare,
  heute: Sun,
  tasks: ListTodo,
  mail: Mail,
  calendar: CalendarDays,
  time: Clock,
  files: Files,
  notes: NotebookPen,
  sales: Truck,
  finance: Banknote,
  inventory: Folder,
  hr: Users,
  ops: Truck,
  partners: Folder,
  projects: Folder,
  crm: Folder,
  dashboard: LayoutDashboard,
  site: HardHat,
  generic: CalendarDays,
};

export function SimplaveTabletRail({
  userEmail,
  userDisplayName,
  userAvatarUrl,
  currentLocale,
  sidebarLabels,
  heuteOpen = false,
  onHeuteToggle,
  chatEnabled = false,
  atlasEnabled = false,
  back = null,
}: {
  /** Zurück zur letzten Seite, direkt unter „Module“. */
  back?: React.ReactNode;
  userEmail?: string;
  userDisplayName?: string | null;
  userAvatarUrl?: string | null;
  currentLocale?: string;
  sidebarLabels?: {
    settings?: string;
    logout?: string;
    theme?: string;
    language?: string;
  };
  heuteOpen?: boolean;
  onHeuteToggle?: () => void;
  chatEnabled?: boolean;
  atlasEnabled?: boolean;
}) {
  const t = useT();
  const pathname = usePathname() ?? "";
  const atlas = useAiChatBridgeOptional();
  const { setLauncherOpen } = useShellArea();
  const items = SIMPLAVE_TABLET_RAIL.filter((item) => {
    if (item.chat) return chatEnabled;
    if (item.atlas) return atlasEnabled;
    return true;
  });

  return (
    <nav
      data-simplave-tablet-rail
      aria-label={t("nav.simplave.rail")}
      className="flex h-full shrink-0 flex-col items-center border-r border-[var(--color-divider,var(--shell-border-subtle))] bg-[var(--color-bg,var(--shell-main-bg))] py-3.5"
      style={{ width: SIMPLAVE_TABLET_RAIL_PX }}
    >
      <BrandMark height={26} decorative />
      {/* Modulstarter: ohne ihn sind Vertrieb, Lager, Einsatz u. a. im Tablet-/Laptop-Layout unerreichbar. */}
      <button
        type="button"
        data-simplave-rail-modules
        className="mt-3 flex w-[calc(100%-8px)] flex-col items-center gap-1 rounded-[5px] border border-[var(--color-divider)] px-0.5 py-1.5 text-[9.5px] leading-none text-[var(--color-text)] hover:bg-[var(--color-neutral-200)]"
        onClick={() => setLauncherOpen(true)}
      >
        <LayoutGrid className="size-5" strokeWidth={1.5} aria-hidden />
        <span className="max-w-full truncate">{t("nav.simplave.modules")}</span>
      </button>
      {back}
      <div
        data-simplave-tablet-rail-items
        className="flex min-h-0 w-full flex-1 flex-col items-center justify-center-safe gap-1.5 overflow-y-auto"
      >
        {items.map((item) => {
          const Icon = item.search
            ? Search
            : item.atlas
              ? Sparkles
              : (RAIL_ICONS[hubTileIconId(item.href)] ?? CalendarDays);
          const active = item.dayColumn
            ? heuteOpen
            : item.search || item.chat || item.atlas
              ? false
              : isSimplaveRailPathActive(item.href, pathname, items, item.exact);
          const className = cn(
            "relative flex w-[calc(100%-8px)] flex-col items-center gap-1 rounded-[5px] px-0.5 py-1.5 text-[9.5px] leading-none",
            "border border-transparent",
            active
              ? "border-transparent bg-[var(--theme-tint)] text-[var(--theme-ink)]"
              : "text-[var(--color-text)] hover:bg-[var(--color-neutral-200)]",
          );
          if (item.search) {
            return (
              <button
                key={item.href}
                type="button"
                className={className}
                aria-label={t(item.labelKey)}
                onClick={() => window.dispatchEvent(new Event(OPEN_GLOBAL_SEARCH_EVENT))}
              >
                <Icon className="size-5" strokeWidth={1.5} aria-hidden />
                <span className="max-w-full truncate">{t(item.labelKey)}</span>
              </button>
            );
          }
          if (item.chat) {
            return (
              <button
                key={item.href}
                type="button"
                className={className}
                aria-label={t(item.labelKey)}
                onClick={() => window.dispatchEvent(new Event(OPEN_CHAT_EVENT))}
              >
                <Icon className="size-5" strokeWidth={1.5} aria-hidden />
                <span className="max-w-full truncate">{t(item.labelKey)}</span>
              </button>
            );
          }
          if (item.atlas) {
            return (
              <button
                key={item.href}
                type="button"
                className={className}
                aria-label={t(item.labelKey)}
                onClick={() => {
                  if (!atlasEnabled) return;
                  atlas?.setOpen(true);
                  window.dispatchEvent(new Event(OPEN_ATLAS_EVENT));
                }}
              >
                <Icon className="size-5" strokeWidth={1.5} aria-hidden />
                <span className="max-w-full truncate">{t(item.labelKey)}</span>
              </button>
            );
          }
          if (item.dayColumn) {
            return (
              <button
                key={item.href}
                type="button"
                className={className}
                aria-label={t(item.labelKey)}
                aria-expanded={heuteOpen}
                aria-controls="simplave-day-column"
                onClick={onHeuteToggle}
              >
                <Icon className="size-5" strokeWidth={1.5} aria-hidden />
                <span className="max-w-full truncate">{t(item.labelKey)}</span>
              </button>
            );
          }
          return (
            <Link key={item.href} href={item.href} className={className} aria-current={active ? "page" : undefined}>
              <Icon className="size-5" strokeWidth={1.5} aria-hidden />
              <span className="max-w-full truncate">{t(item.labelKey)}</span>
            </Link>
          );
        })}
      </div>
      <SidebarUserFooter
        placement="rail"
        userEmail={userEmail}
        userDisplayName={userDisplayName}
        userAvatarUrl={userAvatarUrl}
        currentLocale={currentLocale}
        labels={sidebarLabels}
      />
    </nav>
  );
}
