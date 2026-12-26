"use client";

import * as React from "react";
import { useT } from "@/i18n/useT";
import { useI18n } from "@/i18n/I18nProvider";
import { formatMigrationVersionForDisplay } from "@/lib/database/format-migration-version";
import { StatusBadge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button-classes";
import { SelfHostedConfigForm } from "@/components/system/SelfHostedConfigForm";
import {
  SelfHostedDockerUnavailableNotice,
  SelfHostedSystemStatusRows,
  useSelfHostedDockerStatus,
} from "@/components/system/self-hosted-system-status";
import { InstallerConfigDialog } from "@/components/system/InstallerConfigDialog";
import {
  ConfigurePanelShell,
} from "@/components/system/ConfigurePanelShell";
import { ConfigureStatusRow } from "@/components/system/ConfigureStatusRow";
import {
  useRegisterInstallerTabBadges,
  type InstallerTabBadge,
} from "@/components/system/configure-installer-tab-badges";
import { isDatabaseInstallerConnected } from "@/lib/configure/installer-database-ready";
import {
  type DatabaseProvider,
  type SelfHostedDockerPublicInfo,
  type DatabaseSchemaInstallationStatus,
} from "@/lib/database/config";
import { DatabaseSchemaInstallationProgress } from "@/components/system/DatabaseSchemaInstallationProgress";
import { isSchemaInstallInProgress, useLiveSchemaInstallStatus } from "@/components/system/use-live-schema-install-status";

export type StackContainerStatusPublic = {
  name: string;
  role: "gotrue" | "postgrest" | "storage";
  configured: boolean;
  running: boolean;
};

type DatabaseConfigCardProps = {
  configured: boolean;
  schemaReady: boolean;
  schemaError: string | null;
  sourceLabel: string;
  updatedAtLabel: string | null;
  schemaStateLabel: string;
  schemaVersionLabel: string;
  schemaPendingLabel: string;
  schemaLastRunLabel: string;
  anonKeyPreview: string;
  serviceRoleKeyPreview: string;
  databaseUrlPreview: string;
  showAccessTokens?: boolean;
  initialUrl: string;
  initialDatabaseUrl: string;
  initialInstallationStatus: DatabaseSchemaInstallationStatus | null;
  configPath?: string;
  notSavedYetLabel: string;
  initialProvider: DatabaseProvider;
  activeProvider: DatabaseProvider;
  selfHostedDocker: SelfHostedDockerPublicInfo | null;
  containerRunning?: boolean;
  installedVersion?: string | null;
  stackStatus?: StackContainerStatusPublic[] | null;
  pendingMigrationCount: number;
  className?: string;
  embedded?: boolean;
};

// Self-Hosted (Docker) ist die einzige On-Premise-Option im Installer-Modal.
// „Eigener Server“ (Postgres) ist vorübergehend deaktiviert.

export function DatabaseConfigCard({
  configured,
  schemaReady,
  schemaError,
  sourceLabel,
  updatedAtLabel,
  schemaStateLabel,
  schemaVersionLabel,
  schemaPendingLabel,
  schemaLastRunLabel,
  anonKeyPreview,
  serviceRoleKeyPreview,
  databaseUrlPreview,
  showAccessTokens = false,
  initialUrl,
  initialDatabaseUrl,
  initialInstallationStatus,
  configPath,
  notSavedYetLabel,
  initialProvider,
  activeProvider,
  selfHostedDocker,
  containerRunning,
  installedVersion,
  pendingMigrationCount,
  className,
  embedded = false,
}: DatabaseConfigCardProps) {
  const t = useT();
  const { locale } = useI18n();
  const formattedSchemaVersion = React.useMemo(
    () => formatMigrationVersionForDisplay(schemaVersionLabel, locale),
    [schemaVersionLabel, locale],
  );
  // Zeitstempel kommen als ISO-String; wie die Migrationsversion lokal formatieren.
  const formatTimestamp = React.useCallback(
    (value: string | null) => {
      if (!value || !/^\d{4}-\d{2}-\d{2}T/.test(value)) return value;
      const date = new Date(value);
      return Number.isNaN(date.getTime())
        ? value
        : date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
    },
    [locale],
  );
  const [open, setOpen] = React.useState(false);
  const {
    installation: liveSchemaInstallation,
    logLines: schemaLogLines,
    schemaReady: liveSchemaReady,
  } = useLiveSchemaInstallStatus(initialInstallationStatus, schemaReady);

  const effectiveInstalledVersion =
    liveSchemaInstallation?.lastAppliedVersion ?? installedVersion;

  const schemaInstallActive = isSchemaInstallInProgress(liveSchemaInstallation);
  const showLiveSchemaProgress =
    schemaInstallActive || liveSchemaInstallation?.phase === "error";

  const activePillLabel = configured
    ? t("configureDatabase.status.active")
    : t("configureDatabase.status.inactive");

  const dbConnected = isDatabaseInstallerConnected({
    configured,
    schemaReady: liveSchemaReady,
    installedVersion: effectiveInstalledVersion,
    activeProvider,
    containerRunning,
  });

  const connectedPillLabel = dbConnected
    ? t("configureDatabase.status.configured")
    : t("configureDatabase.status.notConfigured");

  const providerLabel =
    activeProvider === "self_hosted"
      ? t("configureDatabase.providers.selfHosted")
      : activeProvider === "postgres"
        ? t("configureDatabase.providers.postgres")
        : t("configureDatabase.providers.supabase");

  const showSelfHostedSystem = activeProvider === "self_hosted";
  const { status: dockerStatus, refresh: refreshDockerStatus } =
    useSelfHostedDockerStatus(showSelfHostedSystem);

  const handleSuccess = () => {
    void refreshDockerStatus();
    window.setTimeout(() => setOpen(false), 1500);
  };

  const installerTabBadges = React.useMemo<InstallerTabBadge[]>(
    () => [
      {
        ok: configured,
        label: activePillLabel,
        hint: t("configureInstaller.tabBadgeHints.databaseActive"),
      },
      {
        ok: dbConnected,
        label: connectedPillLabel,
        hint: t("configureInstaller.tabBadgeHints.databaseConnected"),
      },
    ],
    [activePillLabel, configured, connectedPillLabel, dbConnected, t],
  );
  useRegisterInstallerTabBadges("database", embedded ? installerTabBadges : null);

  return (
    <>
      <ConfigurePanelShell
        embedded={embedded}
        className={className}
        header={
          <>
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-[var(--shell-text-primary)]">
                {t("configureDatabase.status.title")}
              </h2>
              <p className="text-xs text-[var(--shell-text-muted)]">{sourceLabel}</p>
            </div>
            {!embedded ? (
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge ok={configured}>{activePillLabel}</StatusBadge>
                <StatusBadge ok={dbConnected}>{connectedPillLabel}</StatusBadge>
              </div>
            ) : null}
          </>
        }
        status={
          <>
            <dl className="min-w-0 space-y-2">
              <ConfigureStatusRow
                label={t("configureDatabase.status.provider")}
                value={providerLabel}
              />
              {showSelfHostedSystem ? (
                <SelfHostedSystemStatusRows status={dockerStatus} />
              ) : null}
              <ConfigureStatusRow label={t("configureDatabase.status.schema")} value={schemaStateLabel} />
              <ConfigureStatusRow
                label={t("configureDatabase.status.pending")}
                value={schemaPendingLabel}
              />
              <ConfigureStatusRow
                label={t("configureDatabase.status.installedUpTo")}
                value={formattedSchemaVersion}
              />
              <ConfigureStatusRow
                label={t("configureDatabase.status.lastRun")}
                value={formatTimestamp(schemaLastRunLabel) ?? schemaLastRunLabel}
              />
              <ConfigureStatusRow
                label={t("configureDatabase.status.lastChange")}
                value={formatTimestamp(updatedAtLabel) ?? notSavedYetLabel}
              />

              {activeProvider === "self_hosted" && selfHostedDocker ? (
                <>
                  {selfHostedDocker.containerName ? (
                    <ConfigureStatusRow
                      label={t("configureDatabase.status.containerName")}
                      value={selfHostedDocker.containerName}
                    />
                  ) : null}
                  {selfHostedDocker.imageTag ? (
                    <ConfigureStatusRow
                      label={t("configureDatabase.status.containerImage")}
                      value={selfHostedDocker.imageTag}
                    />
                  ) : null}
                  {selfHostedDocker.port ? (
                    <ConfigureStatusRow
                      label={t("configureDatabase.status.containerPort")}
                      value={String(selfHostedDocker.port)}
                    />
                  ) : null}
                  {selfHostedDocker.databaseName ? (
                    <ConfigureStatusRow
                      label={t("configureDatabase.status.containerDatabase")}
                      value={selfHostedDocker.databaseName}
                    />
                  ) : null}
                  {selfHostedDocker.username ? (
                    <ConfigureStatusRow
                      label={t("configureDatabase.status.containerUser")}
                      value={selfHostedDocker.username}
                    />
                  ) : null}
                </>
              ) : showAccessTokens ? (
                <>
                  <ConfigureStatusRow
                    label={t("configureDatabase.status.anonKey")}
                    value={anonKeyPreview}
                  />
                  <ConfigureStatusRow
                    label={t("configureDatabase.status.serviceRoleKey")}
                    value={serviceRoleKeyPreview}
                  />
                </>
              ) : null}

              <ConfigureStatusRow
                label={t("configureDatabase.status.databaseUrl")}
                value={databaseUrlPreview}
              />
              {configPath ? (
                <ConfigureStatusRow
                  label={t("configureDatabase.status.file")}
                  value={configPath}
                />
              ) : null}
            </dl>
            {showSelfHostedSystem ? (
              <SelfHostedDockerUnavailableNotice status={dockerStatus} />
            ) : null}
          </>
        }
        afterStatus={
          <>
            {showLiveSchemaProgress ? (
              <DatabaseSchemaInstallationProgress
                installation={liveSchemaInstallation}
                isActive={schemaInstallActive}
                logLines={schemaLogLines}
              />
            ) : null}
            {schemaError ? (
              <div className="rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-4 py-3 text-sm text-[var(--status-warn-fg)]">
                {schemaError}
              </div>
            ) : null}
          </>
        }
        footer={
          <button
            type="button"
            onClick={() => setOpen(true)}
            className={buttonClasses({ variant: "primary" })}
          >
            {configured
              ? t("configureDatabase.actions.reconfigure")
              : t("configureDatabase.actions.configureNow")}
          </button>
        }
      />

      <InstallerConfigDialog
        open={open}
        onOpenChange={setOpen}
        title={t("configureDatabase.modal.title")}
        description={t("configureDatabase.modal.description")}
      >
        <SelfHostedConfigForm
          dialogFooter
          dialogOpen={open}
          onSuccess={handleSuccess}
          schemaReady={schemaReady}
          pendingMigrationCount={pendingMigrationCount}
          initialInstallationStatus={initialInstallationStatus}
        />
      </InstallerConfigDialog>
    </>
  );
}
