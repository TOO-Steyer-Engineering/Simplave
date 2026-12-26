"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ShellBackButton } from "@/components/nav/ShellBackButton";
import { recordBackVisit } from "@/lib/nav/back-history";
import { AppSidebar } from "@/components/app-sidebar";
import type { TenantSwitcherTenant } from "@/app/(main)/TenantSwitcher";
import { ShellHeaderInsetProvider, useShellHeaderInsetRender } from "@/components/shell/ShellHeaderInset";
import {
  ShellMainHeaderSlotProvider,
  useShellMainHeaderSlotRender,
} from "@/components/shell/ShellMainHeaderSlot";
import { AreaCreateProvider } from "@/components/shell/AreaCreateContext";
import { ShellCreateMenuHost } from "@/components/shell/ShellCreateMenuHost";
import { MobileTabBar } from "@/components/shell/MobileTabBar";
import { MobileNavHub } from "@/components/shell/MobileNavHub";
import { SimplaveTabletRail } from "@/components/shell/SimplaveTabletRail";
import { SimplaveDesktopTopbar } from "@/components/shell/SimplaveDesktopTopbar";
import { SimplaveModuleLauncher } from "@/components/shell/SimplaveModuleLauncher";
import { trackRecentPath } from "@/lib/nav/recent-destinations";
import { SimplaveOfflineBanner } from "@/components/shell/SimplaveOfflineBanner";
import { ShellAreaProvider } from "@/components/shell/ShellAreaContext";
import { HeuteDayBand, type HeuteAttentionItem, type HeuteTimelineEntry } from "@/components/heute/HeuteDayBand";
import { usePhoneWorkView } from "@/hooks/use-phone-work-view";
import { isHeutePath } from "@/lib/nav/simplave-hub";
import { isSiteFieldPath, readPhoneWorkView } from "@/lib/nav/phone-work-view";
import { Routes } from "@/lib/routes";
import {
  readStoredTabletDayColumnOpen,
  resolveTabletDayColumnOpen,
  writeStoredTabletDayColumnOpen,
} from "@/lib/ui/tablet-day-column";
import { SetupGuideMobileChip } from "@/components/setup/SetupGuideMobileChip";
import { SetupGuideSidebar } from "@/components/setup/SetupGuideSidebar";
import { useSetupGuide } from "@/components/setup/SetupGuideProvider";
import {
  SidebarInset,
  SidebarProvider,
  useSidebar,
} from "@/components/ui/sidebar";
import { AiChatBridgeProvider } from "@/lib/ai/ai-chat-bridge-context";
import { InternalChatCallHost } from "@/components/chat/InternalChatCallHost";
import { InternalChatPanel } from "@/components/chat/InternalChatPanel";
import {
  InternalChatBridgeProvider,
  useInternalChatBridge,
} from "@/lib/chat/internal-chat-bridge-context";
import { useT } from "@/i18n/useT";
import { MailComposeProvider } from "@/components/mail/MailComposeProvider";
import { AtlasDialogProvider } from "@/components/ai/AtlasDialogProvider";
import { DocumentSummarizeDialogHost } from "@/components/ai/DocumentSummarizeDialogHost";
import { DocumentSummarizeDialogProvider } from "@/lib/ai/document-summarize-dialog-context";
import { NotificationDialogProvider } from "@/lib/notifications/notification-dialog-context";
import { SupportTicketDialogProvider } from "@/lib/support/support-ticket-dialog-context";
import { SupportTicketDialogHost } from "@/components/support/SupportTicketDialogHost";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";
import { useClientMounted } from "@/lib/react/use-client-mounted";
import { useIsTablet, useShowDayColumn, useSimplaveLayout } from "@/hooks/use-mobile";
import { SIMPLAVE_DAY_COLUMN_PX } from "@/lib/ui/simplave-breakpoints";
import "@/components/shell/simplave-shell-motion.css";
import {
  MOBILE_APP_STAGE_ATTR,
  MOBILE_SCROLL_SAFE_TOP_ATTR,
  MOBILE_SHELL_SAFE_TOP_ATTR,
  MOBILE_STATUS_SCRIM_ATTR,
} from "@/lib/ui/mobile-viewport";
import { matchesSetupFocusPath } from "@/lib/setup/setup-focus-path";
import { ChunkLoadRecovery } from "@/components/system/ChunkLoadRecovery";
import { MfaReminderBanner } from "@/app/(main)/dashboard/MfaReminderBanner";
import { usePhoneVirtualKeyboardOpen } from "@/lib/ui/phone-virtual-keyboard";
import { cn } from "@/lib/utils";
import { NavDensityProvider } from "@/lib/nav/nav-density-context";
import { CompactPagesHost } from "@/components/nav/CompactPagesMenu";
import { TimeTrackingPunchDialogProvider } from "@/lib/self-service/time-tracking-punch-dialog-context";
import { useMobileTabFavoriteHref } from "@/hooks/use-mobile-tab-favorite";

