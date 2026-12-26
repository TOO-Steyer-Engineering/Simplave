import { getServerTranslator } from "@/i18n/server";
import { DatabaseConfigCard } from "@/components/system/DatabaseConfigCard";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
  treePageSectionStackClass,
} from "@/components/layout/tree-page";
import {
  getRuntimeConfigPath,
  getRuntimeDatabaseProvider,
  getDatabaseRuntimeSettings,
  maskConnectionString,
  maskSecret,
} from "@/lib/database/runtime.server";
import { isContainerRunning } from "@/lib/runtime/docker.server";

export default async function DataHostingDatabasePage() {
  const { t } = await getServerTranslator();
  const [settings, provider] = await Promise.all([
    getDatabaseRuntimeSettings(),
    getRuntimeDatabaseProvider(),
  ]);

  const containerRunning =
    settings.provider === "self_hosted" && settings.selfHostedDocker?.containerName
      ? await isContainerRunning(settings.selfHostedDocker.containerName).catch(() => false)
      : undefined;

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
    <TreePageMain>
      <TreePageHeader title={t("nav.dataHostingDatabase")} />
      <TreePageSection variant="structured" className={treePageSectionStackClass}>
        <p className="mb-6 max-w-3xl text-sm text-[var(--shell-text-secondary)]">
          {t("configureDatabase.subtitle")}
        </p>
        <DatabaseConfigCard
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
      </TreePageSection>
    </TreePageMain>
  );
}
