"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import {
  getNodeRedWizardStatusAction,
  installNodeRedWizardAction,
  pollNodeRedInstallStatusAction,
  setNodeRedEnabledWizardAction,
  stopNodeRedWizardAction,
  testNodeRedWizardAction,
  type NodeRedStatusResult,
} from "@/app/configure/database/nodered-actions";
import { useT } from "@/i18n/useT";
import { buildNodeRedInstallerTabBadges } from "@/lib/configure/installer-tab-badges";
import {
  INSTALLER_TAB_BADGE_SYNC_DELAY_MS,
  useRegisterInstallerTabBadges,
} from "@/components/system/configure-installer-tab-badges";
import { ConfigureDatabaseBlockedCard } from "@/components/system/ConfigureDatabaseBlockedCard";
import { ConfigurePanelShell } from "@/components/system/ConfigurePanelShell";
import { ConfigureStatusRow } from "@/components/system/ConfigureStatusRow";
import { InstallerConfigDialog, InstallerConfigDialogFooter } from "@/components/system/InstallerConfigDialog";
import { InstallerTerminalLog } from "@/components/system/InstallerTerminalLog";
import {
  installerDialogBodyLayoutClass,
  installerDialogBodyScrollClass,
} from "@/lib/ui/dialog-form-patterns";
import { StatusBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import type { NodeRedInstallStatus } from "@/lib/runtime/nodered-installer.server";
import { FormFieldsSkeleton } from "@/components/ui/loading-skeletons";
import { cn } from "@/lib/utils";

function isNodeRedInstallActive(status: NodeRedInstallStatus | null | undefined) {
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
      className={buttonClasses({ variant: "secondary" })}
    >
      {copied ? t("configureNodeRed.copied") : t("configureNodeRed.copy")}
    </button>
  );
}

/**
 * Automations-Karte des Setup-Assistenten: Node-RED (Apache 2.0).
 */
export function NodeRedConfigCard({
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
        titleKey="configureNodeRed.cardTitle"
        subtitleKey="configureNodeRed.blockedSubtitle"
      />
    );
  }

  return <NodeRedConfigCardActive className={className} embedded={embedded} />;
}

