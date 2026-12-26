"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Settings, X } from "lucide-react";

import type { TenantSwitcherTenant } from "@/app/(main)/TenantSwitcher";
import { ModuleIcon } from "@/components/nav/ModuleIcon";
import { useModuleMenu } from "@/components/nav/use-module-menu";
import { SidebarTenantHeader } from "@/components/sidebar/SidebarTenantHeader";
import { SidebarUserFooter } from "@/components/sidebar/SidebarUserFooter";
import { useShellArea } from "@/components/shell/ShellAreaContext";
import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import { useMobileTabFavoriteHref } from "@/hooks/use-mobile-tab-favorite";
import { SETTINGS_MODULE } from "@/lib/nav/module-areas";
import { writeMobileTabFavoriteHref } from "@/lib/nav/mobile-tab-favorite";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";
import { simplaveHubTileMatchesHref } from "@/lib/nav/simplave-hub";
import { appToast } from "@/lib/ui/app-toast";
import "@/components/shell/simplave-shell-motion.css";

const LAUNCHER_EXIT_MS = 220;

const KICKER_CLASS =
  "w-full text-center font-[family-name:var(--font-heading)] text-[10.5px] font-semibold tracking-[0.16em] text-[var(--color-neutral-700)] uppercase";

const LAUNCHER_ACCOUNT_TRIGGER =
  "h-full w-full rounded-[5px] border-0 bg-transparent px-[18px] py-0 shadow-none hover:bg-[var(--color-neutral-100)] hover:text-[var(--shell-text-primary)] active:bg-[var(--color-neutral-100)] active:text-[var(--shell-text-primary)] data-open:bg-transparent data-open:hover:bg-[var(--color-neutral-100)]";

const ACCOUNT_TILE_CLASS =
  "flex h-[52px] min-w-0 items-center overflow-hidden rounded-[5px] border border-[var(--color-divider)] bg-[var(--shell-card-bg)] text-[var(--shell-text-primary)] [&_[data-slot=sidebar-menu]]:h-full [&_[data-slot=sidebar-menu]]:w-full [&_[data-slot=sidebar-menu-item]]:flex [&_[data-slot=sidebar-menu-item]]:h-full [&_[data-slot=sidebar-menu-item]]:w-full [&_[data-slot=sidebar-menu-button]]:h-full";

