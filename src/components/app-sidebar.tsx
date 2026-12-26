"use client";

import dynamic from "next/dynamic";
import { SidebarNav } from "@/app/(main)/SidebarNav";
import NotificationBell from "@/app/(main)/dashboard/NotificationBell";
import type { TenantSwitcherTenant } from "@/app/(main)/TenantSwitcher";
import { GlobalSearchField } from "@/components/search/GlobalSearchField";
import { SidebarFooterUtilities } from "@/components/sidebar/SidebarFooterUtilities";
import { TimeTrackingPunchDialogHost } from "@/lib/self-service/time-tracking-punch-dialog-context";
import { SidebarTenantHeader } from "@/components/sidebar/SidebarTenantHeader";
import { SidebarUserFooter } from "@/components/sidebar/SidebarUserFooter";
import { ShellCreateMenu } from "@/components/shell/ShellCreateMenu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAiChatBridge } from "@/lib/ai/ai-chat-bridge-context";
import { ReceiptScanDialogHost } from "@/components/finance/ReceiptScanDialogHost";
import { SupportTicketBackgroundSync } from "@/components/support/SupportTicketBackgroundSync";
import { LiveNotificationWatcher } from "@/components/notifications/LiveNotificationWatcher";
import { InternalAnnouncementComposeDialog } from "@/components/notifications/InternalAnnouncementComposeDialog";
import { ReceiptScanDialogProvider } from "@/lib/finance/receipt-scan-dialog-context";
import { useNavDensity } from "@/lib/nav/nav-density-context";
import {
  SIDEBAR_HEADER_CHROME_NARROW_CREATE_ROW_CLASS,
  SIDEBAR_HEADER_CHROME_NARROW_SEARCH_WRAP_CLASS,
} from "@/lib/nav/sidebar-compact-layout";
import { SHELL_STRIP_HEIGHT_CLASS } from "@/lib/nav/sidebar-nav-styles";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";
import { cn } from "@/lib/utils";

const AiChatWidget = dynamic(
  () => import("@/components/ai/AiChatWidget").then((mod) => mod.AiChatWidget),
  { ssr: false },
);

type AppSidebarProps = {
  /** Nur Dialog-/Event-Hosts, keine sichtbare ARNI-Sidebar (Simplave-Chrome). */
  hostOnly?: boolean;
  sections: SidebarSection[];
  favoriteHrefs?: string[];
  mfaEnrollmentRequired?: boolean;
  userEmail?: string;
  userDisplayName?: string | null;
  userAvatarUrl?: string | null;
  tenantIconUrl?: string | null;
  currentLocale?: string;
  aiAssistantEnabled?: boolean;
  aiUserId?: string;
  internalChatEnabled?: boolean;
  onOpenInternalChat?: () => void;
  unreadChatCount?: number;
  employeeId?: string | null;
  tenants?: TenantSwitcherTenant[];
  tenantManageHref?: string;
  labels?: {
    switchTenant?: string;
    manageTenants?: string;
    tenantIdCopied?: string;
    tenantId?: string;
    settings?: string;
    logout?: string;
    theme?: string;
    language?: string;
    sidebarRailResize?: string;
    sidebarRailExpand?: string;
    sidebarCollapse?: string;
    sidebarExpand?: string;
  };
};

function SidebarGlobalSearch() {
  const { state, isMobile } = useSidebar();
  const density = useNavDensity();
  const compact = density === "compact" || (!isMobile && state === "collapsed");
  return (
    <div className={SIDEBAR_HEADER_CHROME_NARROW_SEARCH_WRAP_CLASS}>
      <GlobalSearchField compact={compact} className={compact ? undefined : "w-full max-w-none"} />
    </div>
  );
}

function AppSidebarCollapseTrigger({
  collapseLabel,
  expandLabel,
}: {
  collapseLabel?: string;
  expandLabel?: string;
}) {
  const { open } = useSidebar();
  const density = useNavDensity();
  if (density === "compact") return null;
  return (
    <SidebarTrigger
      className="hidden size-8 shrink-0 md:flex"
      aria-label={open ? collapseLabel : expandLabel}
    />
  );
}

/**
 * shadcn/ui-Sidebar-Wrapper für die ERP-Hauptnavigation.
 * Mandant · Suche · Erstellen · Utilities · Nav · Benutzer-Menü.
 */
