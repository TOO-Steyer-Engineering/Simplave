"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { useT } from "@/i18n/useT";
import { StatusBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import {
  getAiStatusAction,
  launchOllamaAction,
  pollAiInstallStatusAction,
  refreshOllamaModelsAction,
  saveAiEndpointAction,
  setAiEnabledAction,
  testAiConnectionAction,
  type AiStatusResult,
} from "@/app/configure/database/ai-actions";
import { type OllamaInstallStatus } from "@/lib/runtime/ollama-installer.server";
import { InstallerTerminalLog } from "@/components/system/InstallerTerminalLog";
import {
  ConfigurePanelShell,
} from "@/components/system/ConfigurePanelShell";
import { InstallerConfigDialog, InstallerConfigDialogFooter } from "@/components/system/InstallerConfigDialog";
import {
  installerDialogBodyLayoutClass,
  installerDialogBodyScrollClass,
} from "@/lib/ui/dialog-form-patterns";
import { ConfigureStatusRow } from "@/components/system/ConfigureStatusRow";
import { ConfigureDatabaseBlockedCard } from "@/components/system/ConfigureDatabaseBlockedCard";
import {
  INSTALLER_TAB_BADGE_SYNC_DELAY_MS,
  useRegisterInstallerTabBadges,
  type InstallerTabBadge,
} from "@/components/system/configure-installer-tab-badges";
import { FormFieldsSkeleton } from "@/components/ui/loading-skeletons";
import { cn } from "@/lib/utils";

function isOllamaInstallActive(status: OllamaInstallStatus | null | undefined) {
  if (!status) return false;
  return status.phase !== "idle" && status.phase !== "completed" && status.phase !== "error";
}

type MessageKind = "success" | "warning" | "error";

const MESSAGE_TONE_CLASSES: Record<MessageKind, string> = {
  success: "ui-status ui-status--ok",
  warning: "ui-status ui-status--warn",
  error: "ui-status ui-status--bad",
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
          // Clipboard-Zugriff kann blockiert sein; still ignorieren.
        }
      }}
      className={buttonClasses({ variant: "secondary" })}
    >
      {copied ? t("configureAi.copied") : t("configureAi.copy")}
    </button>
  );
}

export function AiConfigCard({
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
        tabId="ai"
        titleKey="configureAi.cardTitle"
        subtitleKey="configureAi.blockedSubtitle"
      />
    );
  }

  return <AiConfigCardActive className={className} embedded={embedded} />;
}

