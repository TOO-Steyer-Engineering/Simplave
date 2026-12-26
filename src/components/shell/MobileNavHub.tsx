"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ChevronRight, Search } from "lucide-react";

import type { TenantSwitcherTenant } from "@/app/(main)/TenantSwitcher";
import NotificationBell from "@/app/(main)/dashboard/NotificationBell";
import { ModuleIcon } from "@/components/nav/ModuleIcon";
import { useModuleMenu } from "@/components/nav/use-module-menu";
import { SidebarTenantHeader } from "@/components/sidebar/SidebarTenantHeader";
import { SidebarUserFooter } from "@/components/sidebar/SidebarUserFooter";
import { CloseButton } from "@/components/ui/close-button";
import { useSidebar } from "@/components/ui/sidebar";
import { useLongPress } from "@/hooks/use-long-press";
import { useInternalChatBridgeOptional } from "@/lib/chat/internal-chat-bridge-context";
import { writeMobileTabFavoriteHref } from "@/lib/nav/mobile-tab-favorite";
import { areaForPath, moduleForHref, type ModuleAreaId, type ModuleEntry, type ModuleIconId } from "@/lib/nav/module-areas";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";
import { SIDEBAR_HUB_MENU_TRIGGER_CLASS } from "@/lib/nav/sidebar-nav-styles";
import { OPEN_CHAT_EVENT } from "@/lib/notifications/live-notification-diff";
import { Routes } from "@/lib/routes";
import { appToast } from "@/lib/ui/app-toast";
import { cn } from "@/lib/utils";

const KICKER_CLASS =
  "font-[family-name:var(--font-heading)] text-[11px] font-semibold tracking-[0.14em] text-[var(--color-neutral-700)] uppercase";

