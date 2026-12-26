"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import {
  getN8nStatusAction,
  installN8nAction,
  pollN8nInstallStatusAction,
  setN8nEnabledAction,
  testN8nConnectionAction,
  type N8nStatusResult,
} from "@/app/configure/database/n8n-actions";
import { ConfigureDatabaseBlockedCard } from "@/components/system/ConfigureDatabaseBlockedCard";
import {
  ConfigurePanelShell,
} from "@/components/system/ConfigurePanelShell";
import { InstallerConfigDialog, InstallerConfigDialogFooter } from "@/components/system/InstallerConfigDialog";
import {
  installerDialogBodyLayoutClass,
  installerDialogBodyScrollClass,
} from "@/lib/ui/dialog-form-patterns";
import { ConfigureStatusRow } from "@/components/system/ConfigureStatusRow";
import {
  INSTALLER_TAB_BADGE_SYNC_DELAY_MS,
  useRegisterInstallerTabBadges,
  type InstallerTabBadge,
} from "@/components/system/configure-installer-tab-badges";
import { StatusBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { useT } from "@/i18n/useT";
import type { N8nInstallStatus } from "@/lib/runtime/n8n-installer.server";
import { InstallerTerminalLog } from "@/components/system/InstallerTerminalLog";
import { FormFieldsSkeleton } from "@/components/ui/loading-skeletons";
import { cn } from "@/lib/utils";

function isN8nInstallActive(status: N8nInstallStatus | null | undefined) {
  if (!status) return false;
  return status.phase !== "idle" && status.phase !== "completed" && status.phase !== "error";
}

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
          // Clipboard-Zugriff kann blockiert sein; still ignorieren.
        }
      }}
      className={buttonClasses({ variant: "secondary"})}
    >
      {copied ? t("configureN8n.copied") : t("configureN8n.copy")}
    </button>
  );
}

export function N8nConfigCard({
  className,
  embedded = false,
  databaseReady = true,
}: {
  className?: string;
  embedded?: boolean;
  databaseReady?: boolean;
}) {
  if (!databaseReady) {
    return (
      <ConfigureDatabaseBlockedCard
        embedded={embedded}
        className={className}
        tabId="n8n"
        titleKey="configureN8n.cardTitle"
        subtitleKey="configureN8n.blockedSubtitle"
      />
    );
  }

  return <N8nConfigCardActive className={className} embedded={embedded} />;
}

