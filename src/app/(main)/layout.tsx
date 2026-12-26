import { redirect } from "next/navigation";
import { Suspense } from "react";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { Routes } from "@/lib/routes";
import { getFilesSidebarVisible } from "@/lib/files/files-nav";
import {
  canSeeDataHostingNav,
  getMainAccessContext,
} from "@/lib/server/main-access";
import { ExpiringQualificationsBanner } from "@/app/(main)/dashboard/ExpiringQualificationsBanner";
import { I18nProvider } from "@/i18n/I18nProvider";
import { resolveSidebarNavHoverCard } from "@/lib/nav/sidebar-nav-hover";
import { buildArniSidebarSections } from "@/lib/nav/build-arni-sidebar-sections";
import { filterSidebarForEmployeeProfile } from "@/lib/nav/filter-sidebar-for-employee-profile";
import { getServerTranslator } from "@/i18n/server";
import { MainShell } from "@/app/(main)/MainShell";
import { TableRowAutoContextMenu } from "@/components/ui/table-row-auto-context-menu";
import { isDemoMode } from "@/lib/demo/demo-mode.server";
import { filterSidebarForDemo } from "@/lib/demo/demo-nav";
import DemoTour from "@/components/demo/DemoTour";
import { ShellHubNavigationProvider } from "@/components/navigation/ShellHubNavigationProvider";
import { AppQueryProvider } from "@/lib/query/AppQueryProvider";
import { loadBranding, getBrandingAssetUrl } from "@/app/(main)/company/branding/actions";
import { SaveFeedbackProvider } from "@/components/save-state";
import { CompanyThemeProvider } from "@/components/theme/CompanyThemeProvider";
import { DocumentThemeSync } from "@/components/theme/DocumentThemeSync";
import { getGuiScaleCssValue } from "@/lib/design/gui-scale";
import {
  effectiveThemeAndGuiFromBranding,
  effectiveThemeToCriticalCss,
} from "@/lib/theme/effective-theme";
import {
  getDatabaseRuntimeSettings,
  requiresDatabaseSetup,
} from "@/lib/database/runtime.server";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { collectAreaCreatePermissionKeys } from "@/lib/shell/area-create-registry";
import { loadOnboardingState } from "@/lib/setup/onboarding.server";
import { OnboardingGate } from "@/components/setup/OnboardingGate";
import { SetupFocusLightScope } from "@/components/setup/SetupFocusLightScope";
import { SetupGuideProvider } from "@/components/setup/SetupGuideProvider";
import { loadEffectiveRegionalSettings } from "@/lib/regional";
import { RegionalFormattersProvider } from "@/lib/regional/RegionalFormattersContext";
import { listMyTenants } from "@/lib/setup/tenant-membership.server";
import { getAiRuntimeConfig } from "@/lib/ai/ai-config";
import { SessionIdleGuard } from "@/components/auth/SessionIdleGuard";
import { loadMySessionPolicy } from "@/lib/auth/session-activity.server";
import { DEFAULT_INSTALLATION_SESSION_BOUNDS } from "@/lib/auth/session-policy";
import { isSessionPolicyDisabled } from "@/lib/auth/session-policy";
import { loadSetupWizardState } from "@/lib/setup/setup-wizard-progress.server";
import type { SetupWizardProgress } from "@/lib/setup/setup-wizard-progress";
import { loadSidebarFavoriteHrefs } from "@/lib/nav/load-sidebar-favorites";
import { resolveEmployeeShellIdentity } from "@/lib/hr/resolve-employee";
import { sidebarUserDisplayName } from "@/lib/hr/sidebar-user-display-name";
import { loadMainLayoutChromeParallel } from "@/lib/server/main-layout-chrome";