/** Eine Zeile im Reiter; langes Drücken legt das Modul in die untere Leiste. */
function ModuleRow({
  module,
  label,
  note,
  active,
  onActivate,
  onPin,
  holdHint,
}: {
  module: ModuleEntry;
  label: string;
  note: string;
  active: boolean;
  onActivate: () => void;
  onPin: () => void;
  holdHint: string;
}) {
  const longPress = useLongPress(onPin, { onClick: onActivate });
  return (
    <button
      type="button"
      data-mobile-hub-module={module.id}
      aria-current={active ? "page" : undefined}
      aria-label={`${label}. ${holdHint}`}
      draggable={false}
      className={cn(
        "flex w-full items-center gap-3 border-t border-[var(--color-divider,var(--shell-border-subtle))] px-3 py-2 text-left first:border-t-0 touch-manipulation select-none [-webkit-touch-callout:none]",
        active && "bg-[var(--theme-tint)]/40",
      )}
      {...longPress}
    >
      <ModuleIcon id={module.id} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn("text-[15.5px] font-semibold", active && "text-[var(--theme-ink)]")}>{label}</span>
        <span className="truncate text-[12.5px] text-[var(--color-neutral-700)]">{note}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-[var(--color-neutral-500,#b9b5ae)]" aria-hidden />
    </button>
  );
}

type MobileNavHubProps = {
  sections: SidebarSection[];
  /** @deprecated Favoriten stehen jetzt unter „Zuletzt“ und in der unteren Leiste. */
  favoriteHrefs?: string[];
  tenants?: TenantSwitcherTenant[];
  tenantIconUrl?: string | null;
  tenantManageHref?: string;
  userEmail?: string;
  userDisplayName?: string | null;
  userAvatarUrl?: string | null;
  currentLocale?: string;
  chatEnabled?: boolean;
  sidebarLabels?: {
    switchTenant?: string;
    manageTenants?: string;
    tenantIdCopied?: string;
    tenantId?: string;
    settings?: string;
    logout?: string;
    theme?: string;
    language?: string;
  };
};

export function MobileNavHub({
  sections,
  tenants,
  tenantIconUrl,
  tenantManageHref = "/settings/company/tenants",
  userEmail,
  userDisplayName,
  userAvatarUrl,
  currentLocale,
  chatEnabled = false,
  sidebarLabels,
}: MobileNavHubProps) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const { setOpenMobile } = useSidebar();
  const chatBridge = useInternalChatBridgeOptional();
  const hasTenants = tenants != null && tenants.length > 0;
  const { t, areas, recent, query, setQuery, hits } = useModuleMenu(sections, true);
  // Beim Öffnen ist der Reiter des Bereichs aktiv, in dem man gerade arbeitet.
  const [areaId, setAreaId] = useState<ModuleAreaId>(() => areaForPath(pathname, areas));
  useEffect(() => {
    if (!areas.some((area) => area.id === areaId) && areas[0]) setAreaId(areas[0].id);
  }, [areas, areaId]);
  const area = areas.find((entry) => entry.id === areaId) ?? areas[0];
  const currentModule = moduleForHref(pathname, areas)?.module.id ?? null;

  const pinFavorite = useCallback(
    (href: string, label: string) => {
      writeMobileTabFavoriteHref(href);
      appToast.success(t("nav.simplave.mobileTabFavoriteSet", { module: label }));
    },
    [t],
  );

  function closeAndGo(href: string) {
    setOpenMobile(false);
    if (href === "#chat") {
      chatBridge?.setOpen(true);
      window.dispatchEvent(new Event(OPEN_CHAT_EVENT));
      return;
    }
    router.push(href);
  }

  const quick: { href: string; id: ModuleIconId; label: string }[] = [
    { href: Routes.heute, id: "heute", label: t("nav.simplave.heute") },
    ...(chatEnabled ? [{ href: "#chat", id: "chat" as const, label: t("nav.simplave.chat") }] : []),
    { href: Routes.site, id: "site", label: t("siteField.title") },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("nav.mobileHub")}
      data-mobile-nav-hub="true"
      className="absolute inset-0 z-50 flex min-h-0 flex-col overflow-hidden bg-[var(--color-bg,var(--shell-main-bg))]"
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          data-mobile-first-chrome
          className="flex shrink-0 items-center gap-2 border-b border-[var(--color-divider,var(--shell-border-subtle))] px-4 py-3"
        >
          {hasTenants ? (
            <div className="min-w-0 flex-1">
              <SidebarTenantHeader
                tenants={tenants}
                tenantIconUrl={tenantIconUrl}
                manageHref={tenantManageHref}
                switchLabel={sidebarLabels?.switchTenant}
                manageLabel={sidebarLabels?.manageTenants}
                tenantIdCopiedLabel={sidebarLabels?.tenantIdCopied}
                tenantIdLabel={sidebarLabels?.tenantId}
                triggerClassName={SIDEBAR_HUB_MENU_TRIGGER_CLASS}
              />
            </div>
          ) : (
            <div className="min-w-0 flex-1 font-[family-name:var(--font-heading)] text-[15px] font-semibold uppercase tracking-[0.02em]">
              {t("nav.simplave.modules")}
            </div>
          )}
          <NotificationBell variant="icon" />
          <CloseButton aria-label={t("common.close")} onClick={() => setOpenMobile(false)} />
        </div>
        <div
          data-mobile-nav-hub-scroll
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[var(--shell-main-bg)] px-3.5 pt-3 pb-4"
        >
          <label className="flex items-center gap-2 rounded-[5px] border border-[var(--input)] bg-[var(--shell-card-bg)] px-3 py-2.5 focus-within:border-[var(--theme-brand-primary)]">
            <Search className="size-[17px] text-[var(--color-neutral-700)]" strokeWidth={1.5} aria-hidden />
            <input
              type="search"
              enterKeyHint="go"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && hits[0]) closeAndGo(hits[0].href);
              }}
              placeholder={t("nav.simplave.searchPlaceholder")}
              aria-label={t("nav.simplave.searchPlaceholder")}
              data-mobile-hub-search
              className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-[var(--color-neutral-700)]"
            />
          </label>

          {query.trim() ? (
            <div className="mt-3.5 flex flex-col gap-2" data-mobile-hub-hits>
              <span className={KICKER_CLASS}>{t("nav.simplave.searchHits")}</span>
              <div className="rounded-[5px] border border-[var(--color-divider,var(--shell-border-subtle))] bg-[var(--shell-card-bg)]">
                {hits.length === 0 ? (
                  <p className="m-0 px-3 py-3 text-sm text-[var(--color-neutral-700)]">{t("nav.simplave.searchEmpty")}</p>
                ) : (
                  hits.map((hit) => (
                    <button
                      key={hit.href}
                      type="button"
                      onClick={() => closeAndGo(hit.href)}
                      className="flex w-full items-center gap-3 border-t border-[var(--color-divider,var(--shell-border-subtle))] px-3 py-2.5 text-left first:border-t-0"
                    >
                      <ModuleIcon id={hit.moduleId} />
                      <span className="flex min-w-0 flex-col">
                        <span className="text-[15.5px] font-semibold">{hit.label}</span>
                        <span className="text-xs text-[var(--color-neutral-700)]">
                          {t(hit.areaLabelKey)} › {t(hit.moduleLabelKey)}
                        </span>
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="mt-3 grid gap-2" style={{ gridTemplateColumns: `repeat(${quick.length}, minmax(0, 1fr))` }}>
                {quick.map((entry) => (
                  <button
                    key={entry.href}
                    type="button"
                    data-mobile-hub-quick={entry.id}
                    onClick={() => closeAndGo(entry.href)}
                    className="flex items-center justify-center gap-2 rounded-[5px] border border-[var(--color-divider,var(--shell-border-subtle))] bg-[var(--shell-card-bg)] px-1.5 py-1.5 text-[13.5px] font-semibold"
                  >
                    <ModuleIcon id={entry.id} className="size-[28px]" />
                    {entry.label}
                  </button>
                ))}
              </div>

              {recent.length > 0 ? (
                <div className="mt-3 flex flex-col gap-1.5" data-mobile-hub-recent>
                  <span className={KICKER_CLASS}>{t("nav.simplave.recent")}</span>
                  <div className="-mx-3.5 flex gap-2 overflow-x-auto px-3.5 pb-1 [scrollbar-width:none]">
                    {recent.map((item) => (
                      <button
                        key={item.href}
                        type="button"
                        onClick={() => closeAndGo(item.href)}
                        className="shrink-0 rounded-[5px] border border-[var(--color-divider,var(--shell-border-subtle))] bg-[var(--shell-card-bg)] px-2.5 py-1.5 text-[13px] whitespace-nowrap"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {area ? (
                <>
                  <div
                    role="tablist"
                    aria-label={t("nav.simplave.modules")}
                    className="mt-3 grid gap-[3px] rounded-[6px] bg-[var(--shell-muted-bg)] p-[3px]"
                    style={{ gridTemplateColumns: `repeat(${areas.length}, minmax(0, 1fr))` }}
                  >
                    {areas.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        role="tab"
                        aria-selected={entry.id === area.id}
                        data-mobile-hub-area={entry.id}
                        onClick={() => setAreaId(entry.id)}
                        className={cn(
                          "rounded-[5px] px-1 py-2 text-center text-[12.5px] leading-tight font-semibold [hyphens:auto]",
                          entry.id === area.id
                            ? "bg-[var(--shell-card-bg)] text-[var(--theme-ink)] shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
                            : "text-[var(--color-neutral-700)]",
                        )}
                        lang="de"
                      >
                        {t(entry.labelKey)}
                      </button>
                    ))}
                  </div>
                  <div
                    role="tabpanel"
                    className="mt-2.5 rounded-[5px] border border-[var(--color-divider,var(--shell-border-subtle))] bg-[var(--shell-card-bg)]"
                  >
                    {area.modules.map((module) => (
                      <ModuleRow
                        key={module.href}
                        module={module}
                        label={t(module.labelKey)}
                        note={t(module.noteKey)}
                        active={module.id === currentModule}
                        holdHint={t("nav.simplave.mobileTabFavoriteHold")}
                        onActivate={() => closeAndGo(module.href)}
                        onPin={() => pinFavorite(module.href, t(module.labelKey))}
                      />
                    ))}
                  </div>
                </>
              ) : null}
            </>
          )}
        </div>
        <section
          data-mobile-nav-account
          className="flex shrink-0 flex-col bg-[var(--color-bg,var(--shell-main-bg))] px-3 pt-2 pb-[max(0.75rem,var(--mobile-chrome-dock-height,0px))]"
        >
          <div className="rounded-[5px] border border-transparent bg-transparent px-1 py-1 text-[var(--shell-text-primary)]">
            <SidebarUserFooter
              placement="footer"
              userEmail={userEmail}
              userDisplayName={userDisplayName}
              userAvatarUrl={userAvatarUrl}
              currentLocale={currentLocale}
              labels={sidebarLabels}
              triggerClassName={SIDEBAR_HUB_MENU_TRIGGER_CLASS}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
