"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/i18n/useT";
import { Button, ButtonLink } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { StatusBadge } from "@/components/ui/badge";
import { InstallerConfigDialogFooter } from "@/components/system/InstallerConfigDialog";
import {
  getDockerStatusAction,
  ensureSelfHostedDatabaseResumeAction,
  installDatabaseSchemaAction,
  installDockerAction,
  launchDockerPostgresAction,
  pollDockerInstallStatusAction,
  stopDockerPostgresAction,
  updateDockerPasswordAction,
  type DockerStatusResult,
} from "@/app/configure/database/docker-actions";
import { type InstallStatus } from "@/lib/runtime/docker-installer.server";
import { DatabaseSchemaInstallationProgress } from "@/components/system/DatabaseSchemaInstallationProgress";
import { InstallerTerminalLog } from "@/components/system/InstallerTerminalLog";
import {
  isSchemaInstallInProgress,
  useLiveSchemaInstallStatus,
  type SchemaInstallStatusResponse,
} from "@/components/system/use-live-schema-install-status";
import { type DatabaseSchemaInstallationStatus } from "@/lib/database/config";
import {
  formatSchemaInstallErrorMessage,
  isTransientSchemaInstallErrorMessage,
} from "@/lib/database/schema-install-errors";
import { FormFieldsSkeleton } from "@/components/ui/loading-skeletons";
import { cn } from "@/lib/utils";

function isDockerInstallActive(status: InstallStatus | null | undefined) {
  if (!status) return false;
  return status.phase !== "idle" && status.phase !== "completed" && status.phase !== "error";
}

type SelfHostedConfigFormProps = {
  onSuccess?: () => void;
  schemaReady?: boolean;
  pendingMigrationCount?: number;
  initialInstallationStatus?: DatabaseSchemaInstallationStatus | null;
  /** Aktions-Buttons in Dialog-Fußleiste statt im scrollbaren Inhalt. */
  dialogFooter?: boolean;
  /** Dialog offen — Logs beim Schließen zurücksetzen. */
  dialogOpen?: boolean;
};

function CopyButton({ value, t }: { value: string; t: ReturnType<typeof useT> }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        } catch {
          // Clipboard access may be denied in some browsers; ignore silently.
        }
      }}
      className={buttonClasses({ variant: "secondary"})}
    >
      {copied
        ? t("configureDatabase.docker.copied")
        : t("configureDatabase.docker.copy")}
    </button>
  );
}