function N8nConfigCardActive({
  className,
  embedded = false,
}: {
  className?: string;
  embedded?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [status, setStatus] = React.useState<N8nStatusResult | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState<"installing" | "toggling" | "testing" | null>(null);
  const [installLog, setInstallLog] = React.useState<N8nInstallStatus | null>(null);
  const [message, setMessage] = React.useState<
    { kind: "success" | "error"; text: string } | null
  >(null);
  const pollingRef = React.useRef(false);

  const refreshStatus = React.useCallback(async () => {
    setLoading(true);
    try {
      const result = await getN8nStatusAction();
      setStatus(result);
      setInstallLog((prev) =>
        isN8nInstallActive(result.installStatus) ? result.installStatus : prev,
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const handleDialogOpenChange = React.useCallback((next: boolean) => {
    setOpen(next);
    if (!next) {
      pollingRef.current = false;
      setInstallLog(null);
    }
  }, []);

  React.useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const pollInstall = React.useCallback(async () => {
    let attempts = 0;
    while (pollingRef.current && attempts < 4000) {
      const result = await pollN8nInstallStatusAction();
      setInstallLog(result.status);
      if (result.status.phase === "completed" || result.status.phase === "error") {
        break;
      }
      attempts += 1;
      await new Promise((resolve) => setTimeout(resolve, 800));
    }
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const shouldPoll =
      busy === "installing" ||
      (installLog != null &&
        installLog.phase !== "idle" &&
        installLog.phase !== "completed" &&
        installLog.phase !== "error");
    if (!shouldPoll || pollingRef.current) return;

    pollingRef.current = true;
    void pollInstall().finally(() => {
      pollingRef.current = false;
    });
  }, [open, busy, installLog?.phase, installLog?.updatedAt, pollInstall]);

  const handleInstall = async () => {
    setBusy("installing");
    setMessage(null);
    pollingRef.current = true;
    const pollPromise = pollInstall();
    try {
      const result = await installN8nAction();
      if (result.status === "success") {
        setMessage({
          kind: "success",
          text: result.verified
            ? t("configureN8n.installSuccess")
            : t("configureN8n.installUnverified"),
        });
      } else {
        setMessage({
          kind: "error",
          text: `${t("configureN8n.installFailed")} ${result.message}`,
        });
      }
    } catch (error) {
      setMessage({
        kind: "error",
        text: `${t("configureN8n.installFailed")} ${
          error instanceof Error ? error.message : String(error)
        }`,
      });
    } finally {
      pollingRef.current = false;
      await pollPromise.catch(() => undefined);
      await refreshStatus();
      router.refresh();
      setBusy(null);
    }
  };

  const handleToggle = async (enabled: boolean) => {
    setBusy("toggling");
    setMessage(null);
    try {
      const result = await setN8nEnabledAction(enabled);
      if (result.status === "error") {
        setMessage({ kind: "error", text: result.message });
      } else {
        setMessage({
          kind: "success",
          text: enabled ? t("configureN8n.enabledNotice") : t("configureN8n.disabledNotice"),
        });
      }
      await refreshStatus();
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  const handleTest = async () => {
    setBusy("testing");
    setMessage(null);
    try {
      const result = await testN8nConnectionAction();
      setMessage({
        kind: result.status === "ok" ? "success" : "error",
        text: result.status === "ok" ? t("configureN8n.testSuccess") : result.message,
      });
    } finally {
      setBusy(null);
    }
  };

  const enabled = status?.enabled ?? false;
  const running = status?.running ?? false;
  const enabledPillLabel = enabled
    ? t("configureN8n.status.enabled")
    : t("configureN8n.status.disabled");
  const runningPillLabel = running
    ? t("configureN8n.status.running")
    : t("configureN8n.status.stopped");

  const installerTabBadges = React.useMemo<InstallerTabBadge[]>(
    () => [
      {
        ok: enabled,
        label: enabledPillLabel,
        hint: t("configureInstaller.tabBadgeHints.n8nEnabled"),
      },
      {
        ok: running,
        label: runningPillLabel,
        hint: t("configureInstaller.tabBadgeHints.n8nRunning"),
      },
    ],
    [enabled, enabledPillLabel, running, runningPillLabel, t],
  );
  useRegisterInstallerTabBadges(
    "n8n",
    embedded && status ? installerTabBadges : null,
    { delayMs: INSTALLER_TAB_BADGE_SYNC_DELAY_MS },
  );

  if (loading && !status) {
    return (
      <div className={cn("w-full rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] px-4 py-6", className)}>
        <FormFieldsSkeleton fields={3} />
      </div>
    );
  }

  const dockerAvailable = status?.availability.available ?? false;
  const databaseReady = status?.databaseReady ?? false;
  const manual = status?.manualInstructions ?? null;
  const phase = installLog?.phase ?? "idle";
  const installRunning = busy === "installing";
  const installActive =
    installRunning || (phase !== "idle" && phase !== "completed" && phase !== "error");
  const configured = enabled || running || (status?.exists ?? false);
  const canInstall = dockerAvailable && databaseReady;

  const phaseMessage = (() => {
    switch (phase) {
      case "checking_platform":
        return t("configureN8n.phase.checkingPlatform");
      case "preparing_database":
        return t("configureN8n.phase.preparingDatabase");
      case "starting_container":
        return t("configureN8n.phase.startingContainer");
      case "waiting_ready":
        return t("configureN8n.phase.waitingReady");
      case "provisioning_owner":
        return t("configureN8n.phase.provisioningOwner");
      case "importing_templates":
        return t("configureN8n.phase.importingTemplates");
      case "verifying":
        return t("configureN8n.phase.verifying");
      case "completed":
        return t("configureN8n.phase.completed");
      case "error":
        return installLog?.error ?? t("configureN8n.phase.error");
      default:
        return "";
    }
  })();

  const dockerVersionLabel = dockerAvailable
    ? (status?.availability.version ?? t("configureN8n.status.systemValue"))
    : t("configureN8n.status.dockerUnavailable");

  const endpointLabel = status?.editorPath ?? "";

  const modalActions = (
    <>
      <Button
        type="button"
        onClick={() => void handleInstall()}
        disabled={!canInstall || busy !== null}
      >
        {installRunning
          ? t("configureN8n.installing")
          : configured
            ? t("configureN8n.reinstall")
            : t("configureN8n.install")}
      </Button>

      {enabled ? (
        <Button
          type="button"
          variant="destructive"
          onClick={() => void handleToggle(false)}
          disabled={busy !== null}
        >
          {t("configureN8n.disable")}
        </Button>
      ) : running || status?.exists ? (
        <Button
          type="button"
          variant="outline"
          onClick={() => void handleToggle(true)}
          disabled={busy !== null}
        >
          {t("configureN8n.enable")}
        </Button>
      ) : null}

      {configured ? (
        <Button
          type="button"
          variant="outline"
          onClick={() => void handleTest()}
          disabled={busy !== null}
        >
          {busy === "testing" ? t("configureN8n.testing") : t("configureN8n.testConnection")}
        </Button>
      ) : null}

      {configured && enabled && running && endpointLabel ? (
        <ButtonLink
          href={status?.editorPath ?? "/api/automations/"}
          target="_blank"
          rel="noreferrer noopener"
          variant="outline"
        >
          {t("configureN8n.openEditor")} ↗
        </ButtonLink>
      ) : null}

      <Button
        type="button"
        variant="outline"
        onClick={() => void refreshStatus()}
        disabled={loading || busy !== null}
      >
        {t("configureN8n.refresh")}
      </Button>
    </>
  );

  return (
    <>
      <ConfigurePanelShell
        embedded={embedded}
        className={className}
        header={
          <>
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-[var(--shell-text-primary)]">{t("configureN8n.cardTitle")}</h2>
              <p className="text-xs text-[var(--shell-text-muted)]">{t("configureN8n.subtitle")}</p>
            </div>
            {!embedded ? (
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge ok={enabled}>{enabledPillLabel}</StatusBadge>
                <StatusBadge ok={running}>{runningPillLabel}</StatusBadge>
              </div>
            ) : null}
          </>
        }
        status={
          <>
            <dl className="min-w-0 space-y-2">
              <ConfigureStatusRow
                label={t("configureN8n.status.systemTitle")}
                value={t("configureN8n.status.systemValue")}
              />
              <ConfigureStatusRow
                label={t("configureN8n.status.versionLabel")}
                value={dockerVersionLabel}
              />
              <ConfigureStatusRow
                label={t("configureN8n.status.imageLabel")}
                value={status?.imageTag ?? ""}
              />
              <ConfigureStatusRow
                label={t("configureN8n.status.portLabel")}
                value={status?.port ? String(status.port) : ""}
              />
              <ConfigureStatusRow
                label={t("configureN8n.status.endpointLabel")}
                value={endpointLabel}
              />
            </dl>
            {!dockerAvailable ? (
              <div className="mt-3 rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-xs text-[var(--status-warn-fg)]">
                {t("configureN8n.dockerRequired")}
              </div>
            ) : !databaseReady ? (
              <div className="mt-3 rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-xs text-[var(--status-warn-fg)]">
                {t("configureN8n.databaseRequired")}
              </div>
            ) : null}
          </>
        }
        afterStatus={
          message ? (
            <div
              className={`rounded-lg border px-4 py-3 text-sm ${
                message.kind === "success"
                  ? "ui-status ui-status--ok"
                  : "ui-status ui-status--bad"
              }`}
            >
              {message.text}
            </div>
          ) : undefined
        }
        footer={
          <button
            type="button"
            onClick={() => setOpen(true)}
            className={buttonClasses({ variant: "primary" })}
          >
            {configured ? t("configureN8n.actions.reconfigure") : t("configureN8n.actions.setup")}
          </button>
        }
      />

      <InstallerConfigDialog
        open={open}
        onOpenChange={handleDialogOpenChange}
        title={t("configureN8n.modal.title")}
        description={t("configureN8n.modal.description")}
        bodyClassName={installerDialogBodyLayoutClass}
      >
        <>
              <div className={installerDialogBodyScrollClass}>
              <p className="text-muted-foreground">{t("configureN8n.intro")}</p>

              <div className="space-y-3">
                <label className="block text-xs font-semibold uppercase tracking-[0.16em] text-[var(--shell-text-muted)]">
                  {t("configureN8n.modal.statusTitle")}
                </label>
                <dl className="min-w-0 space-y-2 rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] px-4 py-3">
                  <ConfigureStatusRow
                    label={t("configureN8n.status.systemTitle")}
                    value={t("configureN8n.status.systemValue")}
                  />
                  <ConfigureStatusRow
                    label={t("configureN8n.status.versionLabel")}
                    value={dockerVersionLabel}
                  />
                  <ConfigureStatusRow
                    label={t("configureN8n.status.imageLabel")}
                    value={status?.imageTag ?? ""}
                  />
                  <ConfigureStatusRow
                    label={t("configureN8n.status.portLabel")}
                    value={status?.port ? String(status.port) : ""}
                  />
                  <ConfigureStatusRow
                    label={t("configureN8n.status.endpointLabel")}
                    value={endpointLabel}
                  />
                </dl>
                <p className="text-xs text-[var(--shell-text-muted)]">{t("configureN8n.modal.statusHelp")}</p>
                <p className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] px-3 py-2 text-xs text-[var(--shell-text-muted)]">
                  {t("configureN8n.modal.statusHint")}
                </p>
              </div>

              {manual ? (
                <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-white p-4">
                  <header className="flex items-center justify-between gap-3">
                    <h4 className="text-sm font-semibold text-[var(--shell-text-primary)]">
                      {t("configureN8n.snippetTitle")}
                    </h4>
                    <ButtonLink
                      href={manual.docsUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      variant="outline"
                    >
                      {t("configureN8n.openDocs")} ↗
                    </ButtonLink>
                  </header>
                  <p className="mt-2 text-xs text-[var(--shell-text-secondary)]">{t("configureN8n.snippetIntro")}</p>
                  <ol className="mt-3 space-y-3">
                    {manual.steps.map((step, index) => (
                      <li key={index} className="space-y-1.5">
                        <div className="text-xs font-semibold text-[var(--shell-text-secondary)]">
                          {index + 1}. {t(`configureN8n.manualSteps.${step.titleKey}`)}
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
              </div>

              {(installLog || installActive) ? (
                <InstallerTerminalLog
                  fillAvailableHeight
                  title={t("configureN8n.installLogTitle")}
                  subtitle={phaseMessage}
                  lines={installLog?.log ?? []}
                  active={installActive}
                />
              ) : null}

              {message ? (
                <div
                  className={`shrink-0 rounded-lg border px-4 py-3 text-sm ${
                    message.kind === "success"
                      ? "ui-status ui-status--ok"
                      : "ui-status ui-status--bad"
                  }`}
                >
                  {message.text}
                </div>
              ) : null}

              <InstallerConfigDialogFooter>{modalActions}</InstallerConfigDialogFooter>
        </>
      </InstallerConfigDialog>
    </>
  );
}
