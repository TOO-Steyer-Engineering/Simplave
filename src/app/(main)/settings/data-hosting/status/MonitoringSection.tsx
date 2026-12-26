"use client";

import { useEffect, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { useT } from "@/i18n/useT";
import { appToast } from "@/lib/ui/app-toast";

import {
  createDiagTokenAction,
  loadMonitoringStateAction,
  revokeDiagTokenAction,
  runSmokeTestAction,
  setSmokeAccountAction,
  type MonitoringState,
} from "./monitoring-actions";

const PROVIDER_LABEL: Record<string, string> = {
  microsoft365_graph: "Microsoft 365",
  ews: "Exchange",
  imap_smtp: "IMAP/SMTP",
  google_gmail: "Gmail",
};

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return iso;
  }
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--shell-border-subtle)] py-1.5 text-sm">
      <span className="text-[var(--shell-text-muted)]">{label}</span>
      <span className="text-right font-medium text-[var(--shell-text-primary)]">{children}</span>
    </div>
  );
}

function StatusLine({ ok, children }: { ok: boolean | null; children: React.ReactNode }) {
  const cls = ok === null ? "ui-status ui-status--warn" : ok ? "ui-status ui-status--ok" : "ui-status ui-status--bad";
  return (
    <div className={`flex items-start gap-2 rounded-[5px] border px-3 py-2 text-sm ${cls}`} data-monitoring-status>
      <span className="font-medium">{children}</span>
    </div>
  );
}