type MainShellProps = {
  companySetupFocus?: boolean;
  sections: SidebarSection[];
  children: React.ReactNode;
  userEmail?: string;
  userDisplayName?: string | null;
  userAvatarUrl?: string | null;
  tenantIconUrl?: string | null;
  currentLocale?: string;
  aiAssistantEnabled?: boolean;
  aiUserId?: string;
  internalChatEnabled?: boolean;
  employeeId?: string | null;
  heuteTimeline?: HeuteTimelineEntry[];
  heuteAttention?: HeuteAttentionItem[];
  /** Nur im eingebetteten Demo-Modus true → Sidebar auf Tablet-Breite eingeklappt. */
  demoMode?: boolean;
  tenants?: TenantSwitcherTenant[];
  tenantManageHref?: string;
  canSendInternalAnnouncement?: boolean;
  favoriteHrefs?: string[];
  /** Permission keys granted for area create menu filtering. */
  grantedCreatePermissions?: readonly string[];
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

function MainShellSidebarSlot({
  isSetupFocus,
  appSidebar,
}: {
  isSetupFocus: boolean;
  appSidebar: React.ReactNode;
}) {
  const guide = useSetupGuide();

  if (isSetupFocus) return null;
  if (guide.active) {
    return (
      <div className="relative z-30 hidden shrink-0 md:block">
        <SetupGuideSidebar />
      </div>
    );
  }
  return <div className="relative z-30 shrink-0">{appSidebar}</div>;
}

/** Sticky page chrome (ShellHeaderInset) — Desktop oben, Phone im unteren Dock. */
function MainShellPageSubheader({
  placement = "top",
  back = null,
}: {
  placement?: "top" | "phone-dock";
  /** Zurück zur letzten Seite (ShellBackButton). */
  back?: React.ReactNode;
}) {
  const inset = useShellHeaderInsetRender();
  const mainHeaderSlot = useShellMainHeaderSlotRender();
  const layout = useSimplaveLayout();
  if (inset == null && mainHeaderSlot == null && back == null) return null;

  /** Gleicher horizontaler Einzug wie `data-shell-content-body` (Tabs nicht am Rand). */
  const contentInsetX =
    layout === "desktop" ? "px-2" : layout === "tablet" ? "px-1.5" : "px-0";

  return (
    <div
      data-shell-page-subheader
      data-shell-page-subheader-placement={placement}
      className={cn(
        "flex shrink-0 flex-nowrap items-center gap-2 overflow-visible overscroll-none bg-[var(--shell-main-bg)] touch-none",
        placement === "phone-dock"
          ? "z-30 border-t border-[var(--color-divider,var(--shell-border-subtle))] px-2 py-2.5"
          : cn(
              "sticky top-0 z-30 border-b border-transparent py-1 max-sm:py-0",
              contentInsetX,
            ),
      )}
    >
      {back}
      {inset ? (
        <div className="flex h-7 max-h-7 min-h-0 min-w-0 flex-1 flex-nowrap items-center overflow-visible">{inset}</div>
      ) : (
        <div className="min-w-0 flex-1" />
      )}
      {mainHeaderSlot}
    </div>
  );
}

/**
 * Klappt die Seitenleiste im eingebetteten Demo-Modus auf Tablet-Breiten
 * (>= 768px und < 1024px) auf die Icon-Leiste ein, damit die Vorschau mehr
 * Inhaltsfläche zeigt. Außerhalb des Demo-Modus No-Op.
 */
function DemoTabletSidebarAutoCollapse({ enabled }: { enabled: boolean }) {
  const { setOpen } = useSidebar();
  const isTablet = useIsTablet();

  useEffect(() => {
    if (enabled && isTablet) setOpen(false);
  }, [enabled, isTablet, setOpen]);

  return null;
}

function MainShellGuideChrome({
  isSetupFocus,
  appSidebar,
  demoMode,
  sections,
  favoriteHrefs,
  tenants,
  tenantIconUrl,
  tenantManageHref,
  userEmail,
  userDisplayName,
  userAvatarUrl,
  currentLocale,
  sidebarLabels,
  chatEnabled,
  atlasEnabled,
  employeeId,
  heuteTimeline = [],
  heuteAttention = [],
  children,
}: {
  isSetupFocus: boolean;
  appSidebar: React.ReactNode;
  demoMode: boolean;
  sections: SidebarSection[];
  favoriteHrefs: string[];
  tenants?: TenantSwitcherTenant[];
  tenantIconUrl?: string | null;
  tenantManageHref?: string;
  userEmail?: string;
  userDisplayName?: string | null;
  userAvatarUrl?: string | null;
  currentLocale?: string;
  sidebarLabels?: MainShellProps["sidebarLabels"];
  chatEnabled: boolean;
  atlasEnabled: boolean;
  employeeId?: string | null;
  heuteTimeline?: HeuteTimelineEntry[];
  heuteAttention?: HeuteAttentionItem[];
  children: React.ReactNode;
}) {
  const guide = useSetupGuide();
  const t = useT();
  const layout = useSimplaveLayout();
  const showDayColumn = useShowDayColumn();
  const isMobile = layout === "phone";
  const isTablet = layout === "tablet";
  const isDesktop = layout === "desktop";
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const { openMobile, setOpenMobile } = useSidebar();
  const phoneWorkView = usePhoneWorkView();
  const onSiteField = isSiteFieldPath(pathname);

  // „Zuletzt“ im Modul-Menü: besuchte Seiten in diesem Browser merken. Auch Reiterwechsel
  // (?tab=…) zählen, sonst stand dort nur „Vertrieb“ statt „Vertrieb › Aufträge“.
  const searchParams = useSearchParams();
  const search = searchParams?.toString() ?? "";
  // Zurück-Knopf: vorherige Seite dieser Sitzung (mit Reiter/Filtern).
  const [backHref, setBackHref] = useState<string | null>(null);
  useEffect(() => {
    const url = search ? `${pathname}?${search}` : pathname;
    trackRecentPath(url);
    setBackHref(recordBackVisit(url));
  }, [pathname, search]);
  const backButton = backHref ? <ShellBackButton href={backHref} sections={sections} /> : null;
  // Handy: auf der Seite des Kurzbefehls in der Fußleiste (z. B. Zeiterfassung) kein Zurück –
  // die Seite ist direkt erreichbar, die Fläche gehört dem Inhalt.
  const tabFavoriteHref = useMobileTabFavoriteHref();
  const onTabFavoriteRoot = pathname === tabFavoriteHref.split("?")[0];
  const onHeute = isHeutePath(pathname);
  // Heute-Spalte standardmäßig nur, wenn daneben genug Platz bleibt (schmale Desktops/iPad quer: zu).
  const dayColumnDefaultOpen = showDayColumn;
  const [dayColumnOpen, setDayColumnOpen] = useState(() => {
    if ((isTablet || isDesktop) && onHeute) return true;
    return resolveTabletDayColumnOpen(readStoredTabletDayColumnOpen(), dayColumnDefaultOpen);
  });
  const dayColumnSlot = (isTablet || isDesktop) && !isSetupFocus;
  const showPageSubheader = !isSetupFocus && !onHeute;
  const chromeDockRef = useRef<HTMLDivElement>(null);
  const phoneKeyboardOpen = usePhoneVirtualKeyboardOpen();

  useLayoutEffect(() => {
    if (!isMobile) return;
    const dock = chromeDockRef.current;
    const inset = dock?.closest("[data-simplave-shell]") as HTMLElement | null;
    if (!dock || !inset) return;
    const apply = () => {
      inset.style.setProperty("--mobile-chrome-dock-height", `${Math.round(dock.getBoundingClientRect().height)}px`);
    };
    apply();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(apply) : null;
    ro?.observe(dock);
    return () => {
      ro?.disconnect();
      inset.style.removeProperty("--mobile-chrome-dock-height");
    };
  }, [isMobile, showPageSubheader, openMobile, phoneKeyboardOpen, onSiteField]);

  useEffect(() => {
    if (!isMobile || isSiteFieldPath(pathname)) return;
    if (readPhoneWorkView() !== "site") return;
    router.replace(Routes.site);
  }, [isMobile, pathname, phoneWorkView, router]);

  useEffect(() => {
    setOpenMobile(false);
  }, [pathname, setOpenMobile]);

  useEffect(() => {
    if (readStoredTabletDayColumnOpen() !== null) return;
    if ((isTablet || isDesktop) && onHeute) return;
    setDayColumnOpen(dayColumnDefaultOpen);
  }, [dayColumnDefaultOpen, isDesktop, isTablet, onHeute]);

  useEffect(() => {
    if ((!isTablet && !isDesktop) || !onHeute) return;
    setDayColumnOpen(true);
    writeStoredTabletDayColumnOpen(true);
    router.replace(Routes.dashboard);
  }, [isDesktop, isTablet, onHeute, router]);

  // Tablet auf der Baustelle: Die Baustelle hat ihr eigenes „Heute“ (Stempeluhr, Tagesliste),
  // die Heute-Spalte klappt ein, damit Plan und Raum Platz haben. Ein Tipp auf Heute öffnet sie.
  useEffect(() => {
    if (!isTablet) return;
    if (onSiteField) setDayColumnOpen(false);
    else setDayColumnOpen(resolveTabletDayColumnOpen(readStoredTabletDayColumnOpen(), dayColumnDefaultOpen));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur beim Betreten und Verlassen der Baustelle
  }, [isTablet, onSiteField]);

  function toggleDayColumn() {
    setDayColumnOpen((prev) => {
      const next = !prev;
      writeStoredTabletDayColumnOpen(next);
      return next;
    });
  }

  return (
    <>
      <DemoTabletSidebarAutoCollapse enabled={demoMode} />
      {guide.active && !isSetupFocus ? (
        <MainShellSidebarSlot isSetupFocus={isSetupFocus} appSidebar={null} />
      ) : null}
      {isSetupFocus ? null : (
        <div
          data-shell-runtime-hosts=""
          className="pointer-events-none absolute h-0 w-0 overflow-visible"
        >
          {appSidebar}
        </div>
      )}
      {isSetupFocus || !isTablet ? null : (
        <SimplaveTabletRail
          userEmail={userEmail}
          userDisplayName={userDisplayName}
          userAvatarUrl={userAvatarUrl}
          currentLocale={currentLocale}
          sidebarLabels={sidebarLabels}
          heuteOpen={dayColumnOpen}
          onHeuteToggle={toggleDayColumn}
          chatEnabled={chatEnabled}
          atlasEnabled={atlasEnabled}
          back={backHref ? <ShellBackButton href={backHref} sections={sections} variant="rail" /> : null}
        />
      )}
      {guide.active && isMobile ? <SetupGuideMobileChip /> : null}
      <ShellMainHeaderSlotProvider>
        <ShellHeaderInsetProvider>
          <ShellCreateMenuHost />
          <SidebarInset
            data-simplave-shell={layout}
            {...(isMobile ? { [MOBILE_SHELL_SAFE_TOP_ATTR]: "" } : {})}
            {...(isMobile && phoneKeyboardOpen ? { "data-phone-keyboard-open": "" } : {})}
            className={cn(
              "relative z-20 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden overscroll-none bg-[var(--shell-main-bg)]",
            )}
          >
            {/* Tastatur: Navigation überspringen (WCAG 2.4.1). */}
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-[5px] focus:bg-[var(--theme-button-primary-bg)] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-[var(--fg-on-accent)]"
            >
              {t("common.skipToContent")}
            </a>
            {isMobile ? <div {...{ [MOBILE_STATUS_SCRIM_ATTR]: "" }} aria-hidden="true" /> : null}
            {isDesktop && !isSetupFocus ? (
              <SimplaveDesktopTopbar
                back={backButton}
                atlasEnabled={atlasEnabled}
                chatEnabled={chatEnabled}
                heuteOpen={dayColumnOpen}
                onHeuteToggle={toggleDayColumn}
                userEmail={userEmail}
                userDisplayName={userDisplayName}
                userAvatarUrl={userAvatarUrl}
                currentLocale={currentLocale}
                sidebarLabels={sidebarLabels}
              />
            ) : null}
            {(isDesktop || isTablet) && !isSetupFocus ? (
              <SimplaveModuleLauncher
                sections={sections}
                tenants={tenants}
                tenantIconUrl={tenantIconUrl}
                tenantManageHref={tenantManageHref}
                userEmail={userEmail}
                userDisplayName={userDisplayName}
                userAvatarUrl={userAvatarUrl}
                currentLocale={currentLocale}
                sidebarLabels={sidebarLabels}
              />
            ) : null}
            {isSetupFocus ? null : <MfaReminderBanner />}
            {isSetupFocus ? null : <SimplaveOfflineBanner />}
            <div
              {...(isMobile ? { [MOBILE_APP_STAGE_ATTR]: "" } : {})}
              className="relative flex min-h-0 flex-1 flex-col overflow-hidden overscroll-none"
            >
              {isMobile ? (
                <div {...{ [MOBILE_SCROLL_SAFE_TOP_ATTR]: "" }} aria-hidden="true" />
              ) : null}
              <div
                id="main-content"
                tabIndex={-1}
                data-shell-content-scroll
                className={cn(
                  "flex min-h-0 min-w-0 w-full flex-1",
                  dayColumnSlot ? "flex-row" : "flex-col",
                  isSetupFocus
                    ? "overflow-y-auto overflow-x-hidden p-3 max-sm:overflow-hidden sm:p-6"
                    : "overflow-y-auto overflow-x-hidden data-[browse-lock-scroll=true]:overflow-y-hidden",
                  !isSetupFocus &&
                    (isMobile
                      ? "overscroll-none touch-pan-y"
                      : "overscroll-y-contain"),
                )}
              >
                {dayColumnSlot ? (
                  <div
                    id="simplave-day-column"
                    data-simplave-day-column
                    data-open={dayColumnOpen ? "true" : "false"}
                    aria-hidden={dayColumnOpen ? undefined : true}
                    inert={dayColumnOpen ? undefined : true}
                    className="simplave-day-column"
                    style={{ ["--simplave-day-column" as string]: `${SIMPLAVE_DAY_COLUMN_PX}px` }}
                  >
                    <div className="simplave-day-column-pane">
                      <HeuteDayBand
                        compact
                        employeeId={employeeId}
                        timeline={heuteTimeline}
                        attention={heuteAttention}
                      />
                    </div>
                  </div>
                ) : null}
                <div
                  data-shell-content-column
                  className="flex min-h-0 min-w-0 w-full flex-1 flex-col"
                >
                  {showPageSubheader && !isMobile ? (
                    // Zurück sitzt am PC in der Kopfleiste, am iPad in der Leiste links: hier
                    // keine eigene Zeile mehr, die nur für den Knopf Platz wegnimmt.
                    <MainShellPageSubheader back={isSetupFocus ? backButton : null} />
                  ) : null}
                  <div
                    data-shell-content-body
                    className={cn(
                      "flex min-h-0 min-w-0 w-full flex-1 flex-col",
                      isSetupFocus ? undefined : isDesktop ? "p-2" : isTablet ? "p-1.5" : "p-0",
                    )}
                  >
                    {isSetupFocus || isMobile ? null : <CompactPagesHost />}
                    {(isTablet || isDesktop) && onHeute ? null : children}
                  </div>
                </div>
              </div>
              {isSetupFocus || !isMobile || !openMobile ? null : (
                <MobileNavHub
                  sections={sections}
                  favoriteHrefs={favoriteHrefs}
                  tenants={tenants}
                  tenantIconUrl={tenantIconUrl}
                  tenantManageHref={tenantManageHref}
                  userEmail={userEmail}
                  userDisplayName={userDisplayName}
                  userAvatarUrl={userAvatarUrl}
                  currentLocale={currentLocale}
                  chatEnabled={chatEnabled}
                  sidebarLabels={sidebarLabels}
                />
              )}
            </div>
            {isSetupFocus || !isMobile || onSiteField ? null : (
              <div
                data-mobile-chrome-dock=""
                ref={chromeDockRef}
                className="absolute inset-x-0 bottom-0 z-50 flex flex-col"
              >
                {showPageSubheader && !openMobile ? (
                  <MainShellPageSubheader placement="phone-dock" back={onTabFavoriteRoot ? null : backButton} />
                ) : null}
                <MobileTabBar chatEnabled={chatEnabled} atlasEnabled={atlasEnabled} />
              </div>
            )}
          </SidebarInset>
        </ShellHeaderInsetProvider>
      </ShellMainHeaderSlotProvider>
    </>
  );
}

function MainShellChrome({
  companySetupFocus = false,
  sections,
  children,
  userEmail,
  userDisplayName,
  userAvatarUrl,
  tenantIconUrl,
  currentLocale,
  aiAssistantEnabled,
  aiUserId,
  internalChatEnabled = false,
  employeeId = null,
  heuteTimeline = [],
  heuteAttention = [],
  demoMode = false,
  tenants,
  tenantManageHref,
  canSendInternalAnnouncement,
  favoriteHrefs = [],
  grantedCreatePermissions = [],
  sidebarLabels,
}: MainShellProps) {
  const t = useT();
  const pathname = usePathname();
  const mounted = useClientMounted();
  const { setOpen: setInternalChatOpen, unreadCount } = useInternalChatBridge();
  const isSetupFocus =
    companySetupFocus && (!mounted || matchesSetupFocusPath(pathname));

  const appSidebar = (
    <AppSidebar
      hostOnly
      sections={sections}
      favoriteHrefs={favoriteHrefs}
      userEmail={userEmail}
      userDisplayName={userDisplayName}
      userAvatarUrl={userAvatarUrl}
      tenantIconUrl={tenantIconUrl}
      currentLocale={currentLocale}
      aiAssistantEnabled={aiAssistantEnabled}
      aiUserId={aiUserId}
      internalChatEnabled={internalChatEnabled}
      onOpenInternalChat={() => setInternalChatOpen(true)}
      unreadChatCount={unreadCount}
      employeeId={employeeId}
      tenants={tenants}
      tenantManageHref={tenantManageHref}
      labels={{
        ...sidebarLabels,
        sidebarRailResize: t("nav.sidebarRailResize"),
        sidebarRailExpand: t("nav.sidebarRailExpand"),
        sidebarCollapse: t("nav.sidebarCollapse"),
        sidebarExpand: t("nav.sidebarExpand"),
      }}
    />
  );

  return (
    <TimeTrackingPunchDialogProvider employeeId={employeeId ?? null}>
      <NavDensityProvider userId={aiUserId ?? ""} sections={sections}>
        <SidebarProvider className="relative isolate flex h-full min-h-0 min-w-0 flex-1">
          <ShellAreaProvider>
          <AreaCreateProvider grantedPermissions={grantedCreatePermissions}>
            <MainShellGuideChrome
              isSetupFocus={isSetupFocus}
              appSidebar={appSidebar}
              demoMode={demoMode}
              sections={sections}
              favoriteHrefs={favoriteHrefs}
              tenants={tenants}
              tenantIconUrl={tenantIconUrl}
              tenantManageHref={tenantManageHref}
              userEmail={userEmail}
              userDisplayName={userDisplayName}
              userAvatarUrl={userAvatarUrl}
              currentLocale={currentLocale}
              sidebarLabels={sidebarLabels}
              chatEnabled={internalChatEnabled}
              atlasEnabled={Boolean(aiAssistantEnabled && aiUserId)}
              employeeId={employeeId}
              heuteTimeline={heuteTimeline}
              heuteAttention={heuteAttention}
            >
              {children}
            </MainShellGuideChrome>
          </AreaCreateProvider>
          </ShellAreaProvider>
        </SidebarProvider>
      </NavDensityProvider>
      {internalChatEnabled && aiUserId ? (
        <>
          <InternalChatPanel userId={aiUserId} userAvatarUrl={userAvatarUrl} />
          <InternalChatCallHost userId={aiUserId} />
        </>
      ) : null}
    </TimeTrackingPunchDialogProvider>
  );
}

export function MainShell(props: MainShellProps) {
  const { aiUserId, internalChatEnabled = false } = props;

  return (
    <MailComposeProvider>
      <DocumentSummarizeDialogProvider>
        <AtlasDialogProvider currentUserId={aiUserId ?? ""}>
        <NotificationDialogProvider
          tenants={props.tenants ?? []}
          canSendInternalAnnouncement={props.canSendInternalAnnouncement}
        >
          <SupportTicketDialogProvider>
            <ChunkLoadRecovery />
            <InternalChatBridgeProvider enabled={internalChatEnabled}>
              <AiChatBridgeProvider>
                <MainShellChrome {...props} />
              </AiChatBridgeProvider>
            </InternalChatBridgeProvider>
            <SupportTicketDialogHost />
          </SupportTicketDialogProvider>
        </NotificationDialogProvider>
          <DocumentSummarizeDialogHost />
        </AtlasDialogProvider>
      </DocumentSummarizeDialogProvider>
    </MailComposeProvider>
  );
}
