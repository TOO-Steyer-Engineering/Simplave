import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient, createServiceRoleClient } from "@/lib/database/server";
import { getServerTranslator } from "@/i18n/server";
import { hasPermission } from "@/lib/permissions/requirePermission";
import {
  loadFinanceSteeringOpsDiagnostics,
  type FinanceSteeringOpsOutboxChannelBundle,
} from "@/lib/finance/finance-steering-a11c-ops-diagnostics";
import { ResendMailProvider } from "@/lib/mail/resend-provider";
import { FinanceSteeringA12aOpsPanel } from "./SteeringOpsA12aPanel";
import { FinanceSteeringOpsViewsPanel } from "./FinanceSteeringOpsViewsPanel";
import { assessFinanceSteeringA12dReleaseReadiness } from "@/lib/finance/finance-steering-a12d-release-readiness";
import { listFinanceSteeringSavedViews } from "@/app/(main)/dashboard/finance/_actions/finance-steering-saved-views";
import { listFinanceSteeringOrgPresets } from "@/app/(main)/dashboard/finance/_actions/finance-steering-org-presets";
import { listFinanceSteeringWatchlists } from "@/app/(main)/dashboard/finance/_actions/finance-steering-watchlists";
import { parseFinanceSteeringSingleViewQuery } from "@/lib/finance/finance-steering-single-view-query";
import { buildFinanceSteeringFilterLabels } from "@/lib/finance/finance-steering-filter-labels";

export const dynamic = "force-dynamic";