/** Überwachung: Testpostfach für die Versandprüfung nach Deploy und Diagnose-Zugang. */
export function MonitoringSection() {
  const t = useT();
  const [state, setState] = useState<MonitoringState | null>(null);
  const [newToken, setNewToken] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    void loadMonitoringStateAction()
      .then(setState)
      .catch(() => setState({ accounts: [], smokeAccountId: null, lastSmoke: null, diagTokenCreatedAt: null }));
  }, []);

  function reload() {
    void loadMonitoringStateAction().then(setState).catch(() => undefined);
  }

  function pickAccount(id: string) {
    startTransition(async () => {
      const result = await setSmokeAccountAction(id || null);
      if (!result.ok) appToast.error(t("settings.dataHostingStatus.monitoring.saveFailed"));
      reload();
    });
  }

  async function runTest() {
    setTesting(true);
    try {
      const result = await runSmokeTestAction();
      if (result.ok) appToast.success(t("settings.dataHostingStatus.monitoring.testOk", { seconds: (result.ms / 1000).toFixed(1) }));
      else if (result.status === "not_configured") appToast.info(t("settings.dataHostingStatus.monitoring.pickFirst"));
      else appToast.error(t("settings.dataHostingStatus.monitoring.testFailed", { error: result.error ?? result.status }));
    } finally {
      setTesting(false);
      reload();
    }
  }

  function createToken() {
    if (state?.diagTokenCreatedAt && !window.confirm(t("settings.dataHostingStatus.monitoring.replaceConfirm"))) return;
    startTransition(async () => {
      const { token, createdAt } = await createDiagTokenAction();
      setNewToken(token);
      setState((current) => (current ? { ...current, diagTokenCreatedAt: createdAt } : current));
    });
  }

  function revokeToken() {
    if (!window.confirm(t("settings.dataHostingStatus.monitoring.revokeConfirm"))) return;
    startTransition(async () => {
      await revokeDiagTokenAction();
      setNewToken(null);
      setState((current) => (current ? { ...current, diagTokenCreatedAt: null } : current));
    });
  }

  const last = state?.lastSmoke ?? null;
  const diagUrl = typeof window !== "undefined" ? `${window.location.origin}/api/system/diagnostics` : "/api/system/diagnostics";

  return (
    <section className="ui-section space-y-4 p-4" data-monitoring-section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-medium">{t("settings.dataHostingStatus.monitoring.title")}</h2>
          <p className="mt-1 text-sm text-[var(--shell-text-secondary)]">{t("settings.dataHostingStatus.monitoring.description")}</p>
        </div>
        <Button type="button" variant="default" size="sm" disabled={testing || !state?.smokeAccountId} onClick={() => void runTest()} data-monitoring-test>
          {testing ? t("settings.dataHostingStatus.monitoring.testing") : t("settings.dataHostingStatus.monitoring.testNow")}
        </Button>
      </div>

      {!state ? (
        <p className="text-sm text-[var(--shell-text-muted)]">{t("settings.dataHostingStatus.common.loadingStatus")}</p>
      ) : (
        <>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">{t("settings.dataHostingStatus.monitoring.smokeTitle")}</h3>
            <StatusLine ok={state.smokeAccountId ? (last ? last.ok : null) : null}>
              {!state.smokeAccountId
                ? t("settings.dataHostingStatus.monitoring.smokeOff")
                : !last
                  ? t("settings.dataHostingStatus.monitoring.smokeNever")
                  : last.ok
                    ? t("settings.dataHostingStatus.monitoring.smokeLastOk", { at: formatDateTime(last.at), seconds: (last.ms / 1000).toFixed(1) })
                    : t("settings.dataHostingStatus.monitoring.smokeLastBad", { at: formatDateTime(last.at), error: last.error ?? last.status })}
            </StatusLine>
            <div>
              <Row label={t("settings.dataHostingStatus.monitoring.account")}>
                <NativeSelect
                  value={state.smokeAccountId ?? ""}
                  disabled={pending}
                  onChange={(e) => pickAccount(e.target.value)}
                  className="h-8 w-auto min-w-[18rem] text-sm"
                  aria-label={t("settings.dataHostingStatus.monitoring.account")}
                  data-monitoring-account
                >
                  <option value="">{t("settings.dataHostingStatus.monitoring.noAccount")}</option>
                  {state.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.email} ({PROVIDER_LABEL[a.provider] ?? a.provider})
                    </option>
                  ))}
                </NativeSelect>
              </Row>
              <Row label={t("settings.dataHostingStatus.monitoring.whatHappens")}>
                <span className="font-normal">{t("settings.dataHostingStatus.monitoring.whatHappensText")}</span>
              </Row>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold">{t("settings.dataHostingStatus.monitoring.diagTitle")}</h3>
            <StatusLine ok={state.diagTokenCreatedAt ? true : null}>
              {state.diagTokenCreatedAt
                ? t("settings.dataHostingStatus.monitoring.diagOn", { at: formatDateTime(state.diagTokenCreatedAt) })
                : t("settings.dataHostingStatus.monitoring.diagOff")}
            </StatusLine>
            {newToken ? (
              <div className="rounded-[5px] border border-[var(--status-warn-border,#f0d9a8)] bg-[var(--status-warn-bg,#fff8e8)] px-3 py-2.5 text-sm" data-monitoring-token>
                <p className="m-0 mb-2">
                  <strong>{t("settings.dataHostingStatus.monitoring.tokenOnce")}</strong>{" "}
                  {t("settings.dataHostingStatus.monitoring.tokenWhere", { name: "SIMPLAVE_DIAG_TOKEN" })}
                </p>
                <div className="flex items-center justify-between gap-2 rounded-[4px] border border-[var(--shell-border-subtle)] bg-[var(--shell-surface,#fff)] px-2.5 py-1.5">
                  <code className="min-w-0 break-all text-xs">{newToken}</code>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void navigator.clipboard.writeText(newToken).then(() => appToast.success(t("settings.dataHostingStatus.monitoring.copied")))}
                  >
                    {t("settings.dataHostingStatus.monitoring.copy")}
                  </Button>
                </div>
              </div>
            ) : null}
            <div>
              <Row label={t("settings.dataHostingStatus.monitoring.access")}>
                <span className="font-normal">{t("settings.dataHostingStatus.monitoring.accessText")}</span>
              </Row>
              <Row label={t("settings.dataHostingStatus.monitoring.address")}>
                <code className="text-xs font-normal">{diagUrl}</code>
              </Row>
              <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--shell-border-subtle)] pt-2">
                <Button size="sm" variant="outline" disabled={pending} onClick={createToken} data-monitoring-create-token>
                  {state.diagTokenCreatedAt ? t("settings.dataHostingStatus.monitoring.newToken") : t("settings.dataHostingStatus.monitoring.createToken")}
                </Button>
                {state.diagTokenCreatedAt ? (
                  <Button size="sm" variant="outline" disabled={pending} onClick={revokeToken} data-monitoring-revoke>
                    {t("settings.dataHostingStatus.monitoring.revoke")}
                  </Button>
                ) : null}
              </div>
              <p className="mt-1 text-xs text-[var(--shell-text-muted)]">{t("settings.dataHostingStatus.monitoring.replaceHint")}</p>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
