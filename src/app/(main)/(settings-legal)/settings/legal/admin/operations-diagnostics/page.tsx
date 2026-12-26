import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getServerTranslator } from "@/i18n/server";
import { Routes } from "@/lib/routes";
import { createClient } from "@/lib/database/server";
import { requireLegalAdmin } from "@/lib/permissions/requirePermission";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import {
  getLegalOperationalDiagnosticsAction,
  listLegalActivationAuditSupportAction,
} from "@/lib/legal/actions";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.operationsDiagnostics.title",
    "legal.settings.adminUi.pages.operationsDiagnostics.description",
  );
}

function hintText(
  t: (key: string, vars?: Record<string, string | number>) => string,
  hintKey: string,
  message: string
): string {
  if (hintKey === "queue_critical_unassigned" && message !== "") {
    const n = Number(message);
    return t("legal.settings.diagnosticsHint.queue_critical_unassigned", {
      count: Number.isFinite(n) ? n : 0,
    });
  }
  if (message.trim() !== "") return message;
  const key = `legal.settings.diagnosticsHint.${hintKey}`;
  const resolved = t(key);
  if (resolved === key) return hintKey;
  return resolved;
}

export default async function LegalOperationsDiagnosticsPage({
  searchParams,
}: {
  searchParams: Promise<{ tenant?: string }>;
}) {
  const { t } = await getServerTranslator();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(Routes.auth.login);
  await requireLegalAdmin(supabase);

  const params = await searchParams;
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).single();
  const tenantId = params.tenant ?? profile?.tenant_id ?? null;

  const diagnostics = await getLegalOperationalDiagnosticsAction(tenantId);
  const timeline = (await listLegalActivationAuditSupportAction(tenantId, 80)) ?? [];
  const fmt = regionalFormatters(await loadEffectiveRegionalSettings(supabase, tenantId));

  if (!tenantId) {
    return (
      <div className="space-y-4">
                <p className="text-[var(--shell-text-secondary)]">{t("common.noData")}</p>
      </div>
    );
  }

  if (!diagnostics) {
    return (
      <div className="space-y-4">
                <p className="text-[var(--shell-text-secondary)]">{t("common.noData")}</p>
      </div>
    );
  }

  const { health, queue, reporting, automation, activationAudit7d, blockadeHints } = diagnostics;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-2">
              </div>
      <div>
        <p className="text-2xl font-bold">{t("legal.settings.operationsDiagnostics")}</p>
        <p className="mt-2 max-w-3xl text-sm text-[var(--shell-text-secondary)]">
          {t("legal.settings.operationsDiagnosticsIntro")}
        </p>
        <p className="mt-1 text-xs text-[var(--shell-text-muted)]">
          {t("legal.settings.operationsDiagnosticsGeneratedAt")}: {fmt.dateTime(diagnostics.generatedAt)}
        </p>
      </div>

      <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
        <h2 className="text-lg font-semibold">{t("legal.settings.operationsDiagnosticsHealth")}</h2>
        <ul className="mt-2 grid gap-2 text-sm sm:grid-cols-3">
          <li>
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.operationsDiagnosticsSeverityCritical")}:</span>{" "}
            <span className="font-mono tabular-nums">{health.critical}</span>
          </li>
          <li>
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.operationsDiagnosticsSeverityWarning")}:</span>{" "}
            <span className="font-mono tabular-nums">{health.warning}</span>
          </li>
          <li>
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.operationsDiagnosticsSeverityInfo")}:</span>{" "}
            <span className="font-mono tabular-nums">{health.info}</span>
          </li>
        </ul>
        {Object.keys(health.byCheckKey).length > 0 && (
          <div className="mt-3 text-xs text-[var(--shell-text-secondary)]">
            <span className="font-medium">{t("legal.settings.operationsDiagnosticsByCheck")}:</span>{" "}
            {Object.entries(health.byCheckKey)
              .map(([k, v]) => `${k}: ${v}`)
              .join(" · ")}
          </div>
        )}
      </section>

      <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
        <h2 className="text-lg font-semibold">{t("legal.settings.operationsDiagnosticsQueue")}</h2>
        <ul className="mt-2 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <li>
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.operationsDiagnosticsQueueOpen")}:</span>{" "}
            <span className="font-mono tabular-nums">{queue.openNonClosedTotal}</span>
          </li>
          <li>
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.unassignedBacklogCount")}:</span>{" "}
            <span className="font-mono tabular-nums">{queue.unassignedBacklogCount}</span>
          </li>
          <li>
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.assignedToMeCount")}:</span>{" "}
            <span className="font-mono tabular-nums">{queue.assignedToMeCount}</span>
          </li>
          <li>
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.criticalUnassignedCount")}:</span>{" "}
            <span className="font-mono tabular-nums">{queue.criticalUnassignedCount}</span>
          </li>
        </ul>
      </section>

      <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
        <h2 className="text-lg font-semibold">{t("legal.settings.operationsDiagnosticsReporting")}</h2>
        <ul className="mt-2 flex flex-wrap gap-3 text-sm">
          <li>
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.governanceMetricOpen")}:</span>{" "}
            <span className="font-mono">{reporting.openCount}</span>
          </li>
          <li>
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.governanceMetricOverdue")}:</span>{" "}
            <span className="font-mono">{reporting.overdueCount}</span>
          </li>
          <li>
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.governanceMetricEscalated")}:</span>{" "}
            <span className="font-mono">{reporting.governanceEscalatedCount}</span>
          </li>
          <li>
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.governanceMetricClosureEligible")}:</span>{" "}
            <span className="font-mono">{reporting.autoClosureEligibleCount}</span>
          </li>
        </ul>
      </section>

      <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
        <h2 className="text-lg font-semibold">{t("legal.settings.operationsDiagnosticsAutomation")}</h2>
        <ul className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
          <li>
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.operationsDiagnosticsAutomationLevel")}:</span>{" "}
            <span className="font-mono">{automation.automationLevel}</span>
          </li>
          <li>
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.operationsDiagnosticsPresets")}:</span>{" "}
            <span className="font-mono">{automation.presetCount}</span> ({t("legal.settings.operationsDiagnosticsUsage30d")}:{" "}
            {automation.presetUsage30d})
          </li>
          <li>
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.operationsDiagnosticsPlaybooks")}:</span>{" "}
            <span className="font-mono">{automation.playbookCount}</span> ({t("legal.settings.operationsDiagnosticsUsage30d")}:{" "}
            {automation.playbookUsage30d})
          </li>
          <li>
            <span className="text-[var(--shell-text-muted)]">{t("legal.settings.governanceSavedViews")}:</span>{" "}
            <span className="font-mono">{automation.savedViewCount}</span>
          </li>
        </ul>
      </section>

      <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
        <h2 className="text-lg font-semibold">{t("legal.settings.operationsDiagnosticsAudit7d")}</h2>
        {activationAudit7d.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--shell-text-muted)]">{t("legal.settings.activationTimelineEmpty")}</p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm">
            {activationAudit7d.map((row) => (
              <li key={row.eventType}>
                <span className="font-mono">{row.eventType}</span>: {row.count}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
        <h2 className="text-lg font-semibold">{t("legal.settings.operationsDiagnosticsBlockades")}</h2>
        {blockadeHints.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--shell-text-muted)]">{t("legal.settings.operationsDiagnosticsNoHints")}</p>
        ) : (
          <ul className="mt-2 list-disc space-y-2 pl-5 text-sm">
            {blockadeHints.map((h, idx) => (
              <li key={`${idx}-${h.hintKey}`}>
                <span className="font-mono text-xs text-[var(--shell-text-muted)]">{h.hintKey}</span>
                <div>{hintText(t, h.hintKey, h.message)}</div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
        <h2 className="text-lg font-semibold">{t("legal.settings.activationTimelineTitle")}</h2>
        <p className="mt-1 text-xs text-[var(--shell-text-muted)]">{t("legal.settings.activationTimelineIntro")}</p>
        {timeline.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--shell-text-muted)]">{t("legal.settings.activationTimelineEmpty")}</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--shell-border-subtle)]">
                  <th className="py-2 pr-4 font-medium">{t("legal.settings.activationTimelineWhen")}</th>
                  <th className="py-2 pr-4 font-medium">{t("legal.settings.activationTimelineEvent")}</th>
                  <th className="py-2 font-medium">{t("legal.settings.activationTimelineJurisdiction")}</th>
                </tr>
              </thead>
              <tbody>
                {timeline.map((row) => (
                  <tr key={row.id} className="border-b border-[var(--shell-border-subtle)]">
                    <td className="py-1.5 pr-4 font-mono text-xs">{fmt.dateTime(row.createdAt)}</td>
                    <td className="py-1.5 pr-4 font-mono text-xs">{row.eventType}</td>
                    <td className="py-1.5 font-mono text-xs">{row.jurisdictionCode}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-xs text-[var(--shell-text-muted)]">
        <Link href={Routes.legal.tenantLegalRuntime} className="ui-link">
          {t("legal.settings.tenantLegalRuntime")}
        </Link>
        {" · "}
        <Link href={Routes.legal.admin.runtimeHealth} className="ui-link">
          {t("legal.settings.runtimeHealth")}
        </Link>
      </p>
    </div>
  );
}
