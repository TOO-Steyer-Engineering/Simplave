"use client";

import { Button, ButtonLink } from "@/components/ui/button";
import Link from "next/link";
import { useCallback, useEffect, useState, useTransition, type ReactNode } from "react";

import { Routes } from "@/lib/routes";
import { useT } from "@/i18n/useT";
import { appToast } from "@/lib/ui/app-toast";
import { DatabaseSchemaInstallationProgress } from "@/components/system/DatabaseSchemaInstallationProgress";
import {
  isSuccessfulSchemaInstallStatus,
  useLiveSchemaInstallStatus,
} from "@/components/system/use-live-schema-install-status";
import {
  resolveStartedRepairFeedback,
  shouldShowRepairFeedbackBanner,
} from "./repair-feedback";
import type { OcisStatusResult } from "@/lib/files/ocis-status";
import {
  resumeNodeRedAction,
  startNodeRedAction,
  stopNodeRedAction,
} from "@/app/(main)/settings/integrations/automations/nodered-actions";
import {
  checkDatabaseStatusAction,
  checkLlmStatusAction,
  checkN8nStatusAction,
  checkOcisStatusAction,
  repairDatabaseStatusAction,
  repairLlmStatusAction,
  repairN8nStatusAction,
  type DbStatusResult,
  type LlmStatusResult,
  type N8nStatusResult,
  type RepairActionResult,
  type StatusLevel,
} from "./actions";

