import { DatabaseConfigCard } from "@/components/system/DatabaseConfigCard";
import { AiConfigCard } from "@/components/system/AiConfigCard";
import { NodeRedConfigCard } from "@/components/system/NodeRedConfigCard";
import { AdminConfigCard } from "@/components/system/AdminConfigCard";
import { ConfigureInstallerHeaderActions } from "@/components/system/ConfigureInstallerHeaderActions";
import { ConfigureInstallerTabs } from "@/components/system/ConfigureInstallerTabs";
import { ConfigureInstallerTabBadgesProvider } from "@/components/system/configure-installer-tab-badges";
import { BrandWordmark } from "@/components/brand/BrandLogo";
import { InstallerSurfaceBackground } from "@/components/backgrounds/InstallerSurfaceBackground";
import { INSTALLER_SURFACE_BASE } from "@/components/backgrounds/grainient-config";
import { getAiStatusAction } from "@/app/configure/database/ai-actions";
import { getNodeRedStatus } from "@/lib/automations/nodered.server";
import {
  buildAdminInstallerTabBadges,
  buildAiInstallerTabBadges,
  buildBlockedInstallerTabBadges,
  buildDatabaseInstallerTabBadges,
  buildNodeRedInstallerTabBadges,
} from "@/lib/configure/installer-tab-badges";
import { isConfigureInstallerDatabaseReady } from "@/lib/configure/installer-database-ready";
import {
  getRuntimeConfigPath,
  getRuntimeDatabaseProvider,
  getDatabaseRuntimeSettings,
  maskConnectionString,
  maskSecret,
} from "@/lib/database/runtime.server";
import { isContainerRunning } from "@/lib/runtime/docker.server";
import { getConfigureAdminSummary } from "@/lib/setup/first-setup.server";
import { getServerTranslator } from "@/i18n/server";