type SimplaveModuleLauncherProps = {
  /** Navigation des Nutzers: steuert, welche Module sichtbar sind, und speist die Suche. */
  sections?: SidebarSection[];
  tenants?: TenantSwitcherTenant[];
  tenantIconUrl?: string | null;
  tenantManageHref?: string;
  userEmail?: string;
  userDisplayName?: string | null;
  userAvatarUrl?: string | null;
  currentLocale?: string;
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

export function SimplaveModuleLauncher({
  sections,
  tenants,
  tenantIconUrl,
  tenantManageHref = "/settings/company/tenants",
  userEmail,
  userDisplayName,
  userAvatarUrl,
  currentLocale,
  sidebarLabels,
}: SimplaveModuleLauncherProps = {}) {
  const router = useRouter();
  const { launcherOpen, setLauncherOpen } = useShellArea();
  const shortcutHref = useMobileTabFavoriteHref();
  const { t, areas, recent, query, setQuery, hits } = useModuleMenu(sections, launcherOpen);
  const searchRef = useRef<HTMLInputElement>(null);
  const [mounted, setMounted] = useState(launcherOpen);
  const closeTimer = useRef<number | null>(null);

  if (launcherOpen && !mounted) {
    setMounted(true);
  }

  useEffect(() => {
    if (launcherOpen) {
      if (closeTimer.current != null) {
        window.clearTimeout(closeTimer.current);
        closeTimer.current = null;
      }
      return;
    }
    if (!mounted) return;
    const reduce =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null;
      setMounted(false);
    }, reduce ? 0 : LAUNCHER_EXIT_MS);
    return () => {
      if (closeTimer.current != null) {
        window.clearTimeout(closeTimer.current);
        closeTimer.current = null;
      }
    };
  }, [launcherOpen, mounted]);

  useEffect(() => {
    if (!launcherOpen) {
      setQuery("");
      return;
    }
    const focus = window.setTimeout(() => searchRef.current?.focus(), 30);
    return () => window.clearTimeout(focus);
  }, [launcherOpen, setQuery]);

  function go(href: string) {
    setLauncherOpen(false);
    router.push(href);
  }

  useEffect(() => {
    if (!launcherOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setLauncherOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [launcherOpen, setLauncherOpen]);

  if (!mounted) return null;

  return (
    <div
      role="dialog"
      aria-modal={launcherOpen ? true : undefined}
      aria-hidden={launcherOpen ? undefined : true}
      aria-label={t("nav.simplave.modules")}
      data-simplave-launcher
      data-state={launcherOpen ? "open" : "closed"}
      className="absolute inset-0 z-40 flex flex-col items-center justify-center overflow-y-auto bg-[var(--color-bg,var(--shell-main-bg))]/55 px-[60px] py-8 backdrop-blur-md"
      onClick={() => setLauncherOpen(false)}
      onContextMenu={(event) => event.preventDefault()}
    >
      <button
        type="button"
        className="absolute top-3.5 right-6 flex size-9 items-center justify-center rounded-[5px] border border-[var(--color-divider)] bg-[var(--color-bg,var(--shell-main-bg))]/80"
        aria-label={t("common.close")}
        onClick={() => setLauncherOpen(false)}
      >
        <X className="size-[17px]" strokeWidth={1.5} />
      </button>
      <div
        data-simplave-launcher-panel
        className="flex w-full max-w-[1040px] flex-col gap-5"
        onClick={(event) => event.stopPropagation()}
      >
        <label className="flex items-center gap-2.5 rounded-[5px] border border-[var(--input)] bg-[var(--shell-card-bg)] px-3.5 py-2.5 focus-within:border-[var(--theme-brand-primary)]">
          <Search className="size-[18px] text-[var(--color-neutral-700)]" strokeWidth={1.5} aria-hidden />
          <input
            ref={searchRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && hits[0]) go(hits[0].href);
            }}
            placeholder={t("nav.simplave.searchPlaceholder")}
            aria-label={t("nav.simplave.searchPlaceholder")}
            data-simplave-launcher-search
            className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-[var(--color-neutral-700)]"
          />
        </label>

        {query.trim() ? (
          <div data-simplave-launcher-hits className="rounded-[5px] border border-[var(--color-divider)] bg-[var(--shell-card-bg)] p-1.5">
            {hits.length === 0 ? (
              <p className="m-0 px-3 py-3 text-sm text-[var(--color-neutral-700)]">{t("nav.simplave.searchEmpty")}</p>
            ) : (
              hits.map((hit, index) => (
                <button
                  key={hit.href}
                  type="button"
                  onClick={() => go(hit.href)}
                  className={`flex w-full items-center gap-3 rounded-[5px] px-2.5 py-2 text-left hover:bg-[var(--color-neutral-100)] ${index === 0 ? "bg-[var(--color-neutral-100)]" : ""}`}
                >
                  <ModuleIcon id={hit.moduleId} />
                  <span className="flex min-w-0 flex-col">
                    <span className="font-[family-name:var(--font-heading)] text-[15px] font-semibold">{hit.label}</span>
                    <span className="text-xs text-[var(--color-neutral-700)]">
                      {t(hit.areaLabelKey)} › {t(hit.moduleLabelKey)}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>
        ) : (
          <>
            {recent.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2" data-simplave-launcher-recent>
                <span className={`${KICKER_CLASS} w-auto pr-1 text-left`}>{t("nav.simplave.recent")}</span>
                {recent.map((item) => (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => go(item.href)}
                    className="inline-flex items-center gap-2 rounded-[5px] border border-[var(--color-divider)] bg-[var(--shell-card-bg)] px-2.5 py-1.5 text-[13px] hover:bg-[var(--color-neutral-100)]"
                  >
                    <ModuleIcon id={item.moduleId} size="sm" />
                    {item.label}
                  </button>
                ))}
              </div>
            ) : null}

            <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${Math.max(areas.length, 1)}, minmax(0, 1fr))` }}>
              {areas.map((area) => (
                <section
                  key={area.id}
                  data-simplave-launcher-area={area.id}
                  className="rounded-[5px] border border-[var(--color-divider)] bg-[var(--shell-card-bg)] px-2.5 pt-3.5 pb-2"
                >
                  <h3 className="mx-2 mb-1.5 flex items-baseline justify-between font-[family-name:var(--font-heading)] text-[10.5px] font-semibold tracking-[0.16em] text-[var(--color-neutral-700)] uppercase">
                    <span>{t(area.labelKey)}</span>
                    <span className="text-[11px] font-normal tracking-normal normal-case">{t(area.hintKey)}</span>
                  </h3>
                  {area.modules.map((module) => {
                    const pinned = simplaveHubTileMatchesHref(module.href, shortcutHref);
                    return (
                      <AppContextMenuSurface
                        key={module.href}
                        actions={
                          pinned
                            ? []
                            : [
                                {
                                  id: "pin-header",
                                  label: t("nav.simplave.desktopShortcutMenu"),
                                  onSelect: () => {
                                    writeMobileTabFavoriteHref(module.href);
                                    appToast.success(
                                      t("nav.simplave.desktopShortcutSet", { module: t(module.labelKey) }),
                                    );
                                  },
                                },
                              ]
                        }
                        render={
                          <button
                            type="button"
                            aria-label={t(module.labelKey)}
                            data-simplave-launcher-module={module.id}
                            className="flex w-full items-center gap-3 rounded-[5px] px-2 py-2 text-left transition-colors hover:bg-[var(--color-neutral-100)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-brand-primary)]"
                            onClick={() => go(module.href)}
                          />
                        }
                      >
                        <ModuleIcon id={module.id} />
                        <span className="flex min-w-0 flex-col">
                          <span className="font-[family-name:var(--font-heading)] text-[15px] font-semibold">
                            {t(module.labelKey)}
                          </span>
                          <span className="truncate text-xs text-[var(--color-neutral-700)]">{t(module.noteKey)}</span>
                        </span>
                      </AppContextMenuSurface>
                    );
                  })}
                </section>
              ))}
            </div>
          </>
        )}

        <div data-simplave-launcher-account className="flex w-full flex-col">
          <div
            className="grid w-full grid-cols-[1fr_1fr_auto] gap-3"
            onClick={(event) => {
              const target = event.target;
              if (target instanceof Element && target.closest("a[href]")) {
                setLauncherOpen(false);
              }
            }}
          >
            {tenants != null && tenants.length > 0 ? (
              <div className={ACCOUNT_TILE_CLASS}>
                <SidebarTenantHeader
                  tenants={tenants}
                  tenantIconUrl={tenantIconUrl}
                  manageHref={tenantManageHref}
                  switchLabel={sidebarLabels?.switchTenant}
                  manageLabel={sidebarLabels?.manageTenants}
                  tenantIdCopiedLabel={sidebarLabels?.tenantIdCopied}
                  tenantIdLabel={sidebarLabels?.tenantId}
                  triggerClassName={LAUNCHER_ACCOUNT_TRIGGER}
                  menuSide="top"
                />
              </div>
            ) : null}
            <div className={tenants != null && tenants.length > 0 ? ACCOUNT_TILE_CLASS : `${ACCOUNT_TILE_CLASS} col-span-2`}>
              <SidebarUserFooter
                placement="launcher"
                userEmail={userEmail}
                userDisplayName={userDisplayName}
                userAvatarUrl={userAvatarUrl}
                currentLocale={currentLocale}
                labels={{
                  settings: sidebarLabels?.settings,
                  logout: sidebarLabels?.logout,
                  theme: sidebarLabels?.theme,
                  language: sidebarLabels?.language,
                }}
                triggerClassName={LAUNCHER_ACCOUNT_TRIGGER}
              />
            </div>
            <button
              type="button"
              data-simplave-launcher-settings
              onClick={() => go(SETTINGS_MODULE.href)}
              className="flex h-[52px] items-center gap-2 rounded-[5px] border border-[var(--color-divider)] bg-[var(--shell-card-bg)] px-4 text-sm font-semibold hover:bg-[var(--color-neutral-100)]"
            >
              <Settings className="size-4" strokeWidth={1.5} aria-hidden />
              {t(SETTINGS_MODULE.labelKey)}
            </button>
          </div>
        </div>
        <p className="m-0 text-center text-xs text-[var(--color-neutral-700)]">{t("nav.simplave.launcherHint")}</p>
      </div>
    </div>
  );
}