function StatusDot({ level }: { level: StatusLevel }) {
  const color =
    level === "ok" ? "bg-[var(--status-ok)]" : level === "warn" ? "bg-[var(--status-warn)]" : "bg-[var(--status-bad)]";
  return <span className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${color}`} />;
}

function levelBadgeClasses(level: StatusLevel): string {
  if (level === "ok") {
    return "ui-status ui-status--ok";
  }
  if (level === "warn") {
    return "ui-status ui-status--warn";
  }
  return "ui-status ui-status--bad";
}

function formatTime(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleTimeString();
  } catch {
    return "";
  }
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2 border-t border-[var(--shell-border-subtle)] py-1.5 text-sm">
      <span className="text-[var(--shell-text-muted)]">{label}</span>
      <span className="text-right font-medium text-[var(--shell-text-primary)]">{value}</span>
    </div>
  );
}

function YesNo({ value, t }: { value: boolean | null; t: ReturnType<typeof useT> }) {
  if (value === null) return <span className="text-[var(--shell-text-muted)]">–</span>;
  return <span>{value ? t("common.yes") : t("common.no")}</span>;
}

type CheckButtonProps = {
  busy: boolean;
  onClick: () => void;
  label: string;
  checkingLabel: string;
};

function StatusActions({
  children,
  result,
}: {
  children: ReactNode;
  result?: string | null;
}) {
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center gap-2">{children}</div>
      {result ? <p className="max-w-xs text-right text-xs text-muted-foreground">{result}</p> : null}
    </div>
  );
}

function CheckButton({ busy, onClick, label, checkingLabel }: CheckButtonProps) {
  return (
    <Button type="button" variant="default" size="sm" onClick={onClick} disabled={busy}>
      {busy ? checkingLabel : label}
    </Button>
  );
}

function RepairButton({
  busy,
  onClick,
  label,
  repairingLabel,
}: {
  busy: boolean;
  onClick: () => void;
  label: string;
  repairingLabel: string;
}) {
  return (
    <Button type="button" variant="outline" size="sm" onClick={onClick} disabled={busy}>
      {busy ? repairingLabel : label}
    </Button>
  );
}

function feedbackClasses(result: RepairActionResult | null): string {
  if (!result) return "";
  if (result.status === "error") {
    return "ui-status ui-status--bad";
  }
  if (result.status === "started") {
    return "ui-status ui-status--warn";
  }
  return "ui-status ui-status--ok";
}

function llmRepairLabel(llm: LlmStatusResult, t: ReturnType<typeof useT>): string {
  if (!llm.enabled) return t("settings.dataHostingStatus.llm.repair.enableInAssistant");
  if (!llm.containerRunning) return t("settings.dataHostingStatus.llm.repair.start");
  if (!llm.httpReachable) return t("settings.dataHostingStatus.llm.repair.restart");
  return t("settings.dataHostingStatus.common.autoRepair");
}

function dbRepairLabel(db: DbStatusResult, t: ReturnType<typeof useT>): string {
  if (!db.connectReachable) return t("settings.dataHostingStatus.database.repair.start");
  if (!db.schemaReady) return t("settings.dataHostingStatus.database.repair.migrateSchema");
  return t("settings.dataHostingStatus.common.autoRepair");
}

function n8nRepairLabel(n8n: N8nStatusResult, t: ReturnType<typeof useT>): string {
  if (!n8n.databaseReady) return t("settings.dataHostingStatus.n8n.repair.prepareDatabase");
  if (n8n.running && !n8n.httpReachable) return t("settings.dataHostingStatus.n8n.repair.restart");
  if (!n8n.running) {
    return n8n.exists
      ? t("settings.dataHostingStatus.n8n.repair.resume")
      : t("settings.dataHostingStatus.n8n.repair.start");
  }
  return t("settings.dataHostingStatus.common.autoRepair");
}

function canRepairLlm(llm: LlmStatusResult): boolean {
  return llm.level !== "ok" && llm.enabled;
}

function canRepairDb(db: DbStatusResult): boolean {
  return db.level !== "ok";
}

function canRepairN8n(n8n: N8nStatusResult): boolean {
  return n8n.level !== "ok" && n8n.canManage && n8n.portFree !== false;
}

export function SystemStatusClient() {
  const t = useT();
  const [llm, setLlm] = useState<LlmStatusResult | null>(null);
  const [llmBusy, setLlmBusy] = useState(false);
  const [llmError, setLlmError] = useState<string | null>(null);

  const [db, setDb] = useState<DbStatusResult | null>(null);
  const [dbBusy, setDbBusy] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  const [n8n, setN8n] = useState<N8nStatusResult | null>(null);
  const [n8nBusy, setN8nBusy] = useState(false);
  const [n8nError, setN8nError] = useState<string | null>(null);

  const [ocis, setOcis] = useState<OcisStatusResult | null>(null);
  const [ocisBusy, setOcisBusy] = useState(false);
  const [ocisError, setOcisError] = useState<string | null>(null);
  const [n8nFeedback, setN8nFeedback] = useState<string | null>(null);
  const [n8nActionPending, startN8nTransition] = useTransition();

  const [llmRepairFeedback, setLlmRepairFeedback] = useState<RepairActionResult | null>(null);
  const [llmRepairBusy, setLlmRepairBusy] = useState(false);

  const [dbRepairFeedback, setDbRepairFeedback] = useState<RepairActionResult | null>(null);
  const [dbRepairBusy, setDbRepairBusy] = useState(false);
  const {
    installation: schemaInstallation,
    schemaReady,
    logLines: schemaLogLines,
    startPolling: startSchemaPolling,
    stopPolling: stopSchemaPolling,
    refreshOnce: refreshSchemaStatus,
  } = useLiveSchemaInstallStatus(null, false);

  useEffect(() => {
    void refreshSchemaStatus();
  }, [refreshSchemaStatus]);

  const [n8nRepairFeedback, setN8nRepairFeedback] = useState<RepairActionResult | null>(null);
  const [n8nRepairBusy, setN8nRepairBusy] = useState(false);

  const runLlmCheck = useCallback(async () => {
    setLlmBusy(true);
    setLlmError(null);
    try {
      setLlm(await checkLlmStatusAction());
      appToast.success(t("settings.dataHostingStatus.common.checkResultOk"));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setLlmError(message);
      appToast.error(t("settings.dataHostingStatus.common.checkResultError"));
    } finally {
      setLlmBusy(false);
    }
  }, [t]);

  const runDbCheck = useCallback(async () => {
    setDbBusy(true);
    setDbError(null);
    try {
      setDb(await checkDatabaseStatusAction());
      appToast.success(t("settings.dataHostingStatus.common.checkResultOk"));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setDbError(message);
      appToast.error(t("settings.dataHostingStatus.common.checkResultError"));
    } finally {
      setDbBusy(false);
    }
  }, [t]);

  const runN8nCheck = useCallback(async () => {
    setN8nBusy(true);
    setN8nError(null);
    try {
      setN8n(await checkN8nStatusAction());
      appToast.success(t("settings.dataHostingStatus.common.checkResultOk"));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setN8nError(message);
      appToast.error(t("settings.dataHostingStatus.common.checkResultError"));
    } finally {
      setN8nBusy(false);
    }
  }, [t]);

  const runOcisCheck = useCallback(async () => {
    setOcisBusy(true);
    setOcisError(null);
    try {
      setOcis(await checkOcisStatusAction());
      appToast.success(t("settings.dataHostingStatus.common.checkResultOk"));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setOcisError(message);
      appToast.error(t("settings.dataHostingStatus.common.checkResultError"));
    } finally {
      setOcisBusy(false);
    }
  }, [t]);

  const runN8nAction = useCallback(
    (action: () => Promise<{ status: "success" | "error"; message: string }>) => {
      setN8nFeedback(null);
      startN8nTransition(async () => {
        const result = await action();
        setN8nFeedback(result.message);
        await runN8nCheck();
      });
    },
    [runN8nCheck],
  );

  const runRepair = useCallback(
    async (
      repair: () => Promise<RepairActionResult>,
      setFeedback: (value: RepairActionResult | null) => void,
      setBusy: (value: boolean) => void,
      recheck: () => Promise<void>,
      options?: { pollSchema?: boolean },
    ) => {
      setFeedback(null);
      setBusy(true);
      try {
        const result = await repair();

        if (options?.pollSchema && result.status === "started") {
          setFeedback(result);
          const pollResult = await startSchemaPolling().catch(() => null);
          await refreshSchemaStatus();
          await recheck();
          setFeedback(
            resolveStartedRepairFeedback(result, {
              schemaReady: Boolean(
                pollResult && isSuccessfulSchemaInstallStatus(pollResult),
              ),
              installError:
                pollResult?.installation?.phase === "error"
                  ? pollResult.installation.message ?? pollResult.lastError
                  : null,
            }),
          );
          return;
        }

        setFeedback(result);
        await recheck();
      } catch (err) {
        setFeedback({
          status: "error",
          message: err instanceof Error ? err.message : String(err),
        });
      } finally {
        if (options?.pollSchema) {
          stopSchemaPolling();
        }
        setBusy(false);
      }
    },
    [refreshSchemaStatus, startSchemaPolling, stopSchemaPolling],
  );

  const runLlmRepair = useCallback(() => {
    void runRepair(repairLlmStatusAction, setLlmRepairFeedback, setLlmRepairBusy, runLlmCheck);
  }, [runLlmCheck, runRepair]);

  const runDbRepair = useCallback(() => {
    void runRepair(
      repairDatabaseStatusAction,
      setDbRepairFeedback,
      setDbRepairBusy,
      runDbCheck,
      { pollSchema: true },
    );
  }, [runDbCheck, runRepair]);

  const runN8nRepair = useCallback(() => {
    void runRepair(repairN8nStatusAction, setN8nRepairFeedback, setN8nRepairBusy, runN8nCheck);
  }, [runN8nCheck, runRepair]);

  useEffect(() => {
    runLlmCheck();
    runDbCheck();
    runN8nCheck();
    runOcisCheck();
  }, [runLlmCheck, runDbCheck, runN8nCheck, runOcisCheck]);

  return (
    <div className="space-y-8">
      {/* LLM-Status */}
      <section className="ui-section space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-medium">{t("settings.dataHostingStatus.llm.title")}</h2>
            <p className="mt-1 text-sm text-[var(--shell-text-secondary)]">
              {t("settings.dataHostingStatus.llm.description")}
            </p>
          </div>
          <StatusActions result={llm?.summary}>
            {llm && canRepairLlm(llm) ? (
              <RepairButton
                busy={llmRepairBusy || llmBusy}
                onClick={runLlmRepair}
                label={llmRepairLabel(llm, t)}
                repairingLabel={t("settings.dataHostingStatus.common.repairing")}
              />
            ) : null}
            {llm && !llm.enabled && llm.level !== "ok" ? (
              <ButtonLink href={Routes.settings.dataHosting.ai} variant="outline" size="sm">
                {t("settings.dataHostingStatus.llm.openAssistant")}
              </ButtonLink>
            ) : null}
            <CheckButton
              busy={llmBusy || llmRepairBusy}
              onClick={runLlmCheck}
              label={t("settings.dataHostingStatus.common.checkNow")}
              checkingLabel={t("settings.dataHostingStatus.common.checking")}
            />
          </StatusActions>
        </div>

        {llmRepairFeedback ? (
          <div className={`rounded-[5px] border px-3 py-2 text-sm ${feedbackClasses(llmRepairFeedback)}`}>
            {llmRepairFeedback.message}
          </div>
        ) : null}

        {llmError ? (
          <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-3 py-2 text-sm text-[var(--status-bad-fg)]">
            {llmError}
          </div>
        ) : null}

        {llm ? (
          <>
            <div
              className={`flex items-start gap-2 rounded-[5px] border px-3 py-2 text-sm ${levelBadgeClasses(
                llm.level,
              )}`}
            >
              <StatusDot level={llm.level} />
              <span className="font-medium">{llm.summary}</span>
            </div>

            <p className="text-sm text-[var(--shell-text-secondary)]">{llm.detail}</p>

            <div>
              <DetailRow
                label={t("settings.dataHostingStatus.llm.details.enabled")}
                value={<YesNo value={llm.enabled} t={t} />}
              />
              <DetailRow
                label={t("settings.dataHostingStatus.llm.details.baseUrl")}
                value={<code className="break-all">{llm.baseUrl || "–"}</code>}
              />
              <DetailRow
                label={t("settings.dataHostingStatus.llm.details.model")}
                value={llm.model || "–"}
              />
              <DetailRow
                label={t("settings.dataHostingStatus.llm.details.internalHost")}
                value={<YesNo value={llm.internalHost} t={t} />}
              />
              <DetailRow
                label={t("settings.dataHostingStatus.llm.details.containerRunning")}
                value={<YesNo value={llm.containerRunning} t={t} />}
              />
              <DetailRow
                label={t("settings.dataHostingStatus.llm.details.httpReachable")}
                value={
                  <>
                    <YesNo value={llm.httpReachable} t={t} />
                    {llm.httpLatencyMs != null ? ` (${llm.httpLatencyMs} ms)` : ""}
                  </>
                }
              />
              {llm.checkedAt ? (
                <DetailRow
                  label={t("settings.dataHostingStatus.common.checkedAt")}
                  value={formatTime(llm.checkedAt)}
                />
              ) : null}
            </div>

            {llm.models ? (
              <details className="text-sm">
                <summary className="cursor-pointer text-[var(--shell-text-secondary)]">
                  {t("settings.dataHostingStatus.llm.details.showModels")}
                </summary>
                <pre className="mt-2 overflow-x-auto rounded bg-[var(--color-neutral-100)] p-3 text-xs">
                  {llm.models}
                </pre>
              </details>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-[var(--shell-text-muted)]">
            {t("settings.dataHostingStatus.common.loadingStatus")}
          </p>
        )}
      </section>

      {/* Datenbank-Status */}
      <section className="ui-section space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-medium">{t("settings.dataHostingStatus.database.title")}</h2>
            <p className="mt-1 text-sm text-[var(--shell-text-secondary)]">
              {t("settings.dataHostingStatus.database.description")}
            </p>
          </div>
          <StatusActions result={db?.summary}>
            {db && canRepairDb(db) ? (
              <RepairButton
                busy={dbRepairBusy || dbBusy}
                onClick={runDbRepair}
                label={dbRepairLabel(db, t)}
                repairingLabel={t("settings.dataHostingStatus.common.repairing")}
              />
            ) : null}
            <CheckButton
              busy={dbBusy || dbRepairBusy}
              onClick={runDbCheck}
              label={t("settings.dataHostingStatus.common.checkNow")}
              checkingLabel={t("settings.dataHostingStatus.common.checking")}
            />
          </StatusActions>
        </div>

        {dbRepairFeedback &&
        shouldShowRepairFeedbackBanner({
          feedback: dbRepairFeedback,
          schemaReady: Boolean(schemaReady || db?.schemaReady),
        }) ? (
          <div className={`rounded-[5px] border px-3 py-2 text-sm ${feedbackClasses(dbRepairFeedback)}`}>
            {dbRepairFeedback.message}
          </div>
        ) : null}

        {schemaInstallation &&
        !schemaReady &&
        schemaInstallation.active &&
        (schemaInstallation.phase === "connecting" ||
          schemaInstallation.phase === "installing" ||
          schemaInstallation.phase === "saving_config") ? (
          <DatabaseSchemaInstallationProgress
            installation={schemaInstallation}
            isActive={schemaInstallation.active}
            logLines={schemaLogLines}
          />
        ) : null}

        {dbError ? (
          <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-3 py-2 text-sm text-[var(--status-bad-fg)]">
            {dbError}
          </div>
        ) : null}

        {db ? (
          <>
            <div
              className={`flex items-start gap-2 rounded-[5px] border px-3 py-2 text-sm ${levelBadgeClasses(
                db.level,
              )}`}
            >
              <StatusDot level={db.level} />
              <span className="font-medium">{db.summary}</span>
            </div>

            <p className="text-sm text-[var(--shell-text-secondary)]">{db.detail}</p>

            <div>
              <DetailRow
                label={t("settings.dataHostingStatus.database.details.system")}
                value={db.provider || "–"}
              />
              <DetailRow
                label={t("settings.dataHostingStatus.database.details.configured")}
                value={<YesNo value={db.configured} t={t} />}
              />
              {db.containerName ? (
                <>
                  <DetailRow
                    label={t("settings.dataHostingStatus.database.details.container")}
                    value={<code className="break-all">{db.containerName}</code>}
                  />
                  <DetailRow
                    label={t("settings.dataHostingStatus.database.details.containerRunning")}
                    value={<YesNo value={db.containerRunning} t={t} />}
                  />
                </>
              ) : null}
              <DetailRow
                label={t("settings.dataHostingStatus.database.details.connection")}
                value={
                  <>
                    <YesNo value={db.connectReachable} t={t} />
                    {db.connectLatencyMs != null ? ` (${db.connectLatencyMs} ms)` : ""}
                  </>
                }
              />
              <DetailRow
                label={t("settings.dataHostingStatus.database.details.schemaState")}
                value={db.schemaState}
              />
              <DetailRow
                label={t("settings.dataHostingStatus.database.details.schemaReady")}
                value={<YesNo value={db.schemaReady} t={t} />}
              />
              {db.pendingMigrationCount > 0 ? (
                <DetailRow
                  label={t("settings.dataHostingStatus.database.details.pendingMigrations")}
                  value={db.pendingMigrationCount}
                />
              ) : null}
              {db.checkedAt ? (
                <DetailRow
                  label={t("settings.dataHostingStatus.common.checkedAt")}
                  value={formatTime(db.checkedAt)}
                />
              ) : null}
            </div>

            {db.serverVersion ? (
              <details className="text-sm">
                <summary className="cursor-pointer text-[var(--shell-text-secondary)]">
                  {t("settings.dataHostingStatus.database.details.showServerVersion")}
                </summary>
                <pre className="mt-2 overflow-x-auto rounded bg-[var(--color-neutral-100)] p-3 text-xs">
                  {db.serverVersion}
                </pre>
              </details>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-[var(--shell-text-muted)]">
            {t("settings.dataHostingStatus.common.loadingStatus")}
          </p>
        )}
      </section>

      {/* Node-RED-Automatisierungen */}
      <section className="ui-section space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-medium">{t("settings.dataHostingStatus.n8n.title")}</h2>
            <p className="mt-1 text-sm text-[var(--shell-text-secondary)]">
              {t("settings.dataHostingStatus.n8n.descriptionBeforeLink")}
              <Link
                href={Routes.settings.integrations.automations}
                className="text-company-primary underline hover:opacity-80"
              >
                {t("settings.dataHostingStatus.n8n.descriptionLink")}
              </Link>
              {t("settings.dataHostingStatus.n8n.descriptionAfterLink")}
            </p>
          </div>
          <StatusActions result={n8n?.summary}>
            {n8n?.canManage ? (
              n8n.running ? (
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={() => runN8nAction(stopNodeRedAction)}
                  disabled={n8nActionPending || n8nRepairBusy}
                >
                  {n8nActionPending
                    ? t("settings.dataHostingStatus.common.pleaseWait")
                    : t("settings.dataHostingStatus.n8n.stop")}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  onClick={() =>
                    runN8nAction(n8n?.exists ? resumeNodeRedAction : startNodeRedAction)
                  }
                  disabled={
                    n8nActionPending ||
                    n8nRepairBusy ||
                    !n8n?.dockerAvailable ||
                    !n8n?.databaseReady ||
                    n8n?.portFree === false
                  }
                  title={
                    n8n && !n8n.databaseReady
                      ? t("settings.dataHostingStatus.n8n.databaseRequiredTitle")
                      : undefined
                  }
                >
                  {n8nActionPending
                    ? t("settings.dataHostingStatus.common.pleaseWait")
                    : n8n?.exists
                      ? t("settings.dataHostingStatus.n8n.resume")
                      : t("settings.dataHostingStatus.n8n.start")}
                </Button>
              )
            ) : null}
            {n8n && canRepairN8n(n8n) ? (
              <RepairButton
                busy={n8nRepairBusy || n8nBusy || n8nActionPending}
                onClick={runN8nRepair}
                label={n8nRepairLabel(n8n, t)}
                repairingLabel={t("settings.dataHostingStatus.common.repairing")}
              />
            ) : null}
            <CheckButton
              busy={n8nBusy || n8nActionPending || n8nRepairBusy}
              onClick={runN8nCheck}
              label={t("settings.dataHostingStatus.common.checkNow")}
              checkingLabel={t("settings.dataHostingStatus.common.checking")}
            />
          </StatusActions>
        </div>

        {n8nRepairFeedback ? (
          <div className={`rounded-[5px] border px-3 py-2 text-sm ${feedbackClasses(n8nRepairFeedback)}`}>
            {n8nRepairFeedback.message}
          </div>
        ) : null}

        {n8nFeedback ? (
          <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)] px-3 py-2 text-sm text-[var(--shell-text-primary)]">
            {n8nFeedback}
          </div>
        ) : null}

        {n8nError ? (
          <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-3 py-2 text-sm text-[var(--status-bad-fg)]">
            {n8nError}
          </div>
        ) : null}

        {n8n ? (
          <>
            <div
              className={`flex items-start gap-2 rounded-[5px] border px-3 py-2 text-sm ${levelBadgeClasses(
                n8n.level,
              )}`}
            >
              <StatusDot level={n8n.level} />
              <span className="font-medium">{n8n.summary}</span>
            </div>

            <p className="text-sm text-[var(--shell-text-secondary)]">{n8n.detail}</p>

            <div>
              <DetailRow
                label={t("settings.dataHostingStatus.n8n.details.dockerAvailable")}
                value={<YesNo value={n8n.dockerAvailable} t={t} />}
              />
              <DetailRow
                label={t("settings.dataHostingStatus.n8n.details.enabled")}
                value={<YesNo value={n8n.enabled} t={t} />}
              />
              <DetailRow
                label={t("settings.dataHostingStatus.n8n.details.containerExists")}
                value={<YesNo value={n8n.exists} t={t} />}
              />
              <DetailRow
                label={t("settings.dataHostingStatus.n8n.details.containerRunning")}
                value={<YesNo value={n8n.running} t={t} />}
              />
              <DetailRow
                label={t("settings.dataHostingStatus.n8n.details.container")}
                value={<code className="break-all">{n8n.containerName || "–"}</code>}
              />
              <DetailRow
                label={t("settings.dataHostingStatus.n8n.details.image")}
                value={n8n.imageTag || "–"}
              />
              <DetailRow
                label={t("settings.dataHostingStatus.n8n.details.port")}
                value={n8n.port || "–"}
              />
              {n8n.portFree != null ? (
                <DetailRow
                  label={t("settings.dataHostingStatus.n8n.details.portFree")}
                  value={<YesNo value={n8n.portFree} t={t} />}
                />
              ) : null}
              <DetailRow
                label={t("settings.dataHostingStatus.n8n.details.httpReachable")}
                value={
                  <>
                    <YesNo value={n8n.httpReachable} t={t} />
                    {n8n.httpLatencyMs != null ? ` (${n8n.httpLatencyMs} ms)` : ""}
                  </>
                }
              />
              {n8n.editorPath ? (
                <DetailRow
                  label={t("settings.dataHostingStatus.n8n.details.editorPath")}
                  value={
                    n8n.running ? (
                      <Link
                        href={n8n.editorPath}
                        className="text-company-primary underline hover:opacity-80"
                      >
                        {n8n.editorPath}
                      </Link>
                    ) : (
                      <code className="break-all">{n8n.editorPath}</code>
                    )
                  }
                />
              ) : null}
              {n8n.startedAt ? (
                <DetailRow
                  label={t("settings.dataHostingStatus.common.startedAt")}
                  value={formatTime(n8n.startedAt)}
                />
              ) : null}
              {n8n.checkedAt ? (
                <DetailRow
                  label={t("settings.dataHostingStatus.common.checkedAt")}
                  value={formatTime(n8n.checkedAt)}
                />
              ) : null}
            </div>
          </>
        ) : (
          <p className="text-sm text-[var(--shell-text-muted)]">
            {t("settings.dataHostingStatus.common.loadingStatus")}
          </p>
        )}
      </section>

      {/* Dateiablage (oCIS) -- nur pruefen, kein Start/Stop/Reparatur */}
      <section className="ui-section space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-medium">{t("settings.dataHostingStatus.ocis.title")}</h2>
            <p className="mt-1 text-sm text-[var(--shell-text-secondary)]">
              {t("settings.dataHostingStatus.ocis.description")}
            </p>
          </div>
          <StatusActions result={ocis?.summary}>
            <CheckButton
              busy={ocisBusy}
              onClick={runOcisCheck}
              label={t("settings.dataHostingStatus.common.checkNow")}
              checkingLabel={t("settings.dataHostingStatus.common.checking")}
            />
          </StatusActions>
        </div>

        {ocisError ? (
          <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-3 py-2 text-sm text-[var(--status-bad-fg)]">
            {ocisError}
          </div>
        ) : null}

        {ocis ? (
          <>
            <div
              className={`flex items-start gap-2 rounded-[5px] border px-3 py-2 text-sm ${levelBadgeClasses(
                ocis.level,
              )}`}
            >
              <StatusDot level={ocis.level} />
              <span className="font-medium">{ocis.summary}</span>
            </div>

            <p className="text-sm text-[var(--shell-text-secondary)]">{ocis.detail}</p>

            <div>
              <DetailRow
                label={t("settings.dataHostingStatus.ocis.details.reachable")}
                value={
                  <>
                    <YesNo value={ocis.reachable} t={t} />
                    {ocis.latencyMs != null ? ` (${ocis.latencyMs} ms)` : ""}
                  </>
                }
              />
              {ocis.checkedAt ? (
                <DetailRow
                  label={t("settings.dataHostingStatus.common.checkedAt")}
                  value={formatTime(ocis.checkedAt)}
                />
              ) : null}
            </div>
          </>
        ) : (
          <p className="text-sm text-[var(--shell-text-muted)]">
            {t("settings.dataHostingStatus.common.loadingStatus")}
          </p>
        )}
      </section>
    </div>
  );
}