function NodeRedConfigCardActive({
  className,
  embedded = false,
}: {
  className?: string;
  embedded?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [status, setStatus] = React.useState<NodeRedStatusResult | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState<"installing" | "toggling" | "testing" | null>(null);
  const [installLog, setInstallLog] = React.useState<NodeRedInstallStatus | null>(null);
  const [message, setMessage] = React.useState<
    { kind: "success" | "error"; text: string } | null
  >(null);
  const pollingRef = React.useRef(false);

  const refreshStatus = React.useCallback(async () => {
    setLoading(true);
    try {
      const result = await getNodeRedWizardStatusAction();
      setStatus(result);
      setInstallLog((prev) =>
        isNodeRedInstallActive(result.installStatus) ? result.installStatus : prev,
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
      const result = await pollNodeRedInstallStatusAction();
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
      const result = await installNodeRedWizardAction();
      if (result.status === "success") {
        setMessage({
          kind: "success",
          text: result.verified
            ? t("configureNodeRed.installSuccess")
            : t("configureNodeRed.installUnverified"),
        });
      } else {
        setMessage({
          kind: "error",
          text: `${t("configureNodeRed.installFailed")} ${result.message}`,
        });
      }
    } catch (error) {
      setMessage({
        kind: "error",
        text: `${t("configureNodeRed.installFailed")} ${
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
      const result = enabled
        ? await setNodeRedEnabledWizardAction(true)
        : await stopNodeRedWizardAction();
      if (result.status === "error") {
        setMessage({ kind: "error", text: result.message });
      } else {
        setMessage({
          kind: "success",
          text: enabled ? t("configureNodeRed.enabledNotice") : t("configureNodeRed.disabledNotice"),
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
      const result = await testNodeRedWizardAction();
      setMessage({
        kind: result.status === "ok" ? "success" : "error",
        text: result.status === "ok" ? t("configureNodeRed.testSuccess") : result.message,
      });
    } finally {
      setBusy(null);
    }
  };

  const badges = React.useMemo(
    () => (status ? buildNodeRedInstallerTabBadges(t, status) : null),
    [status, t],
  );
  useRegisterInstallerTabBadges("n8n", embedded ? badges : null, {
    delayMs: INSTALLER_TAB_BADGE_SYNC_DELAY_MS,
  });

  if (loading && !status) {
    return (
      <div className={cn("w-full rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] px-4 py-6", className)}>
        <FormFieldsSkeleton fields={3} />
      </div>
    );
  }

  const enabled = status?.enabled ?? false;
  const running = status?.running ?? false;
  const enabledPillLabel = enabled
    ? t("configureNodeRed.status.enabled")
    : t("configureNodeRed.status.disabled");
  const runningPillLabel = running
    ? t("configureNodeRed.status.containerRunning")
    : t("configureNodeRed.status.containerStopped");

  const dockerAvailable = status?.availability.available ?? false;
  const manual = status?.manualInstructions ?? null;
  const phase = installLog?.phase ?? "idle";
  const installRunning = busy === "installing";
  const installActive =
    installRunning || (phase !== "idle" && phase !== "completed" && phase !== "error");
  const configured = enabled || running || (status?.exists ?? false);
  const canInstall = dockerAvailable;

  const phaseMessage = (() => {
    switch (phase) {
      case "checking_platform":
        return t("configureNodeRed.phase.checkingPlatform");
      case "starting_container":
        return t("configureNodeRed.phase.startingContainer");
      case "waiting_ready":
        return t("configureNodeRed.phase.waitingReady");
      case "verifying":
        return t("configureNodeRed.phase.verifying");
      case "completed":
        return t("configureNodeRed.phase.completed");
      case "error":
        return installLog?.error ?? t("configureNodeRed.phase.error");
      default:
        return "";
    }
  })();

  const dockerVersionLabel = dockerAvailable
    ? (status?.availability.version ?? t("configureNodeRed.status.systemValue"))
    : t("configureNodeRed.status.dockerUnavailable");

  const endpointLabel = status?.editorPath ?? "";

  const modalActions = (
    <>
      <Button
        type="button"
        onClick={() => void handleInstall()}
        disabled={!canInstall || busy !== null}
      >
        {installRunning
          ? t("configureNodeRed.installing")
          : configured
            ? t("configureNodeRed.reinstall")
            : t("configureNodeRed.install")}
      </Button>

      {enabled ? (
        <Button
          type="button"
          variant="destructive"
          onClick={() => void handleToggle(false)}
          disabled={busy !== null}
        >
          {t("configureNodeRed.disable")}
        </Button>
      ) : running || status?.exists ? (
        <Button
          type="button"
          variant="outline"
          onClick={() => void handleToggle(true)}
          disabled={busy !== null}
        >
          {t("configureNodeRed.enable")}
        </Button>
      ) : null}

      {configured ? (
        <Button
          type="button"
          variant="outline"
          onClick={() => void handleTest()}
          disabled={busy !== null}
        >
          {busy === "testing" ? t("configureNodeRed.testing") : t("configureNodeRed.testConnection")}
        </Button>
      ) : null}

      <Button
        type="button"
        variant="outline"
        onClick={() => void refreshStatus()}
        disabled={loading || busy !== null}
      >
        {t("configureNodeRed.refresh")}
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
              <h2 className="text-xl font-semibold text-[var(--shell-text-primary)]">{t("configureNodeRed.cardTitle")}</h2>
              <p className="text-xs text-[var(--shell-text-muted)]">{t("configureNodeRed.subtitle")}</p>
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
                label={t("configureNodeRed.status.systemTitle")}
                value={t("configureNodeRed.status.systemValue")}
              />
              <ConfigureStatusRow
                label={t("configureNodeRed.status.versionLabel")}
                value={dockerVersionLabel}
              />
              <ConfigureStatusRow
                label={t("configureNodeRed.status.imageLabel")}
                value={status?.imageTag ?? ""}
              />
              <ConfigureStatusRow
                label={t("configureNodeRed.status.portLabel")}
                value={status?.port ? String(status.port) : ""}
              />
              <ConfigureStatusRow
                label={t("configureNodeRed.status.endpointLabel")}
                value={endpointLabel}
              />
            </dl>
            {!dockerAvailable ? (
              <div className="mt-3 rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-xs text-[var(--status-warn-fg)]">
                {t("configureNodeRed.dockerRequired")}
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
            {configured ? t("configureNodeRed.actions.reconfigure") : t("configureNodeRed.actions.setup")}
          </button>
        }
      />

      <InstallerConfigDialog
        open={open}
        onOpenChange={handleDialogOpenChange}
        title={t("configureNodeRed.modal.title")}
        description={t("configureNodeRed.modal.description")}
        bodyClassName={installerDialogBodyLayoutClass}
      >
        <>
          <div className={installerDialogBodyScrollClass}>
            <p className="text-muted-foreground">{t("configureNodeRed.intro")}</p>

            <div className="space-y-3">
              <label className="block text-xs font-semibold uppercase tracking-[0.16em] text-[var(--shell-text-muted)]">
                {t("configureNodeRed.modal.statusTitle")}
              </label>
              <dl className="min-w-0 space-y-2 rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] px-4 py-3">
                <ConfigureStatusRow
                  label={t("configureNodeRed.status.systemTitle")}
                  value={t("configureNodeRed.status.systemValue")}
                />
                <ConfigureStatusRow
                  label={t("configureNodeRed.status.versionLabel")}
                  value={dockerVersionLabel}
                />
                <ConfigureStatusRow
                  label={t("configureNodeRed.status.imageLabel")}
                  value={status?.imageTag ?? ""}
                />
                <ConfigureStatusRow
                  label={t("configureNodeRed.status.portLabel")}
                  value={status?.port ? String(status.port) : ""}
                />
                <ConfigureStatusRow
                  label={t("configureNodeRed.status.endpointLabel")}
                  value={endpointLabel}
                />
              </dl>
              <p className="text-xs text-[var(--shell-text-muted)]">{t("configureNodeRed.modal.statusHelp")}</p>
              <p className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] px-3 py-2 text-xs text-[var(--shell-text-muted)]">
                {t("configureNodeRed.modal.statusHint")}
              </p>
            </div>

            {manual ? (
              <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-white p-4">
                <header className="flex items-center justify-between gap-3">
                  <h4 className="text-sm font-semibold text-[var(--shell-text-primary)]">
                    {t("configureNodeRed.snippetTitle")}
                  </h4>
                  <ButtonLink
                    href={manual.docsUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    variant="outline"
                  >
                    {t("configureNodeRed.openDocs")} ↗
                  </ButtonLink>
                </header>
                <p className="mt-2 text-xs text-[var(--shell-text-secondary)]">{t("configureNodeRed.snippetIntro")}</p>
                <ol className="mt-3 space-y-3">
                  {manual.steps.map((step, index) => (
                    <li key={index} className="space-y-1.5">
                      <div className="text-xs font-semibold text-[var(--shell-text-secondary)]">
                        {index + 1}. {t(`configureNodeRed.manualSteps.${step.titleKey}`)}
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

          {installLog || installActive ? (
            <InstallerTerminalLog
              fillAvailableHeight
              title={t("configureNodeRed.installLogTitle")}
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