export default async function FinanceSteeringOpsDiagnosticsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  if (!(await hasPermission(supabase, "finance.manage"))) {
    redirect("/dashboard?error=forbidden");
  }

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = (profile as { tenant_id?: string } | null)?.tenant_id;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const { t } = await getServerTranslator(tenantId);

  const [savedViewsResult, orgPresetsResult, watchlistsResult] = await Promise.all([
    listFinanceSteeringSavedViews(),
    listFinanceSteeringOrgPresets(),
    listFinanceSteeringWatchlists(),
  ]);
  const steeringQuery = parseFinanceSteeringSingleViewQuery({});
  const filterLabels = buildFinanceSteeringFilterLabels(t);

  const mailFromConfigured = Boolean(process.env.ERP_FINANCE_STEERING_MAIL_FROM?.trim());
  const resendCfg = new ResendMailProvider().validateConfig();

  let diagnostics = null as Awaited<ReturnType<typeof loadFinanceSteeringOpsDiagnostics>> | null;
  let serviceRoleAvailable = false;
  try {
    const service = await createServiceRoleClient();
    serviceRoleAvailable = true;
    diagnostics = await loadFinanceSteeringOpsDiagnostics({
      service,
      tenantId,
      mailFromConfigured,
      resendConfigValid: resendCfg.valid,
    });
  } catch {
    diagnostics = null;
  }

  const wf = diagnostics?.workflowCounts;

  const readiness = assessFinanceSteeringA12dReleaseReadiness({
    serviceRoleAvailable,
    diagnosticsLoaded: diagnostics !== null,
    mailFromConfigured,
    resendConfigValid: resendCfg.valid,
    tenantExternalEmailAllowed: diagnostics?.tenantExternalEmailAllowed ?? true,
  });

  const releaseBorderClass =
    readiness.level === "blocked"
      ? "border-[var(--status-bad-border)] bg-[var(--status-bad-bg)]"
      : readiness.level === "conditional_ready"
        ? "border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]"
        : "border-[var(--status-ok-border)] bg-[var(--status-ok-bg)]";

  return (
    <div className="space-y-6 p-6">
      <div>
        <p className="mt-1 max-w-3xl text-sm text-[var(--shell-text-secondary)]">
          {t("finance.steeringA11c.diagnostics.intro")}
        </p>
        <p className="mt-2 text-sm">
          <Link href="/settings/app/notifications" className="ui-link">
            {t("finance.steeringA11c.diagnostics.linkNotifications")}
          </Link>
          <span className="mx-2 text-[var(--shell-text-muted)]">·</span>
          <span className="text-[var(--shell-text-secondary)]">{t("finance.steeringA11c.diagnostics.runbookHint")}</span>
        </p>
      </div>

      <FinanceSteeringOpsViewsPanel
        query={steeringQuery}
        customers={[]}
        projects={[]}
        labels={filterLabels}
        savedViews={savedViewsResult.views}
        orgPresets={orgPresetsResult.presets}
        watchlists={watchlistsResult.watchlists}
      />

      {!serviceRoleAvailable || !diagnostics ? (
        <p className="rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-sm text-[var(--status-warn-fg)]">
          {t("finance.steeringA11c.diagnostics.serviceRoleUnavailable")}
        </p>
      ) : null}

      <section className={`rounded-lg border border-[var(--shell-border-subtle)] p-4 ${releaseBorderClass}`}>
        <h2 className="text-sm font-semibold text-[var(--shell-text-primary)]">
          {t("finance.steeringA12d.ops.releaseSectionTitle")}
        </h2>
        <p className="mt-1 text-sm font-medium text-[var(--shell-text-primary)]">
          {readiness.level === "blocked"
            ? t("finance.steeringA12d.ops.releaseLabelBlocked")
            : readiness.level === "conditional_ready"
              ? t("finance.steeringA12d.ops.releaseLabelConditional")
              : t("finance.steeringA12d.ops.releaseLabelGoLive")}
        </p>
        <p className="mt-2 text-sm text-[var(--shell-text-primary)]">
          {readiness.level === "blocked"
            ? t("finance.steeringA12d.ops.releaseDetailBlocked")
            : readiness.level === "conditional_ready"
              ? t("finance.steeringA12d.ops.releaseDetailConditional")
              : t("finance.steeringA12d.ops.releaseDetailGoLive")}
        </p>
        <p className="mt-2 text-xs text-[var(--shell-text-secondary)]">
          {t("finance.steeringA12d.ops.checklistDocHint")}
        </p>
      </section>

      <section className="rounded-lg border border-[var(--shell-border-subtle)] p-4">
        <h2 className="text-sm font-semibold">{t("finance.steeringA11c.diagnostics.sectionPrereq")}</h2>
        <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-[var(--shell-text-secondary)]">
          <li>
            {diagnostics?.tenantExternalEmailAllowed
              ? t("finance.steeringA11c.diagnostics.prereqTenantEmailOn")
              : t("finance.steeringA11c.diagnostics.prereqTenantEmailOff")}
          </li>
          <li>
            {mailFromConfigured
              ? t("finance.steeringA11c.diagnostics.prereqMailFromSet")
              : t("finance.steeringA11c.diagnostics.prereqMailFromMissing")}
          </li>
          <li>
            {resendCfg.valid
              ? t("finance.steeringA11c.diagnostics.prereqResendOk")
              : t("finance.steeringA11c.diagnostics.prereqResendInvalid")}
          </li>
          {diagnostics ? (
            <>
              <li>
                {diagnostics.tenantExternalPushAllowed
                  ? t("finance.steeringA12c.diagnostics.prereqTenantPushOn")
                  : t("finance.steeringA12c.diagnostics.prereqTenantPushOff")}
              </li>
              <li>
                {diagnostics.pushEnvEnabled
                  ? t("finance.steeringA12c.diagnostics.prereqPushEnvOn")
                  : t("finance.steeringA12c.diagnostics.prereqPushEnvOff")}
              </li>
            </>
          ) : null}
        </ul>
      </section>

      {wf ? (
        <section className="rounded-lg border border-[var(--shell-border-subtle)] p-4">
          <h2 className="text-sm font-semibold">{t("finance.steeringA11c.diagnostics.sectionWorkflow")}</h2>
          <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
            <li>
              {t("finance.steeringA11c.diagnostics.workflowOpen", { count: String(wf.open) })}
            </li>
            <li>
              {t("finance.steeringA11c.diagnostics.workflowAck", { count: String(wf.acknowledged) })}
            </li>
            <li>
              {t("finance.steeringA11c.diagnostics.workflowProgress", { count: String(wf.in_progress) })}
            </li>
            <li>
              {t("finance.steeringA11c.diagnostics.workflowDone", { count: String(wf.completed) })}
            </li>
            <li>
              {t("finance.steeringA11c.diagnostics.workflowDismissed", { count: String(wf.dismissed) })}
            </li>
          </ul>
        </section>
      ) : null}

      {diagnostics ? (
        <section className="rounded-lg border border-[var(--shell-border-subtle)] p-4">
          <h2 className="text-sm font-semibold">{t("finance.steeringA11c.diagnostics.sectionOutbox")}</h2>
          <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
            <li>{t("finance.steeringA11c.diagnostics.outboxPending", { count: String(diagnostics.outboxPending) })}</li>
            <li>
              {t("finance.steeringA11c.diagnostics.outboxProcessing", {
                count: String(diagnostics.outboxProcessing),
              })}
            </li>
            <li>{t("finance.steeringA11c.diagnostics.outboxSent", { count: String(diagnostics.outboxSent) })}</li>
            <li>{t("finance.steeringA11c.diagnostics.outboxStubbed", { count: String(diagnostics.outboxStubbed) })}</li>
            <li>{t("finance.steeringA11c.diagnostics.outboxFailed", { count: String(diagnostics.outboxFailed) })}</li>
            <li>{t("finance.steeringA12c.diagnostics.outboxSkipped", { count: String(diagnostics.outboxSkipped) })}</li>
          </ul>
          <OutboxSampleBlock
            label={t("finance.steeringA11c.diagnostics.samplesPending")}
            rows={diagnostics.outboxSamples.pending}
          />
          <OutboxSampleBlock
            label={t("finance.steeringA11c.diagnostics.samplesStubbed")}
            rows={diagnostics.outboxSamples.stubbed}
          />
          <OutboxSampleBlock
            label={t("finance.steeringA11c.diagnostics.samplesFailed")}
            rows={diagnostics.outboxSamples.failed}
          />
        </section>
      ) : null}

      {diagnostics ? (
        <section className="rounded-lg border border-[var(--shell-border-subtle)] p-4">
          <h2 className="text-sm font-semibold">{t("finance.steeringA12c.diagnostics.sectionChannels")}</h2>
          <p className="mt-1 text-xs text-[var(--shell-text-secondary)]">
            {t("finance.steeringA12c.diagnostics.channelsIntro")}
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <OutboxChannelBundleBlock
              title={t("finance.steeringA12c.diagnostics.channelEmail")}
              bundle={diagnostics.outboxChannels.email}
              translate={t}
            />
            <OutboxChannelBundleBlock
              title={t("finance.steeringA12c.diagnostics.channelPush")}
              bundle={diagnostics.outboxChannels.push}
              translate={t}
            />
          </div>
        </section>
      ) : null}

      {diagnostics ? (
        <section className="rounded-lg border border-[var(--shell-border-subtle)] p-4">
          <h2 className="text-sm font-semibold">{t("finance.steeringA11c.diagnostics.sectionDigest")}</h2>
          <p className="mt-1 text-sm text-[var(--shell-text-secondary)]">
            {t("finance.steeringA11c.diagnostics.digestRows", { count: String(diagnostics.digestLedgerRowCount) })}
          </p>
          <p className="mt-1 text-sm text-[var(--shell-text-secondary)]">
            {t("finance.steeringA11c.diagnostics.digestUpdated", {
              ts: diagnostics.digestLatestUpdatedAt ?? "—",
            })}
          </p>
          <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
            <li>
              {t("finance.steeringA12a.diagnostics.digestBacklog", { count: String(diagnostics.digestBacklogRows) })}
            </li>
            <li>
              {t("finance.steeringA12a.diagnostics.digestSentLog", { count: String(diagnostics.digestSentLogCount) })}
            </li>
          </ul>
          <p className="mt-2 text-xs text-[var(--shell-text-muted)]">
            {t("finance.steeringA12a.diagnostics.digestSchedulerNote")}
          </p>
        </section>
      ) : null}

      {diagnostics ? (
        <section className="rounded-lg border border-[var(--shell-border-subtle)] p-4">
          <h2 className="text-sm font-semibold">{t("finance.steeringA12a.diagnostics.sectionQueue")}</h2>
          <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
            <li>
              {t("finance.steeringA12a.diagnostics.outboxRetryable", {
                count: String(diagnostics.outboxRetryableFailed),
              })}
            </li>
            <li>
              {t("finance.steeringA12a.diagnostics.outboxTerminal", {
                count: String(diagnostics.outboxTerminalFailed),
              })}
            </li>
          </ul>
          <div className="mt-3 space-y-2">
            <p className="text-xs font-medium text-[var(--shell-text-secondary)]">
              {t("finance.steeringA12a.diagnostics.recentRuns")}
            </p>
            <ul className="font-mono text-[11px] text-[var(--shell-text-primary)]">
              {diagnostics.recentJobHeartbeats.slice(0, 8).map((h, i) => (
                <li key={`${i}-${h.job_kind}-${h.run_at}`}>
                  {h.run_at} · {h.job_kind} · {formatHeartbeatStats(h.stats)}
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {serviceRoleAvailable && diagnostics ? (
        <FinanceSteeringA12aOpsPanel
          labels={{
            sectionTitle: t("finance.steeringA12a.ops.sectionTitle"),
            sectionIntro: t("finance.steeringA12a.ops.sectionIntro"),
            runOutbox: t("finance.steeringA12a.ops.runOutbox"),
            runDigest: t("finance.steeringA12a.ops.runDigestTenant"),
            requeueFailed: t("finance.steeringA12a.ops.requeueFailed"),
            requeueStubbed: t("finance.steeringA12a.ops.requeueStubbed"),
            pending: t("finance.steeringA12a.ops.pending"),
            cronHint: t("finance.steeringA12a.ops.cronHint"),
          }}
        />
      ) : null}

      {diagnostics ? (
        <section className="rounded-lg border border-[var(--shell-border-subtle)] p-4">
          <h2 className="text-sm font-semibold">{t("finance.steeringA11c.diagnostics.sectionSuppression")}</h2>
          <p className="mt-1 text-sm text-[var(--shell-text-secondary)]">
            {t("finance.steeringA11c.diagnostics.suppressionFutureDismiss", {
              count: String(diagnostics.suppressionRowsWithFutureDismiss),
            })}
          </p>
        </section>
      ) : null}
    </div>
  );
}

function OutboxChannelBundleBlock(props: {
  title: string;
  bundle: FinanceSteeringOpsOutboxChannelBundle;
  translate: (key: string, vars?: Record<string, string>) => string;
}) {
  const tr = props.translate;
  const b = props.bundle;
  return (
    <div>
      <p className="text-xs font-semibold text-[var(--shell-text-primary)]">{props.title}</p>
      <ul className="mt-1 space-y-0.5 text-xs text-[var(--shell-text-secondary)]">
        <li>{tr("finance.steeringA12c.diagnostics.bundlePending", { count: String(b.pending) })}</li>
        <li>{tr("finance.steeringA12c.diagnostics.bundleProcessing", { count: String(b.processing) })}</li>
        <li>{tr("finance.steeringA12c.diagnostics.bundleSent", { count: String(b.sent) })}</li>
        <li>{tr("finance.steeringA12c.diagnostics.bundleStubbed", { count: String(b.stubbed) })}</li>
        <li>{tr("finance.steeringA12c.diagnostics.bundleFailed", { count: String(b.failed) })}</li>
        <li>{tr("finance.steeringA12c.diagnostics.bundleSkipped", { count: String(b.skipped) })}</li>
      </ul>
    </div>
  );
}

function OutboxSampleBlock(props: {
  label: string;
  rows: readonly {
    id: string;
    channel?: string;
    status: string;
    last_error: string | null;
    created_at: string;
    is_terminal_failure?: boolean | null;
    next_retry_at?: string | null;
  }[];
}) {
  if (props.rows.length === 0) return null;
  return (
    <div className="mt-3">
      <p className="text-xs font-medium text-[var(--shell-text-secondary)]">{props.label}</p>
      <ul className="mt-1 space-y-1 font-mono text-[11px] text-[var(--shell-text-primary)]">
        {props.rows.map((r) => (
          <li key={r.id}>
            {r.created_at} · {r.channel ?? "—"} · {r.status}
            {r.last_error ? ` · ${r.last_error}` : ""}
            {r.status === "failed" && r.is_terminal_failure === true ? " · terminal" : ""}
            {r.status === "failed" && r.is_terminal_failure === false && r.next_retry_at
              ? ` · next_retry ${r.next_retry_at}`
              : ""}
          </li>
        ))}
      </ul>
    </div>
  );
}

function formatHeartbeatStats(stats: Record<string, unknown> | null): string {
  if (!stats || typeof stats !== "object") return "{}";
  const parts: string[] = [];
  for (const [k, v] of Object.entries(stats)) {
    if (v === null || v === undefined) continue;
    parts.push(`${k}=${String(v)}`);
  }
  return parts.length ? parts.join(", ") : "{}";
}