export function SelfHostedConfigForm({
  onSuccess,
  schemaReady = false,
  pendingMigrationCount = 0,
  initialInstallationStatus = null,
  dialogFooter = false,
  dialogOpen,
}: SelfHostedConfigFormProps) {
  const t = useT();
  const router = useRouter();
  const [status, setStatus] = React.useState<DockerStatusResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [busy, setBusy] = React.useState<
    "launching" | "stopping" | "installing" | "schema" | null
  >(null);
  const [message, setMessage] = React.useState<
    { kind: "success" | "error"; text: string } | null
  >(null);
  const [showPassword, setShowPassword] = React.useState(false);
  const [editingPassword, setEditingPassword] = React.useState(false);
  const [passwordDraft, setPasswordDraft] = React.useState("");
  const [savingPassword, setSavingPassword] = React.useState(false);
  const [installLog, setInstallLog] = React.useState<InstallStatus | null>(null);
  const [persistedSchemaSession, setPersistedSchemaSession] = React.useState<{
    installation: DatabaseSchemaInstallationStatus;
    logLines: string[];
  } | null>(null);
  const dockerPollingRef = React.useRef(false);
  const [pendingMigrations, setPendingMigrations] = React.useState(pendingMigrationCount);
  const {
    installation: schemaInstallation,
    schemaReady: schemaReadyState,
    logLines: schemaLogLines,
    resetLog: resetSchemaLog,
    startPolling: startSchemaPolling,
    stopPolling: stopSchemaPolling,
    refreshOnce: refreshSchemaStatus,
  } = useLiveSchemaInstallStatus(initialInstallationStatus, schemaReady);

  React.useEffect(() => {
    setPendingMigrations(pendingMigrationCount);
  }, [pendingMigrationCount]);

  const refreshStatus = React.useCallback(async () => {
    setLoading(true);
    try {
      const result = await getDockerStatusAction();
      setStatus(result);
      setInstallLog((prev) =>
        isDockerInstallActive(result.installStatus) ? result.installStatus : prev,
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (!dialogFooter || dialogOpen !== false) return;
    setInstallLog(null);
    setPersistedSchemaSession(null);
    resetSchemaLog();
  }, [dialogFooter, dialogOpen, resetSchemaLog]);

  React.useEffect(() => {
    if (!dialogFooter) return;
    if (!schemaInstallation) return;
    const keepSession =
      schemaInstallation.active ||
      schemaInstallation.phase === "completed" ||
      schemaInstallation.phase === "error" ||
      schemaLogLines.length > 0;
    if (!keepSession) return;
    setPersistedSchemaSession({
      installation: schemaInstallation,
      logLines: schemaLogLines,
    });
  }, [dialogFooter, schemaInstallation, schemaLogLines]);

  React.useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  React.useEffect(() => {
    if (!status?.config?.containerName || status.running || busy !== null) return;
    let cancelled = false;
    void ensureSelfHostedDatabaseResumeAction()
      .then(() => {
        if (!cancelled) return refreshStatus();
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [status?.config?.containerName, status?.running, busy, refreshStatus]);

  const pollInstallStatus = React.useCallback(async () => {
    let attempts = 0;
    while (dockerPollingRef.current && attempts < 4000) {
      const result = await pollDockerInstallStatusAction();
      setInstallLog(result.status);
      if (result.status.phase === "completed" || result.status.phase === "error") {
        break;
      }
      attempts += 1;
      await new Promise((resolve) => setTimeout(resolve, 800));
    }
  }, []);

  const pollUntilSetupComplete = React.useCallback(async (): Promise<SchemaInstallStatusResponse | null> => {
    let attempts = 0;
    let transientErrorAttempts = 0;
    let lastResult: SchemaInstallStatusResponse | null = null;
    while (attempts < 1200) {
      const response = await fetch("/api/runtime/schema-status", { cache: "no-store" });
      if (!response.ok) {
        break;
      }
      const result = (await response.json()) as SchemaInstallStatusResponse;
      lastResult = result;

      if (
        result.ready ||
        result.state === "installed" ||
        result.installation?.phase === "completed"
      ) {
        return result;
      }

      if (result.state === "error" || result.installation?.phase === "error") {
        const transient = isTransientSchemaInstallErrorMessage(
          result.installation?.message ?? result.lastError,
        );
        if (transient && transientErrorAttempts < 75) {
          transientErrorAttempts += 1;
          attempts += 1;
          await new Promise((resolve) => setTimeout(resolve, 1200));
          continue;
        }
        return result;
      }

      attempts += 1;
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
    return lastResult;
  }, []);

  const handleInstallSchema = async () => {
    setBusy("schema");
    setMessage(null);
    setPersistedSchemaSession(null);
    resetSchemaLog();
    const pollPromise = startSchemaPolling();
    try {
      const result = await installDatabaseSchemaAction();
      if (result.status === "error") {
        setMessage({
          kind: "error",
          text: formatSchemaInstallErrorMessage(result.message),
        });
        return;
      }

      await pollPromise.catch(() => undefined);
      const finalStatus = await refreshSchemaStatus();
      await refreshStatus();
      router.refresh();

      if (finalStatus?.ready || finalStatus?.state === "installed") {
        setPendingMigrations(0);
        setMessage({
          kind: "success",
          text:
            finalStatus.installation?.message ??
            t("configureDatabase.docker.schemaInstallSuccess"),
        });
        onSuccess?.();
        return;
      }

      if (finalStatus?.state === "error" || finalStatus?.installation?.phase === "error") {
        setMessage({
          kind: "error",
          text: formatSchemaInstallErrorMessage(
            finalStatus.lastError ??
              finalStatus.installation?.message ??
              t("configureDatabase.docker.schemaInstallFailed"),
          ),
        });
        return;
      }

      setMessage({
        kind: "success",
        text: result.message,
      });
    } catch (error) {
      // Kurze Netzaussetzer während langer Installationen: erst echten Status prüfen
      // und bei transienten Fehlern weiter pollenen (Hintergrundjob kann noch laufen).
      const recovered = await refreshSchemaStatus().catch(() => null);
      if (recovered?.ready || recovered?.state === "installed") {
        setPendingMigrations(0);
        setMessage({
          kind: "success",
          text:
            recovered.installation?.message ??
            t("configureDatabase.docker.schemaInstallSuccess"),
        });
        onSuccess?.();
        return;
      }

      if (isTransientSchemaInstallErrorMessage(formatSchemaInstallErrorMessage(error))) {
        const lateStatus = await startSchemaPolling().catch(() => null);
        const finalRecovered = lateStatus ?? (await refreshSchemaStatus().catch(() => null));
        if (
          finalRecovered?.ready ||
          finalRecovered?.state === "installed" ||
          finalRecovered?.installation?.phase === "completed"
        ) {
          setPendingMigrations(0);
          setMessage({
            kind: "success",
            text:
              finalRecovered.installation?.message ??
              t("configureDatabase.docker.schemaInstallSuccess"),
          });
          onSuccess?.();
          return;
        }
      }

      setMessage({
        kind: "error",
        text: formatSchemaInstallErrorMessage(error),
      });
      await refreshStatus();
    } finally {
      stopSchemaPolling();
      setBusy(null);
    }
  };

  React.useEffect(() => {
    if (!editingPassword && status?.config?.password) {
      setPasswordDraft(status.config.password);
    }
  }, [editingPassword, status?.config?.password]);

  const handleSavePassword = async () => {
    setSavingPassword(true);
    setMessage(null);
    try {
      const result = await updateDockerPasswordAction(passwordDraft);
      setMessage({
        kind: result.status === "success" ? "success" : "error",
        text: result.message,
      });
      if (result.status === "success") {
        setEditingPassword(false);
        setShowPassword(false);
        await refreshStatus();
        router.refresh();
      }
    } finally {
      setSavingPassword(false);
    }
  };

  const handleInstallDocker = async () => {
    setBusy("installing");
    setMessage(null);
    setInstallLog(null);
    dockerPollingRef.current = true;
    const pollPromise = pollInstallStatus();
    try {
      const result = await installDockerAction();
      setInstallLog(result.status);
      if (result.result.status === "success") {
        setMessage({
          kind: "success",
          text: result.result.verified
            ? t("configureDatabase.docker.installSuccess")
            : `${t("configureDatabase.docker.installSuccess")} (${t("configureDatabase.docker.dockerCheck")})`,
        });
      } else {
        setMessage({
          kind: "error",
          text: `${t("configureDatabase.docker.installFailed")} ${formatSchemaInstallErrorMessage(result.result.error)}`,
        });
      }
    } catch (error) {
      setMessage({
        kind: "error",
        text: `${t("configureDatabase.docker.installFailed")} ${formatSchemaInstallErrorMessage(error)}`,
      });
    } finally {
      dockerPollingRef.current = false;
      await pollPromise.catch(() => undefined);
      await refreshStatus();
      router.refresh();
      setBusy(null);
    }
  };

  const handleLaunch = async () => {
    setBusy("launching");
    setMessage(null);
    resetSchemaLog();
    void startSchemaPolling();
    try {
      let launchFailed = false;
      let launchMessage: string | null = null;

      try {
        const result = await launchDockerPostgresAction();
        if (result.status === "error") {
          launchFailed = true;
          launchMessage = `${t("configureDatabase.docker.launchError")} ${result.message}`;
        } else {
          launchMessage = result.message;
        }
      } catch (error) {
        // Bei langem Docker-Pull kann die Server Action clientseitig abbrechen („Failed to fetch"),
        // obwohl der Container auf dem Server bereits startet — deshalb weiter pollen.
        launchFailed = true;
        launchMessage = `${t("configureDatabase.docker.launchError")} ${formatSchemaInstallErrorMessage(error)}`;
      }

      if (launchMessage) {
        setMessage({
          kind: launchFailed ? "error" : "success",
          text: launchMessage,
        });
      }

      const finalStatus = await pollUntilSetupComplete();
      await refreshStatus();

      if (
        finalStatus?.ready ||
        finalStatus?.state === "installed" ||
        finalStatus?.installation?.phase === "completed"
      ) {
        setPendingMigrations(0);
        setMessage({
          kind: "success",
          text:
            finalStatus.installation?.message ??
            t("configureDatabase.docker.launchSuccess"),
        });
        router.refresh();
        onSuccess?.();
        return;
      }

      if (finalStatus?.state === "error" || finalStatus?.installation?.phase === "error") {
        setMessage({
          kind: "error",
          text:
            finalStatus.lastError ??
            finalStatus.installation?.message ??
            t("configureDatabase.docker.launchError"),
        });
        return;
      }

      if (launchFailed) {
        setMessage({
          kind: "error",
          text:
            launchMessage ??
            `${t("configureDatabase.docker.launchError")} ${t("configureDatabase.docker.launchRetryHint")}`,
        });
      } else if (finalStatus?.stackReady) {
        setMessage({
          kind: "success",
          text: t("configureDatabase.docker.launchStackOnly"),
        });
      }
    } finally {
      stopSchemaPolling();
      setBusy(null);
    }
  };

  const handleStop = async () => {
    setBusy("stopping");
    setMessage(null);
    try {
      const result = await stopDockerPostgresAction();
      setMessage({
        kind: result.status === "success" ? "success" : "error",
        text: result.message,
      });
      await refreshStatus();
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  if (loading && !status) {
    return (
      <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] px-4 py-6">
        <FormFieldsSkeleton fields={4} />
      </div>
    );
  }

  const dockerAvailable = status?.availability.available ?? false;
  const containerInfo = status?.config ?? null;
  const platform = status?.platform ?? null;
  const manual = status?.manualInstructions ?? null;
  const installRunning = busy === "installing";
  const schemaInstalling = busy === "schema";
  const phase = installLog?.phase ?? "idle";
  const installActive = installRunning || (phase !== "idle" && phase !== "completed" && phase !== "error");
  const schemaInstallActive =
    schemaInstalling ||
    busy === "launching" ||
    isSchemaInstallInProgress(schemaInstallation);
  const showSchemaInstallButton =
    Boolean(status?.running) &&
    (!schemaReadyState || pendingMigrations > 0 || schemaInstallation?.phase === "error");

  // installActive already covers busy === "installing"; schemaInstallActive
  // already covers busy === "schema" and busy === "launching".
  const setupInProgress = installActive || schemaInstallActive;
  const composeSnippet = setupInProgress ? null : status?.composeSnippet;

  // Der Containername ist immer vorbelegt; nur ein laufender Container macht "Neu installieren" sinnvoll.
  const containerConfigured = Boolean(status?.running);
  const launchButtonLabel =
    busy === "launching"
      ? containerConfigured
        ? t("configureDatabase.docker.relaunching")
        : t("configureDatabase.docker.launching")
      : containerConfigured
        ? t("configureDatabase.docker.relaunch")
        : t("configureDatabase.docker.launch");

  const actionsBar = dialogFooter ? (
    <>
      <Button
        type="button"
        variant={containerConfigured ? "outline" : "default"}
        onClick={handleLaunch}
        disabled={!dockerAvailable || busy !== null}
      >
        {launchButtonLabel}
      </Button>
      {showSchemaInstallButton ? (
        <Button
          type="button"
          variant="default"
          onClick={() => void handleInstallSchema()}
          disabled={busy !== null}
        >
          {schemaInstalling
            ? t("configureDatabase.progress.stepInstalling")
            : t("configureDatabase.docker.installSchema")}
        </Button>
      ) : null}
      {status?.running ? (
        <Button
          type="button"
          variant="destructive"
          onClick={handleStop}
          disabled={busy !== null}
        >
          {busy === "stopping"
            ? t("configureDatabase.docker.stopping")
            : t("configureDatabase.docker.stop")}
        </Button>
      ) : null}
      <Button
        type="button"
        variant="outline"
        onClick={() => void Promise.all([refreshStatus(), refreshSchemaStatus()])}
        disabled={loading || busy !== null}
      >
        {t("configureDatabase.docker.refresh")}
      </Button>
    </>
  ) : (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={handleLaunch}
        disabled={!dockerAvailable || busy !== null}
        className={buttonClasses({ variant: "primary" })}
      >
        {launchButtonLabel}
      </button>
      {showSchemaInstallButton ? (
        <button
          type="button"
          onClick={() => void handleInstallSchema()}
          disabled={busy !== null}
          className={buttonClasses({ variant: "primary" })}
        >
          {schemaInstalling
            ? t("configureDatabase.progress.stepInstalling")
            : t("configureDatabase.docker.installSchema")}
        </button>
      ) : null}
      {status?.running ? (
        <button
          type="button"
          onClick={handleStop}
          disabled={busy !== null}
          className={buttonClasses({ variant: "destructive" })}
        >
          {busy === "stopping"
            ? t("configureDatabase.docker.stopping")
            : t("configureDatabase.docker.stop")}
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => void Promise.all([refreshStatus(), refreshSchemaStatus()])}
        disabled={loading || busy !== null}
        className={buttonClasses({ variant: "secondary" })}
      >
        {t("configureDatabase.docker.refresh")}
      </button>
    </div>
  );

  return (
    <>
      <div
        className={cn(
          "text-sm",
          dialogFooter
            ? "flex min-h-0 flex-1 flex-col gap-5 overflow-hidden"
            : "space-y-5",
        )}
      >
      <div
        className={cn(
          dialogFooter
            ? "flex min-h-0 min-w-0 flex-1 flex-col gap-5 overflow-x-hidden overflow-y-auto overscroll-contain"
            : "contents",
        )}
      >
      <p className="text-[var(--shell-text-secondary)]">{t("configureDatabase.docker.intro")}</p>

      {!dockerAvailable && platform ? (
        <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-white p-4">
          {platform.canAutoInstall ? (
            <div className="space-y-3">
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-[var(--shell-text-primary)]">
                  {t("configureDatabase.docker.installAuto")}
                </h4>
                <p className="text-xs text-[var(--shell-text-secondary)]">
                  {t("configureDatabase.docker.autoInstallHint")}
                </p>
              </div>
              <button
                type="button"
                onClick={handleInstallDocker}
                disabled={busy !== null}
                className={buttonClasses({ variant: "primary" })}
              >
                {installRunning
                  ? t("configureDatabase.docker.installing")
                  : t("configureDatabase.docker.installAuto")}
              </button>

              {installLog ? (
                <InstallerTerminalLog
                  title={t("configureDatabase.docker.installLogTitle")}
                  subtitle={installLog.message ?? undefined}
                  lines={installLog.log}
                  active={installActive}
                />
              ) : null}
            </div>
          ) : (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold text-[var(--shell-text-primary)]">
                {t("configureDatabase.docker.installAuto")}
              </h4>
              <p className="rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-xs text-[var(--status-warn-fg)]">
                {t("configureDatabase.docker.autoInstallNotAvailable")}{" "}
                {platform.autoInstallReason}
              </p>
            </div>
          )}
        </section>
      ) : null}

      {!dockerAvailable && manual ? (
        <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-white p-4">
          <header className="flex items-center justify-between gap-3">
            <h4 className="text-sm font-semibold text-[var(--shell-text-primary)]">
              {t("configureDatabase.docker.manualTitle")}
            </h4>
            <ButtonLink
              href={manual.docsUrl}
              target="_blank"
              rel="noreferrer noopener"
              variant="outline"
            >
              {t("configureDatabase.docker.openDocs")} ↗
            </ButtonLink>
          </header>
          <p className="mt-2 text-xs text-[var(--shell-text-secondary)]">
            {t("configureDatabase.docker.manualIntro")}
          </p>
          <ol className="mt-3 space-y-3">
            {manual.steps.map((step, index) => (
              <li key={index} className="space-y-1.5">
                <div className="text-xs font-semibold text-[var(--shell-text-secondary)]">
                  {index + 1}. {step.title}
                </div>
                <div className="flex items-start gap-2">
                  <code className="flex-1 break-all rounded-md bg-[var(--color-neutral-100)] px-3 py-2 font-mono text-[11px] text-[var(--shell-text-primary)]">
                    {step.command}
                  </code>
                  <CopyButton value={step.command} t={t} />
                </div>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {containerInfo ? (
        <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-white p-4">
          <div className="flex items-center justify-between gap-3">
            <h4 className="text-sm font-semibold text-[var(--shell-text-primary)]">
              {t("configureDatabase.docker.containerLabel")}
            </h4>
            <StatusBadge ok={Boolean(status?.running)}>
              {status?.running
                ? t("configureDatabase.docker.running")
                : t("configureDatabase.docker.notRunning")}
            </StatusBadge>
          </div>
          <dl className="mt-3 grid gap-2 text-xs text-[var(--shell-text-secondary)] sm:grid-cols-2">
            <div>
              <dt className="font-medium text-[var(--shell-text-muted)]">
                {t("configureDatabase.docker.containerLabel")}
              </dt>
              <dd className="font-mono text-[var(--shell-text-primary)]">{containerInfo.containerName}</dd>
            </div>
            <div>
              <dt className="font-medium text-[var(--shell-text-muted)]">
                {t("configureDatabase.docker.portLabel")}
              </dt>
              <dd className="font-mono text-[var(--shell-text-primary)]">{containerInfo.port}</dd>
            </div>
            <div>
              <dt className="font-medium text-[var(--shell-text-muted)]">
                {t("configureDatabase.status.containerUser")}
              </dt>
              <dd className="font-mono text-[var(--shell-text-primary)]">{containerInfo.username}</dd>
            </div>
            <div>
              <dt className="font-medium text-[var(--shell-text-muted)]">
                {t("configureDatabase.status.containerDatabase")}
              </dt>
              <dd className="font-mono text-[var(--shell-text-primary)]">{containerInfo.databaseName}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="font-medium text-[var(--shell-text-muted)]">
                {t("configureDatabase.docker.passwordLabel")}
              </dt>
              <dd className="flex flex-col gap-2 sm:flex-row sm:items-center">
                {editingPassword ? (
                  <input
                    type={showPassword ? "text" : "password"}
                    value={passwordDraft}
                    onChange={(event) => setPasswordDraft(event.target.value)}
                    autoComplete="new-password"
                    className="w-full flex-1 rounded-lg border border-[var(--shell-border-subtle)] bg-white px-3 py-2 font-mono text-xs text-[var(--shell-text-primary)] outline-none focus:border-[var(--theme-brand-primary)] focus:ring-2 focus:ring-[var(--theme-brand-primary)]"
                  />
                ) : (
                  <code className="w-full flex-1 rounded-md bg-[var(--color-neutral-100)] px-3 py-2 font-mono text-xs text-[var(--shell-text-primary)]">
                    {showPassword ? containerInfo.password : "••••••••••••"}
                  </code>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    className={buttonClasses({ variant: "secondary" })}
                  >
                    {showPassword
                      ? t("configureDatabase.docker.hide")
                      : t("configureDatabase.docker.reveal")}
                  </button>
                  {editingPassword ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleSavePassword()}
                        disabled={savingPassword || busy !== null || passwordDraft.trim().length < 8}
                        className={buttonClasses({ variant: "primary" })}
                      >
                        {savingPassword
                          ? t("configureDatabase.docker.savingPassword")
                          : t("configureDatabase.docker.savePassword")}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPassword(false);
                          setPasswordDraft(containerInfo.password);
                          setShowPassword(false);
                        }}
                        disabled={savingPassword}
                        className={buttonClasses({ variant: "secondary" })}
                      >
                        {t("configureDatabase.docker.cancelPassword")}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPassword(true);
                        setPasswordDraft(containerInfo.password);
                        setShowPassword(true);
                      }}
                      disabled={busy !== null}
                      className={buttonClasses({ variant: "secondary" })}
                    >
                      {t("configureDatabase.docker.changePassword")}
                    </button>
                  )}
                </div>
              </dd>
            </div>
          </dl>
        </section>
      ) : null}

      {composeSnippet ? (
        <section className="shrink-0 rounded-lg border border-[var(--shell-border-subtle)] bg-white p-4 text-[var(--shell-text-primary)]">
          <div className="flex items-center justify-between gap-3">
            <h4 className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--shell-text-muted)]">
              {t("configureDatabase.docker.composeTitle")}
            </h4>
            <CopyButton value={composeSnippet} t={t} />
          </div>
          <pre className="mt-3 max-h-40 overflow-auto rounded-md bg-[var(--color-neutral-100)] p-3 text-[11px] leading-5 text-[var(--shell-text-primary)]">
            {composeSnippet}
          </pre>
          <p className="mt-2 text-xs text-[var(--shell-text-muted)]">
            {t("configureDatabase.docker.composeHelp")}
          </p>
        </section>
      ) : null}

      {message ? (
        <div
          className={cn(
            "shrink-0 rounded-lg border px-4 py-3 text-sm",
            message.kind === "success"
              ? "ui-status ui-status--ok"
              : "ui-status ui-status--bad",
          )}
        >
          {message.text}
        </div>
      ) : null}

      <div className="shrink-0">
      {dialogFooter && persistedSchemaSession ? (
        <DatabaseSchemaInstallationProgress
          installation={persistedSchemaSession.installation}
          isActive={schemaInstallActive}
          logLines={persistedSchemaSession.logLines}
        />
      ) : !dialogFooter ? (
        <DatabaseSchemaInstallationProgress
          installation={schemaInstallation}
          isActive={schemaInstallActive}
          logLines={schemaLogLines}
        />
      ) : null}
      </div>

      {!dialogFooter ? actionsBar : null}
      </div>
      </div>
      {dialogFooter ? (
        <InstallerConfigDialogFooter>{actionsBar}</InstallerConfigDialogFooter>
      ) : null}
    </>
  );
}