function AiConfigCardActive({
  className,
  embedded = false,
}: {
  className?: string;
  embedded?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [status, setStatus] = React.useState<AiStatusResult | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState<
    "installing" | "toggling" | "testing" | "savingEndpoint" | null
  >(null);
  const [model, setModel] = React.useState("");
  const [endpoint, setEndpoint] = React.useState("");
  const endpointDirtyRef = React.useRef(false);
  const [suggestedModels, setSuggestedModels] = React.useState<string[]>([]);
  const [refreshingModels, setRefreshingModels] = React.useState(false);
  const [installLog, setInstallLog] = React.useState<OllamaInstallStatus | null>(null);
  const [message, setMessage] = React.useState<{ kind: MessageKind; text: string } | null>(null);
  const pollingRef = React.useRef(false);

  const refreshStatus = React.useCallback(async () => {
    setLoading(true);
    try {
      const result = await getAiStatusAction();
      setStatus(result);
      setInstallLog((prev) =>
        isOllamaInstallActive(result.installStatus) ? result.installStatus : prev,
      );
      setSuggestedModels(result.suggestedModels);
      setModel((prev) => prev || result.config.model || result.defaultModel);
      // Eine laufende Eingabe darf ein Status-Refresh nicht ueberschreiben.
      setEndpoint((prev) => (endpointDirtyRef.current ? prev : result.config.storedBaseUrl));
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

  // Pollt den Installations-Status, solange die Installation laeuft.
  // pollingRef gesteuert (nicht ueber die Phase) – andernfalls wuerde die
  // Schleife beim anfaenglichen "idle" sofort abbrechen, bevor der Server die
  // erste echte Phase geschrieben hat.
  const pollInstall = React.useCallback(async () => {
    let attempts = 0;
    while (pollingRef.current && attempts < 4000) {
      const result = await pollAiInstallStatusAction();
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
      const result = await launchOllamaAction(model);
      if (result.status === "success") {
        const base = result.verified
          ? t("configureAi.installSuccess")
          : t("configureAi.installUnverified");
        setMessage({
          kind: result.endpointKept ? "warning" : "success",
          text: result.endpointKept
            ? `${base} ${t("configureAi.endpointKeptNotice", { baseUrl: result.baseUrl })}`
            : base,
        });
      } else {
        setMessage({
          kind: "error",
          text: `${t("configureAi.installFailed")} ${result.message}`,
        });
      }
    } catch (error) {
      setMessage({
        kind: "error",
        text: `${t("configureAi.installFailed")} ${
          error instanceof Error ? error.message : String(error)
        }`,
      });
    } finally {
      // Polling beenden, letzten Stand abholen und Server-Status aktualisieren.
      pollingRef.current = false;
      await pollPromise.catch(() => undefined);
      await refreshStatus();
      router.refresh();
      setBusy(null);
    }
  };

  const handleRefreshModels = async () => {
    setRefreshingModels(true);
    setMessage(null);
    try {
      const result = await refreshOllamaModelsAction();
      if (result.status === "success") {
        setSuggestedModels(result.models);
        setMessage({
          kind: "success",
          text: t("configureAi.refreshModelsSuccess", { count: result.models.length }),
        });
      } else {
        setMessage({
          kind: "error",
          text: `${t("configureAi.refreshModelsFailed")} ${result.message}`,
        });
      }
    } catch (error) {
      setMessage({
        kind: "error",
        text: `${t("configureAi.refreshModelsFailed")} ${
          error instanceof Error ? error.message : String(error)
        }`,
      });
    } finally {
      setRefreshingModels(false);
    }
  };

  const handleToggle = async (enabled: boolean) => {
    setBusy("toggling");
    setMessage(null);
    try {
      const result = await setAiEnabledAction(enabled);
      if (result.status === "error") {
        setMessage({ kind: "error", text: result.message });
      } else {
        setMessage({
          kind: "success",
          text: enabled ? t("configureAi.enabledNotice") : t("configureAi.disabledNotice"),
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
      const result = await testAiConnectionAction();
      setMessage({
        kind: result.status === "ok" ? "success" : result.status === "warning" ? "warning" : "error",
        text: result.status === "ok" ? t("configureAi.testSuccess") : result.message,
      });
    } finally {
      setBusy(null);
    }
  };

  const handleSaveEndpoint = async () => {
    setBusy("savingEndpoint");
    setMessage(null);
    try {
      const result = await saveAiEndpointAction(endpoint);
      if (result.status === "error") {
        setMessage({ kind: "error", text: result.message });
        return;
      }
      endpointDirtyRef.current = false;
      setEndpoint(result.baseUrl);
      setMessage({
        kind: "success",
        text:
          result.mode === "custom"
            ? t("configureAi.endpointSavedCustom", { baseUrl: result.baseUrl })
            : t("configureAi.endpointSavedManaged"),
      });
      await refreshStatus();
      router.refresh();
    } catch (error) {
      setMessage({
        kind: "error",
        text: `${t("configureAi.endpointSaveFailed")} ${
          error instanceof Error ? error.message : String(error)
        }`,
      });
    } finally {
      setBusy(null);
    }
  };

  const enabled = status?.config.enabled ?? false;
  const containerRunning = status?.containerRunning ?? false;
  const endpointMode = status?.config.endpointMode ?? "managed";
  const endpointReachable = status?.endpointReachable ?? false;
  const statusPillLabel = enabled
    ? t("configureAi.status.enabled")
    : t("configureAi.status.disabled");
  const containerPillLabel = endpointReachable
    ? t("configureAi.status.containerRunning")
    : t("configureAi.status.containerStopped");

  const installerTabBadges = React.useMemo<InstallerTabBadge[]>(
    () => [
      {
        ok: enabled,
        label: statusPillLabel,
        hint: t("configureInstaller.tabBadgeHints.aiEnabled"),
      },
      {
        ok: endpointReachable,
        label: containerPillLabel,
        hint: t("configureInstaller.tabBadgeHints.aiContainer"),
      },
    ],
    [containerPillLabel, endpointReachable, enabled, statusPillLabel, t],
  );
  useRegisterInstallerTabBadges(
    "ai",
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
  const manual = status?.manualInstructions ?? null;
  const suggested = suggestedModels;
  const phase = installLog?.phase ?? "idle";
  const installRunning = busy === "installing";
  const installActive =
    installRunning || (phase !== "idle" && phase !== "completed" && phase !== "error");
  const configured = enabled || containerRunning || endpointReachable;

  // Lokalisierte Phasen-Meldung statt der serverseitig deutschen Statusnachricht.
  const installModel = installLog?.model ?? status?.config.model ?? "";
  const phaseMessage = (() => {
    switch (phase) {
      case "checking_platform":
        return t("configureAi.phase.checkingPlatform");
      case "starting_container":
        return t("configureAi.phase.startingContainer");
      case "waiting_ready":
        return t("configureAi.phase.waitingReady");
      case "pulling_model":
        return t("configureAi.phase.pullingModel", { model: installModel });
      case "verifying":
        return t("configureAi.phase.verifying");
      case "completed":
        return t("configureAi.phase.completed", { model: installModel });
      case "error":
        return installLog?.error ?? t("configureAi.phase.error");
      default:
        return "";
    }
  })();

  const dockerVersionLabel = dockerAvailable
    ? (status?.availability.version ?? t("configureAi.modal.dockerItem"))
    : t("configureAi.status.dockerUnavailable");

  const modalActions = (
    <>
      <Button
        type="button"
        onClick={handleInstall}
        disabled={!dockerAvailable || busy !== null}
      >
        {installRunning
          ? t("configureAi.installing")
          : configured
            ? t("configureAi.reinstall")
            : t("configureAi.install")}
      </Button>

      {enabled ? (
        <Button
          type="button"
          variant="destructive"
          onClick={() => handleToggle(false)}
          disabled={busy !== null}
        >
          {t("configureAi.disable")}
        </Button>
      ) : containerRunning ? (
        <Button
          type="button"
          variant="outline"
          onClick={() => handleToggle(true)}
          disabled={busy !== null}
        >
          {t("configureAi.enable")}
        </Button>
      ) : null}

      {configured ? (
        <Button type="button" variant="outline" onClick={handleTest} disabled={busy !== null}>
          {busy === "testing" ? t("configureAi.testing") : t("configureAi.testConnection")}
        </Button>
      ) : null}

      <Button
        type="button"
        variant="outline"
        onClick={() => void refreshStatus()}
        disabled={loading || busy !== null}
      >
        {t("configureAi.refresh")}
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
              <h2 className="text-xl font-semibold text-[var(--shell-text-primary)]">{t("configureAi.cardTitle")}</h2>
              <p className="text-xs text-[var(--shell-text-muted)]">{t("configureAi.subtitle")}</p>
            </div>
            {!embedded ? (
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge ok={enabled}>{statusPillLabel}</StatusBadge>
                <StatusBadge ok={endpointReachable}>{containerPillLabel}</StatusBadge>
              </div>
            ) : null}
          </>
        }
        status={
          <>
            <dl className="min-w-0 space-y-2">
              <ConfigureStatusRow
                label={t("configureAi.status.systemTitle")}
                value={t("configureAi.status.systemValue")}
              />
              <ConfigureStatusRow
                label={t("configureAi.status.versionLabel")}
                value={dockerVersionLabel}
              />
              <ConfigureStatusRow label={t("configureAi.status.modelLabel")} value={status?.config.model ?? ""} />
              <ConfigureStatusRow
                label={t("configureAi.status.modeLabel")}
                value={
                  endpointMode === "custom"
                    ? t("configureAi.status.modeCustom")
                    : t("configureAi.status.modeManaged")
                }
              />
              <ConfigureStatusRow
                label={t("configureAi.status.endpointLabel")}
                value={status?.config.baseUrl ?? ""}
              />
            </dl>
            {!dockerAvailable && endpointMode === "managed" ? (
              <div className="mt-3 rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-xs text-[var(--status-warn-fg)]">
                {t("configureAi.dockerRequired")}
              </div>
            ) : null}
          </>
        }
        afterStatus={
          message ? (
            <div className={`rounded-lg border px-4 py-3 text-sm ${MESSAGE_TONE_CLASSES[message.kind]}`}>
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
            {configured ? t("configureAi.actions.reconfigure") : t("configureAi.actions.setup")}
          </button>
        }
      />

      <InstallerConfigDialog
        open={open}
        onOpenChange={handleDialogOpenChange}
        title={t("configureAi.modal.title")}
        description={t("configureAi.modal.description")}
        bodyClassName={installerDialogBodyLayoutClass}
      >
        <>
              <div className={installerDialogBodyScrollClass}>
              <p className="text-muted-foreground">{t("configureAi.intro")}</p>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-semibold uppercase tracking-[0.16em] text-[var(--shell-text-muted)]">
                    {t("configureAi.modelSelectLabel")}
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleRefreshModels()}
                    disabled={refreshingModels || busy !== null}
                    className={`${buttonClasses({ variant: "secondary"})} shrink-0 whitespace-nowrap`}
                  >
                    {refreshingModels
                      ? t("configureAi.refreshModelsLoading")
                      : t("configureAi.refreshModels")}
                  </button>
                </div>
                <input
                  type="text"
                  value={model}
                  onChange={(event) => setModel(event.target.value)}
                  placeholder={status?.defaultModel}
                  spellCheck={false}
                  className="w-full rounded-lg border border-[var(--shell-border-subtle)] bg-white px-3 py-2 font-mono text-sm text-[var(--shell-text-primary)] outline-none focus:border-[var(--theme-brand-primary)] focus:ring-2 focus:ring-[var(--theme-brand-primary)]"
                />
                {suggested.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {suggested.map((m) => (
                      <Button
                        key={m}
                        type="button"
                        variant={model === m ? "secondary" : "outline"}
                        className="rounded-md font-mono normal-case tracking-normal"
                        aria-pressed={model === m}
                        onClick={() => setModel(m)}
                      >
                        {m}
                      </Button>
                    ))}
                  </div>
                ) : null}
                <p className="text-xs text-[var(--shell-text-muted)]">{t("configureAi.modelHelp")}</p>
                <p className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] px-3 py-2 text-xs text-[var(--shell-text-muted)]">
                  {t("configureAi.hardwareHint")}
                </p>
              </div>

              <div className="space-y-3">
                <label
                  htmlFor="ai-endpoint"
                  className="block text-xs font-semibold uppercase tracking-[0.16em] text-[var(--shell-text-muted)]"
                >
                  {t("configureAi.endpointFieldLabel")}
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="ai-endpoint"
                    type="text"
                    value={endpoint}
                    onChange={(event) => {
                      endpointDirtyRef.current = true;
                      setEndpoint(event.target.value);
                    }}
                    placeholder={t("configureAi.endpointPlaceholder")}
                    spellCheck={false}
                    className="min-w-0 flex-1 rounded-lg border border-[var(--shell-border-subtle)] bg-white px-3 py-2 font-mono text-sm text-[var(--shell-text-primary)] outline-none focus:border-[var(--theme-brand-primary)] focus:ring-2 focus:ring-[var(--theme-brand-primary)]"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    className="shrink-0 whitespace-nowrap"
                    onClick={() => void handleSaveEndpoint()}
                    disabled={busy !== null}
                  >
                    {busy === "savingEndpoint"
                      ? t("configureAi.endpointSaving")
                      : t("configureAi.endpointSave")}
                  </Button>
                </div>
                <p className="text-xs text-[var(--shell-text-muted)]">{t("configureAi.endpointHelp")}</p>
              </div>

              {manual ? (
                <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-white p-4">
                  <header className="flex items-center justify-between gap-3">
                    <h4 className="text-sm font-semibold text-[var(--shell-text-primary)]">
                      {t("configureAi.snippetTitle")}
                    </h4>
                    <ButtonLink
                      href={manual.docsUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      variant="outline"
                    >
                      {t("configureAi.openDocs")} ↗
                    </ButtonLink>
                  </header>
                  <p className="mt-2 text-xs text-[var(--shell-text-secondary)]">{t("configureAi.snippetIntro")}</p>
                  <ol className="mt-3 space-y-3">
                    {manual.steps.map((step, index) => (
                      <li key={index} className="space-y-1.5">
                        <div className="text-xs font-semibold text-[var(--shell-text-secondary)]">
                          {index + 1}. {t(`configureAi.manualSteps.${step.titleKey}`)}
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
                  title={t("configureAi.installLogTitle")}
                  subtitle={phaseMessage}
                  lines={installLog?.log ?? []}
                  active={installActive}
                />
              ) : null}

              {message ? (
                <div
                  className={`shrink-0 rounded-lg border px-4 py-3 text-sm ${MESSAGE_TONE_CLASSES[message.kind]}`}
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