export default async function ConfigureDatabasePage() {
  const [settings, { t, locale }, provider, adminSummary] = await Promise.all([
    getDatabaseRuntimeSettings(),
    getServerTranslator(),
    getRuntimeDatabaseProvider(),
    getConfigureAdminSummary(),
  ]);

  const containerRunning =
    settings.provider === "self_hosted" && settings.selfHostedDocker?.containerName
      ? await isContainerRunning(settings.selfHostedDocker.containerName).catch(() => false)
      : undefined;

  const databaseReady = isConfigureInstallerDatabaseReady({
    configured: settings.configured,
    schemaReady: settings.schemaReady,
    installedVersion: settings.schemaStatus.installedVersion,
  });

  const [aiStatus, nodeRedStatus] = databaseReady
    ? await Promise.all([getAiStatusAction(), getNodeRedStatus()])
    : [null, null];

  const initialTabBadges = {
    database: buildDatabaseInstallerTabBadges(t, {
      configured: settings.configured,
      schemaReady: settings.schemaReady,
      installedVersion: settings.schemaStatus.installedVersion,
      containerRunning,
      activeProvider: settings.provider,
    }),
    ai: databaseReady
      ? buildAiInstallerTabBadges(t, aiStatus!)
      : buildBlockedInstallerTabBadges(t),
    n8n: databaseReady
      ? buildNodeRedInstallerTabBadges(t, nodeRedStatus!)
      : buildBlockedInstallerTabBadges(t),
    admin: databaseReady
      ? buildAdminInstallerTabBadges(t, adminSummary)
      : buildBlockedInstallerTabBadges(t),
  };

  const schemaStateLabel =
    settings.schemaStatus.state === "installed"
      ? t("configureDatabase.status.schemaInstalled")
      : settings.schemaStatus.state === "error"
        ? t("configureDatabase.status.schemaError")
        : settings.databaseUrlConfigured
          ? t("configureDatabase.status.schemaPending")
          : t("configureDatabase.status.schemaMissing");

  const sourceLabel =
    settings.source === "runtime"
      ? t("configureDatabase.status.sourceRuntime")
      : settings.source === "env"
        ? t("configureDatabase.status.sourceEnv")
        : t("configureDatabase.status.sourceNone");

  const schemaPendingLabel =
    settings.schemaStatus.pendingMigrationCount > 0
      ? t("configureDatabase.status.pendingCount", {
          count: settings.schemaStatus.pendingMigrationCount,
        })
      : t("configureDatabase.status.none");

  return (
    <main
      className="relative flex h-dvh flex-col overflow-hidden px-6 text-white"
      style={{ backgroundColor: INSTALLER_SURFACE_BASE }}
    >
      <InstallerSurfaceBackground />

      <ConfigureInstallerTabBadgesProvider initialTabBadges={initialTabBadges}>
        <div className="relative mx-auto flex h-full min-h-0 w-full max-w-6xl flex-col py-6">
          <div className="shrink-0 space-y-4">
            <header className="flex w-full flex-wrap items-center justify-between gap-2">
              <div className="inline-flex w-fit items-center text-xs font-semibold uppercase tracking-[0.28em] text-[var(--color-accent-300)]">
                {t("configureDatabase.badge")}
              </div>
              <ConfigureInstallerHeaderActions
                locale={locale}
                languageLabel={t("configureDatabase.language")}
              />
            </header>

            <div className="flex w-full justify-center">
              <BrandWordmark height={56} priority tone="light" decorative />
            </div>
          </div>

          <div className="mt-4 min-h-0 flex-1">
            <ConfigureInstallerTabs
              className="h-full"
              databaseReady={databaseReady}
              labels={{
              database: t("configureInstaller.tabs.database"),
              ai: t("configureInstaller.tabs.ai"),
              n8n: t("configureInstaller.tabs.n8n"),
              admin: t("configureInstaller.tabs.admin"),
            }}
            database={
            <DatabaseConfigCard
              embedded
              configured={settings.configured}
              schemaReady={settings.schemaReady}
              schemaError={settings.schemaStatus.lastError}
              sourceLabel={sourceLabel}
              updatedAtLabel={settings.updatedAt}
              schemaStateLabel={schemaStateLabel}
              schemaVersionLabel={
                settings.schemaStatus.installedVersion ??
                t("configureDatabase.status.noMigrationSaved")
              }
              schemaPendingLabel={schemaPendingLabel}
              schemaLastRunLabel={
                settings.schemaStatus.lastRunAt ??
                t("configureDatabase.status.notRunYet")
              }
              anonKeyPreview={
                settings.anonKey
                  ? maskSecret(settings.anonKey)
                  : t("configureDatabase.status.notSet")
              }
              serviceRoleKeyPreview={
                settings.serviceRoleKey
                  ? maskSecret(settings.serviceRoleKey)
                  : t("configureDatabase.status.notSet")
              }
              databaseUrlPreview={
                settings.databaseUrl
                  ? maskConnectionString(settings.databaseUrl)
                  : t("configureDatabase.status.notSet")
              }
              showAccessTokens={
                settings.provider === "supabase" ||
                Boolean(settings.anonKey?.trim() || settings.serviceRoleKey?.trim())
              }
              initialUrl={settings.url ?? ""}
              initialDatabaseUrl={settings.databaseUrl ?? ""}
              initialInstallationStatus={settings.schemaStatus.installation}
              configPath={getRuntimeConfigPath()}
              notSavedYetLabel={t("configureDatabase.status.notSavedYet")}
              initialProvider={provider}
              activeProvider={settings.provider}
              selfHostedDocker={settings.selfHostedDocker}
              containerRunning={containerRunning}
              installedVersion={settings.schemaStatus.installedVersion}
              pendingMigrationCount={settings.schemaStatus.pendingMigrationCount}
            />
          }
          ai={<AiConfigCard embedded databaseReady={databaseReady} />}
          n8n={<NodeRedConfigCard embedded databaseReady={databaseReady} />}
            admin={<AdminConfigCard embedded databaseReady={databaseReady} />}
            />
          </div>
        </div>
      </ConfigureInstallerTabBadgesProvider>
    </main>
  );
}