const EMPTY_WIZARD_PROGRESS: SetupWizardProgress = {
  completedTaskIds: [],
  skippedTaskIds: [],
};

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  // Demo-Modus (nur bei Anfragen über den Demo-Proxy) → Sidebar auf Kernbereiche.
  const demoMode = await isDemoMode();
  const settings = await getDatabaseRuntimeSettings();
  if (requiresDatabaseSetup(settings)) {
    redirect("/configure/database?next=%2Fdashboard");
  }

  const ctx = await (async () => {
    try {
      return await requireRequestAccessContext(Routes.auth.login);
    } catch (error) {
      if (isRedirectError(error)) throw error;
      redirect("/configure/database?error=connection_failed");
    }
  })();

  const { supabase, user, tenantId: currentTenantId, roles } = ctx;

  const chrome = await loadMainLayoutChromeParallel({
    favoriteHrefs: () => loadSidebarFavoriteHrefs(supabase, user.id, currentTenantId),
    access: () => getMainAccessContext(supabase, roles),
    employeeIdentity: () =>
      currentTenantId
        ? resolveEmployeeShellIdentity(supabase, user.id).catch(() => ({
            id: null,
            firstName: null,
            lastName: null,
          }))
        : Promise.resolve({ id: null, firstName: null, lastName: null }),
    canNotesNav: () => hasPermission(supabase, PERMISSION_KEYS.NOTES_READ),
    canInternalChat: () => hasPermission(supabase, PERMISSION_KEYS.CHAT_USE),
    canCollectionsNav: () => hasPermission(supabase, PERMISSION_KEYS.COLLECTIONS_READ),
    canFilesNav: () => getFilesSidebarVisible(supabase, currentTenantId),
    canSendInternalAnnouncement: () =>
      hasPermission(supabase, PERMISSION_KEYS.NOTIFICATIONS_WRITE),
    translator: () => getServerTranslator(currentTenantId ?? undefined),
    regionalSettings: () => loadEffectiveRegionalSettings(supabase, currentTenantId),
    tenantMemberships: () => listMyTenants(supabase),
    brandingResult: () => loadBranding(),
    profileRow: async () =>
      supabase.from("profiles").select("avatar_url, display_name").eq("id", user.id).maybeSingle(),
    aiConfig: () => getAiRuntimeConfig(),
    sessionPolicy: () => loadMySessionPolicy(),
    createPermissions: async () => {
      const keys = collectAreaCreatePermissionKeys();
      const flags = await Promise.all(
        keys.map(async (key) => ({
          key,
          ok: await hasPermission(supabase, key),
        })),
      );
      return flags.filter((row) => row.ok).map((row) => row.key);
    },
  });

  const favoriteHrefs = chrome.favoriteHrefs;
  const employeeId = chrome.employeeIdentity.id;
  const {
    canHr,
    canProjects,
    canFinance,
    canInventory,
    canCrm,
    canMail,
    canCalendar,
    isPlusAdmin,
    hrPlusEnabled,
    selfHostedEnabled,
  } = chrome.access;

  /**
   * Rollen kommen aus getRequestAccessContext: bei Dev-Bypass (DEV_FULL_SIDEBAR / Quick-Login-Admin)
   * ist dort synthetisch `admin` ergänzt → Module sichtbar ohne separates Layout-Flag.
   */
  const canSeeProjects = canProjects;
  // Externe ohne Projektrechte: Baustelle anzeigen, wenn sie in einem Projekt Mitglied sind.
  let canSiteNav = false;
  if (!canProjects && employeeId != null) {
    const { data: memberProjects } = await supabase.rpc("my_member_project_ids");
    canSiteNav = Array.isArray(memberProjects) && memberProjects.length > 0;
  }
  const canSeeCrm = canCrm;
  const canSeeFinance = canFinance;
  const canSeeInventory = canInventory;
  const canSeeHR = canHr;
  const showDataHostingNav = canSeeDataHostingNav(
    { isPlusAdmin, selfHostedEnabled },
    roles,
    settings.provider,
  );
  const tenantId = currentTenantId ?? undefined;

  const canNotesNav = chrome.canNotesNav;
  const canInternalChat = chrome.canInternalChat;
  const canCollectionsNav = chrome.canCollectionsNav;
  const canFilesNav = chrome.canFilesNav;
  const canSendInternalAnnouncement = chrome.canSendInternalAnnouncement;

  const grantedCreatePermissions = chrome.createPermissions;

  const { branding } = chrome.brandingResult;
  const [tenantIconUrl, onboardingState, wizardState] = await Promise.all([
    branding?.favicon_file_id != null
      ? getBrandingAssetUrl(branding.favicon_file_id)
      : Promise.resolve(null),
    tenantId && isPlusAdmin
      ? loadOnboardingState(supabase, tenantId)
      : Promise.resolve(null),
    tenantId && isPlusAdmin
      ? loadSetupWizardState(supabase, tenantId)
      : Promise.resolve(null),
  ]);

  const companySetupFocus = Boolean(onboardingState && !onboardingState.completed_at);
  const wizardProgress = wizardState?.progress ?? EMPTY_WIZARD_PROGRESS;
  const wizardAutoBlocks = wizardState?.autoBlocks ?? {};

  const { t, locale, messages } = chrome.translator;
  const navHover = (href: string) => resolveSidebarNavHoverCard(href, t);
  const regionalSettings = chrome.regionalSettings;
  const tenantMemberships = chrome.tenantMemberships;
  const tenantSwitcherTenants = tenantMemberships.map((m) => ({
    tenantId: m.tenantId,
    tenantName: m.tenantName,
    isActive: m.isActive,
    isDefault: m.isDefault,
  }));
  const profileRow = chrome.profileRow.data as
    | { avatar_url?: string | null; display_name?: string | null }
    | null;
  const rawAvatarUrl = profileRow?.avatar_url ?? null;
  // Avatar-URLs wurden teils absolut (mit Upload-Origin, z. B. :3000) gespeichert und schlagen
  // nach Origin-/Port-Wechsel fehl. Auf einen relativen Pfad normalisieren, damit sie gegen den
  // aktuellen Origin auflösen (die Storage-Route wird lokal von dieser App bereitgestellt).
  const userAvatarUrl =
    rawAvatarUrl && /^https?:\/\//i.test(rawAvatarUrl)
      ? (() => {
          try {
            const u = new URL(rawAvatarUrl);
            return `${u.pathname}${u.search}`;
          } catch {
            return rawAvatarUrl;
          }
        })()
      : rawAvatarUrl;
  const userDisplayName = sidebarUserDisplayName({
    firstName: chrome.employeeIdentity.firstName,
    lastName: chrome.employeeIdentity.lastName,
    displayName: profileRow?.display_name,
    email: user.email,
  });
  const aiConfig = chrome.aiConfig;
  const sessionPolicy = chrome.sessionPolicy;
  const { theme, guiScale, showScrollbars } = effectiveThemeAndGuiFromBranding(branding);
  const criticalThemeCss = effectiveThemeToCriticalCss(
    theme,
    getGuiScaleCssValue(guiScale)
  );

  return (
    <I18nProvider locale={locale} messages={messages}>
      {demoMode && <DemoTour />}
      <SessionIdleGuard
        disabled={isSessionPolicyDisabled() || !sessionPolicy}
        inactivityMinutes={sessionPolicy?.inactivityMinutes ?? DEFAULT_INSTALLATION_SESSION_BOUNDS.inactivityDefaultMinutes}
        timeboxHours={sessionPolicy?.timeboxHours ?? DEFAULT_INSTALLATION_SESSION_BOUNDS.timeboxDefaultHours}
        warningMinutes={sessionPolicy?.warningMinutes ?? 3}
        sessionStartedAt={sessionPolicy?.sessionStartedAt ?? null}
        lastActivityAt={sessionPolicy?.lastActivityAt ?? null}
      />
      <RegionalFormattersProvider settings={regionalSettings}>
      <style
        dangerouslySetInnerHTML={{
          __html: criticalThemeCss,
        }}
      />
      <DocumentThemeSync theme={theme} guiScale={guiScale} showScrollbars={showScrollbars} />
      <CompanyThemeProvider
        theme={theme}
        guiScale={guiScale}
        className="flex h-dvh max-h-dvh min-h-0 flex-col overflow-hidden overscroll-none bg-[var(--shell-app-bg)] text-[var(--shell-text-primary)]"
      >
        <SaveFeedbackProvider>
        <SetupFocusLightScope active={companySetupFocus}>
        <OnboardingGate required={companySetupFocus} />
        {hrPlusEnabled && (
          <div className="shrink-0">
            <ExpiringQualificationsBanner />
          </div>
        )}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <Suspense fallback={null}>
      <SetupGuideProvider
        initialProgress={wizardProgress}
        initialAutoBlocks={wizardAutoBlocks}
        disabled={!isPlusAdmin}
      >
      <MainShell
            companySetupFocus={companySetupFocus}
            userEmail={user.email}
            userDisplayName={userDisplayName}
            userAvatarUrl={userAvatarUrl}
            tenantIconUrl={tenantIconUrl}
            currentLocale={locale}
            aiAssistantEnabled={aiConfig.enabled}
            aiUserId={user.id}
            internalChatEnabled={canInternalChat}
            employeeId={employeeId}
            demoMode={demoMode}
            tenants={tenantSwitcherTenants}
            tenantManageHref="/settings/company/tenants"
            canSendInternalAnnouncement={canSendInternalAnnouncement}
            favoriteHrefs={favoriteHrefs}
            grantedCreatePermissions={grantedCreatePermissions}
            sidebarLabels={{
              switchTenant: t("nav.switchTenant"),
              manageTenants: t("nav.manageTenants"),
              tenantIdCopied: t("nav.tenantIdCopied"),
              tenantId: t("nav.tenantId"),
              settings: t("nav.settings.label"),
              logout: t("auth.logout"),
              theme: t("nav.appDesign"),
              language: t("common.language"),
            }}
            sections={filterSidebarForEmployeeProfile(
              filterSidebarForDemo(
                buildArniSidebarSections({
                  t,
                  navHover,
                  canMail,
                  canCalendar,
                  canNotesNav,
                  canFilesNav,
                  canCollectionsNav,
                  canSeeCrm,
                  canFinance: canSeeFinance,
                  canInventory: canSeeInventory,
                  canHr: canSeeHR,
                  canSeeProjects,
                  canSiteNav,
                  showAutomationsNav: showDataHostingNav,
                  openProject: null,
                  favoriteProjects: [],
                }),
                demoMode,
              ),
              employeeId != null,
            )}
          >
            <AppQueryProvider userId={user.id} tenantId={currentTenantId ?? ""}>
              <ShellHubNavigationProvider userId={user.id} tenantId={currentTenantId ?? ""}>
                {children}
                <TableRowAutoContextMenu />
              </ShellHubNavigationProvider>
            </AppQueryProvider>
          </MainShell>
      </SetupGuideProvider>
      </Suspense>
      </div>
        </SetupFocusLightScope>
        </SaveFeedbackProvider>
      </CompanyThemeProvider>
      </RegionalFormattersProvider>
    </I18nProvider>
  );
}