export function AppSidebar({
  hostOnly = false,
  sections,
  favoriteHrefs,
  mfaEnrollmentRequired,
  userEmail,
  userDisplayName,
  userAvatarUrl,
  tenantIconUrl,
  currentLocale,
  aiAssistantEnabled,
  aiUserId,
  internalChatEnabled,
  onOpenInternalChat,
  unreadChatCount,
  employeeId = null,
  tenants,
  tenantManageHref = "/settings/company/tenants",
  labels,
}: AppSidebarProps) {
  const hasTenants = tenants != null && tenants.length > 0;
  const { open: aiChatOpen, setOpen: setAiChatOpen } = useAiChatBridge();
  const { isMobile } = useSidebar();
  const chromeHidden = hostOnly || isMobile;

  return (
    <ReceiptScanDialogProvider>
      {chromeHidden ? (
        <GlobalSearchField hideTrigger />
      ) : (
      <Sidebar
        collapsible="icon"
        className="!absolute inset-y-0 left-0 z-30 !h-full !max-h-full border-transparent bg-sidebar md:!flex [&_[data-slot=sidebar-inner]]:min-h-0 [&_[data-slot=sidebar-inner]]:overflow-visible [&_[data-slot=sidebar-rail]]:z-40"
      >
      <SidebarHeader className="shrink-0 gap-0 border-b border-transparent p-0">
          {hasTenants ? (
            <div
              className={cn(
                "flex min-w-0 items-center px-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0",
                SHELL_STRIP_HEIGHT_CLASS,
              )}
            >
              <SidebarTenantHeader
                tenants={tenants}
                tenantIconUrl={tenantIconUrl}
                manageHref={tenantManageHref}
                switchLabel={labels?.switchTenant}
                manageLabel={labels?.manageTenants}
                tenantIdCopiedLabel={labels?.tenantIdCopied}
                tenantIdLabel={labels?.tenantId}
              />
            </div>
          ) : null}
          <SidebarGlobalSearch />
          <SidebarSeparator className="mx-2 my-1" />
          <div className={SIDEBAR_HEADER_CHROME_NARROW_CREATE_ROW_CLASS}>
            <ShellCreateMenu />
            <AppSidebarCollapseTrigger
              collapseLabel={labels?.sidebarCollapse}
              expandLabel={labels?.sidebarExpand}
            />
          </div>
          <div className="px-2 pb-2 group-data-[collapsible=icon]:px-0">
            <SidebarFooterUtilities
              aiAssistantEnabled={aiAssistantEnabled}
              aiUserId={aiUserId}
              onOpenAiChat={() => setAiChatOpen(true)}
              internalChatEnabled={internalChatEnabled}
              onOpenInternalChat={onOpenInternalChat}
              unreadChatCount={unreadChatCount}
              showPunchClock={employeeId != null}
            />
          </div>
        </SidebarHeader>
      <SidebarContent className="min-h-0 flex-1 overflow-y-auto group-data-[collapsible=icon]:overflow-x-visible group-data-[collapsible=icon]:overflow-y-auto">
        <SidebarSeparator className="mx-2 my-1" />
        <SidebarNav
          sections={sections}
          favoriteHrefs={favoriteHrefs}
          mfaEnrollmentRequired={mfaEnrollmentRequired}
        />
      </SidebarContent>
      <SidebarFooter className="shrink-0 gap-1 border-t border-transparent">
        <SidebarUserFooter
          placement="footer"
          userEmail={userEmail}
          userDisplayName={userDisplayName}
          userAvatarUrl={userAvatarUrl}
          currentLocale={currentLocale}
          labels={{
            settings: labels?.settings,
            logout: labels?.logout,
            theme: labels?.theme,
            language: labels?.language,
          }}
        />
      </SidebarFooter>
      <SidebarRail
        resizeHint={labels?.sidebarRailResize}
        expandHint={labels?.sidebarRailExpand}
      />
      </Sidebar>
      )}
      <SupportTicketBackgroundSync />
      <LiveNotificationWatcher />
      <TimeTrackingPunchDialogHost />
      <NotificationBell variant="host" />
      <InternalAnnouncementComposeDialog />
      <ReceiptScanDialogHost />
      {aiAssistantEnabled && aiUserId ? (
        <AiChatWidget
          variant="host"
          userId={aiUserId}
          userAvatarUrl={userAvatarUrl}
          open={aiChatOpen}
          onOpenChange={setAiChatOpen}
        />
      ) : null}
      </ReceiptScanDialogProvider>
  );
}
