import Link from "next/link";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { Routes } from "@/lib/routes";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { getEmployeePaymentRunWithItemsById } from "@/lib/finance/employee-payment-run-read-model";
import type { EmployeePaymentRunStatus } from "@/lib/finance/employee-payment-run-read-model";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  allowedNextEmployeePaymentRunStatuses,
  canEditEmployeePaymentRunItems,
} from "@/lib/finance/employee-payment-run-workflow";
import {
  addEmployeePaymentRunItemAction,
  transitionEmployeePaymentRunStatusAction,
  updateEmployeePaymentRunItemProjectAction,
  voidEmployeePaymentRunItemAction,
} from "../actions";
import {
  resolveFepr3ActionErrorMessage,
  transitionTargetLabelKey,
} from "@/lib/finance/employee-payment-run-fepr3-ui";
import {
  buildEmployeePaymentRunExportPreviewPayload,
  type EmployeePaymentRunTransitionBlockReason,
  validateCanonicalTransitionReadiness,
} from "@/lib/finance/employee-payment-run-fepr5-readiness";

function runStatusLabelKey(s: EmployeePaymentRunStatus): string {
  return `finance.fepr2.status_${s}`;
}

export default async function EmployeePaymentRunDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ runId: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const { runId } = await params;
  const sp = await searchParams;

  const [{ t }, regionalSettings, { run, load_error }, canWrite, employeesRes, projectsRes] = await Promise.all([
    getServerTranslator(),
    loadEffectiveRegionalSettings(supabase, tenantId),
    getEmployeePaymentRunWithItemsById(supabase, tenantId, runId),
    hasAnyPermission(supabase, ["finance.write", "finance.manage"]),
    supabase
      .from("hr_core_employees")
      .select("id, first_name, last_name")
      .eq("tenant_id", tenantId)
      .order("last_name", { ascending: true })
      .limit(500),
    supabase
      .from("projects")
      .select("id, code, name")
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("name", { ascending: true })
      .limit(500),
  ]);

  if (load_error) {
    return (
      <div className="w-full min-w-0 space-y-4">
        <p className="text-sm text-[var(--status-bad-fg)]">{t("finance.fepr2.loadError", { message: load_error })}</p>
        <Link className="mt-4 inline-block text-[var(--theme-ink)] underline dark:text-[var(--theme-ink)]" href={Routes.finance.employeePaymentRuns}>
          {t("finance.fepr3.backToList")}
        </Link>
      </div>
    );
  }
  if (!run) notFound();

  const fmt = regionalFormatters(regionalSettings);
  const nextStatuses = allowedNextEmployeePaymentRunStatuses(run.status);
  const blockedReasonsUnique = Array.from(
    new Set(
      nextStatuses
        .map((to) => validateCanonicalTransitionReadiness(run, to))
        .filter((r): r is { ok: false; reason: EmployeePaymentRunTransitionBlockReason } => !r.ok)
        .map((r) => r.reason)
    )
  );
  const exportPreviewJson = JSON.stringify(buildEmployeePaymentRunExportPreviewPayload(run), null, 2);
  const itemsEditable = canEditEmployeePaymentRunItems(run.status) && canWrite;
  const employees = (employeesRes.data ?? []) as { id: string; first_name: string | null; last_name: string | null }[];
  const employeesLoadError = employeesRes.error?.message ?? null;
  const projects = (projectsRes.data ?? []) as { id: string; code: string | null; name: string | null }[];
  const projectsLoadError = projectsRes.error?.message ?? null;

  const errMsg = resolveFepr3ActionErrorMessage(t, sp.error);
  const okKey =
    sp.ok === "transition"
      ? "finance.fepr3.ok_transition"
      : sp.ok === "item_added"
        ? "finance.fepr3.ok_item_added"
        : sp.ok === "item_voided"
          ? "finance.fepr3.ok_item_voided"
          : sp.ok === "item_project_updated"
            ? "finance.fepr3.ok_item_project_updated"
            : null;

  return (
    <div className="w-full min-w-0 space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xl font-semibold text-[var(--shell-text-primary)]">{run.run_number}</p>
          <p className="mt-1 text-sm text-[var(--shell-text-secondary)]">
            {t("finance.fepr2.colStatus")}: {t(runStatusLabelKey(run.status))}
          </p>
        </div>
        <Link
          href={Routes.finance.employeePaymentRuns}
          className="text-sm text-[var(--theme-ink)] underline dark:text-[var(--theme-ink)]"
        >
          {t("finance.fepr3.backToList")}
        </Link>
      </header>

      {errMsg ? (
        <p className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-3 py-2 text-sm text-[var(--status-bad-fg)]">
          {errMsg}
        </p>
      ) : null}
      {okKey ? (
        <p className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-3 py-2 text-sm text-[var(--status-ok-fg)]">
          {t(okKey)}
        </p>
      ) : null}

      <section className="ui-section p-4">
        <h2 className="text-base font-semibold text-[var(--shell-text-primary)]">{t("finance.fepr3.detailHeader")}</h2>
        <dl className="mt-3 grid grid-cols-1 gap-2 text-sm text-[var(--shell-text-secondary)] sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[var(--shell-text-muted)]">{t("finance.fepr2.colLegalEntity")}</dt>
            <dd>{run.legal_entity_name ?? run.legal_entity_id}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--shell-text-muted)]">{t("finance.fepr2.colCurrency")}</dt>
            <dd>{run.currency_code}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--shell-text-muted)]">{t("finance.fepr2.colPeriod")}</dt>
            <dd>
              {fmt.date(run.covered_period_start)} – {fmt.date(run.covered_period_end)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--shell-text-muted)]">{t("finance.fepr2.colPaymentDate")}</dt>
            <dd>{run.payment_date ? fmt.date(run.payment_date) : "—"}</dd>
          </div>
          {run.notes ? (
            <div className="sm:col-span-2">
              <dt className="text-xs text-[var(--shell-text-muted)]">{t("finance.fepr3.fieldNotesOptional")}</dt>
              <dd className="whitespace-pre-wrap">{run.notes}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      <section className="ui-section p-4">
        <h2 className="text-base font-semibold text-[var(--shell-text-primary)]">{t("finance.fepr5.semanticsTitle")}</h2>
        <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-[var(--shell-text-secondary)]">
          <li>{t("finance.fepr5.semanticsDraft")}</li>
          <li>{t("finance.fepr5.semanticsPrepared")}</li>
          <li>{t("finance.fepr5.semanticsPostedExported")}</li>
          <li>{t("finance.fepr5.semanticsCompleted")}</li>
          <li>{t("finance.fepr5.semanticsVoided")}</li>
        </ul>
      </section>

      {canWrite && blockedReasonsUnique.length > 0 ? (
        <section className="rounded-[5px] border border-[var(--status-warn-border)]/80 bg-[var(--status-warn-bg)]/50 p-4">
          <h2 className="text-base font-semibold text-[var(--status-warn-fg)]">{t("finance.fepr5.readinessTitle")}</h2>
          <p className="mt-2 text-xs text-[var(--status-warn-fg)]/90">{t("finance.fepr5.readinessIntro")}</p>
          <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-[var(--status-warn-fg)]">
            {blockedReasonsUnique.map((reason) => (
              <li key={reason}>{t(`finance.fepr5.error_${reason}`)}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {canWrite && nextStatuses.length > 0 ? (
        <section className="rounded-[5px] border border-[var(--theme-brand-callout-border)]/80 bg-[var(--theme-brand-callout-bg)]/40 p-4 dark:border-[var(--theme-brand-primary)]/40 dark:bg-[var(--theme-tint)]/25">
          <h2 className="text-base font-semibold text-[var(--theme-ink)] dark:text-[var(--theme-ink)]">{t("finance.fepr3.lifecycleTitle")}</h2>
          <p className="mt-2 text-xs text-[var(--theme-ink)]/90 dark:text-[var(--theme-ink)]/90">{t("finance.fepr3.lifecycleHint")}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            {nextStatuses.map((to) => {
              const readiness = validateCanonicalTransitionReadiness(run, to);
              const blocked = !readiness.ok;
              return (
                <div key={to} className="flex min-w-[12rem] flex-col gap-1">
                  <form action={transitionEmployeePaymentRunStatusAction}>
                    <input type="hidden" name="run_id" value={run.id} />
                    <input type="hidden" name="to_status" value={to} />
                    <button
                      type="submit"
                      disabled={blocked}
                      className={buttonClasses({
                        variant: blocked ? "outline" : to === "voided" ? "destructive" : "default",
                        size: "sm",
                        className: blocked ? "cursor-not-allowed opacity-50" : undefined,
                      })}
                    >
                      {t(transitionTargetLabelKey(to))}
                    </button>
                  </form>
                  {blocked ? (
                    <span className="max-w-xs text-xs text-[var(--theme-ink)]/90 dark:text-[var(--theme-ink)]/85">
                      {t(`finance.fepr5.error_${readiness.reason}`)}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="ui-section p-4">
        <h2 className="text-base font-semibold text-[var(--shell-text-primary)]">{t("finance.fepr2.itemsHeading")}</h2>
        <p className="mt-2 text-xs text-[var(--shell-text-secondary)]">{t("finance.fepr3.itemsNote")}</p>
        <p className="mt-1 text-xs text-[var(--shell-text-secondary)]">{t("finance.fepr3.projectAllocationLineHint")}</p>
        {run.items.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--shell-text-secondary)]">{t("finance.fepr4.detailEmptyItemsHint")}</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--shell-border-subtle)] text-xs text-[var(--shell-text-muted)]">
                  <th className="py-2 pr-2">{t("finance.fepr2.colEmployee")}</th>
                  <th className="py-2 pr-2">{t("finance.fepr2.colAmount")}</th>
                  <th className="py-2 pr-2">{t("finance.fepr2.colLineStatus")}</th>
                  <th className="py-2 pr-2">{t("finance.fepr2.colHrRef")}</th>
                  <th className="py-2 pr-2">{t("finance.fepr3.colProject")}</th>
                  {itemsEditable ? <th className="py-2">{t("finance.fepr3.colActions")}</th> : null}
                </tr>
              </thead>
              <tbody>
                {run.items.map((it) => (
                  <tr key={it.id} className="border-b border-[var(--shell-border-subtle)]">
                    <td className="py-2 pr-2">{it.employee_label}</td>
                    <td className="py-2 pr-2 tabular-nums">{fmt.currency(Number(it.amount_minor), it.currency_code)}</td>
                    <td className="py-2 pr-2">{t(`finance.fepr2.lineStatus_${it.line_status}`)}</td>
                    <td className="py-2 pr-2 text-[var(--shell-text-secondary)]">{it.hr_source_reference ?? "—"}</td>
                    <td className="py-2 pr-2 align-top text-[var(--shell-text-secondary)]">
                      {itemsEditable && it.line_status === "included" && projects.length > 0 ? (
                        <form action={updateEmployeePaymentRunItemProjectAction} className="flex min-w-[12rem] flex-col gap-1 sm:flex-row sm:items-center">
                          <input type="hidden" name="run_id" value={run.id} />
                          <input type="hidden" name="item_id" value={it.id} />
                          <NativeSelect
                            name="project_id"
                            defaultValue={it.project_id ?? ""}
                            className="w-full max-w-[14rem] px-1.5"
                          >
                            <option value="">{t("finance.fepr3.projectNotAllocated")}</option>
                            {projects.map((p) => {
                              const code = p.code?.trim() ?? "";
                              const name = p.name?.trim() ?? "";
                              const label = [code, name].filter((x) => x.length > 0).join(" — ") || p.id;
                              return (
                                <option key={p.id} value={p.id}>
                                  {label}
                                </option>
                              );
                            })}
                          </NativeSelect>
                          <button
                            type="submit"
                            className="rounded-[5px] border border-[var(--shell-border-strong)] px-2 py-1 text-xs hover:bg-[var(--shell-muted-bg)]"
                          >
                            {t("finance.fepr3.saveProjectLine")}
                          </button>
                        </form>
                      ) : (
                        <span className="text-sm">
                          {it.project_id
                            ? it.project_label ?? it.project_id
                            : t("finance.fepr3.projectNotAllocated")}
                        </span>
                      )}
                    </td>
                    {itemsEditable && it.line_status === "included" ? (
                      <td className="py-2">
                        <form action={voidEmployeePaymentRunItemAction}>
                          <input type="hidden" name="run_id" value={run.id} />
                          <input type="hidden" name="item_id" value={it.id} />
                          <button
                            type="submit"
                            className="text-xs text-[var(--status-bad-fg)] underline"
                          >
                            {t("finance.fepr3.voidLine")}
                          </button>
                        </form>
                      </td>
                    ) : itemsEditable ? (
                      <td className="py-2 text-xs text-[var(--shell-text-muted)]">—</td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {employeesLoadError ? (
          <p className="mt-4 text-xs text-[var(--status-bad-fg)]">{t("finance.fepr3.employeesLoadError", { message: employeesLoadError })}</p>
        ) : null}
        {projectsLoadError ? (
          <p className="mt-2 text-xs text-[var(--status-bad-fg)]">{t("finance.fepr3.projectsLoadError", { message: projectsLoadError })}</p>
        ) : null}

        {itemsEditable && employees.length > 0 ? (
          <form action={addEmployeePaymentRunItemAction} className="mt-6 space-y-3 border-t border-[var(--shell-border-subtle)] pt-4">
            <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{t("finance.fepr3.addLineTitle")}</h3>
            <input type="hidden" name="run_id" value={run.id} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[var(--shell-text-secondary)]" htmlFor="employee_id">
                  {t("finance.fepr3.fieldEmployee")}
                </label>
                <NativeSelect
                  id="employee_id"
                  name="employee_id"
                  required
                  className="mt-1 w-full"
                >
                  <option value="">{t("finance.fepr3.selectEmployee")}</option>
                  {employees.map((e) => {
                    const fn = e.first_name?.trim() ?? "";
                    const ln = e.last_name?.trim() ?? "";
                    const label = [fn, ln].filter(Boolean).join(" ") || "—";
                    return (
                      <option key={e.id} value={e.id}>
                        {label}
                      </option>
                    );
                  })}
                </NativeSelect>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--shell-text-secondary)]" htmlFor="amount_major">
                  {t("finance.fepr3.fieldAmountMajor")}
                </label>
                <Input
                  id="amount_major"
                  name="amount_major"
                  type="text"
                  inputMode="decimal"
                  required
                  placeholder="0.00" className="mt-1 w-full"
                 />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--shell-text-secondary)]" htmlFor="hr_source_reference">
                {t("finance.fepr3.fieldHrRefOptional")}
              </label>
              <Input
                id="hr_source_reference"
                name="hr_source_reference"
                type="text" className="mt-1 w-full"
               />
            </div>
            {projects.length > 0 ? (
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[var(--shell-text-secondary)]" htmlFor="new_line_project_id">
                  {t("finance.fepr3.fieldProjectOptional")}
                </label>
                <p className="mt-0.5 text-xs text-[var(--shell-text-muted)]">{t("finance.fepr3.fieldProjectOptionalHint")}</p>
                <NativeSelect
                  id="new_line_project_id"
                  name="project_id"
                  className="mt-1 w-full max-w-md"
                >
                  <option value="">{t("finance.fepr3.projectNotAllocated")}</option>
                  {projects.map((p) => {
                    const code = p.code?.trim() ?? "";
                    const name = p.name?.trim() ?? "";
                    const label = [code, name].filter((x) => x.length > 0).join(" — ") || p.id;
                    return (
                      <option key={p.id} value={p.id}>
                        {label}
                      </option>
                    );
                  })}
                </NativeSelect>
              </div>
            ) : null}
            <Button className={buttonClasses({ variant: "outline", size: "sm", className: "-lg border border-input bg-[var(--shell-card-bg)] .5 text-[var(--shell-text-primary)] hover:bg-[var(--shell-nav-hover-bg)]" })} type="submit">
              {t("finance.fepr3.addLineSubmit")}
            </Button>
          </form>
        ) : null}

        {itemsEditable && employees.length === 0 ? (
          <p className="mt-4 text-xs text-[var(--status-warn-fg)]">{t("finance.fepr3.noEmployees")}</p>
        ) : null}
      </section>

      <section className="ui-section p-4">
        <h2 className="text-base font-semibold text-[var(--shell-text-primary)]">{t("finance.fepr5.exportPreviewTitle")}</h2>
        <p className="mt-2 text-xs text-[var(--shell-text-secondary)]">{t("finance.fepr5.exportPreviewNote")}</p>
        <pre className="mt-3 max-h-80 overflow-auto rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-3 text-xs text-[var(--shell-text-primary)]">
          {exportPreviewJson}
        </pre>
      </section>

      <p className="text-xs text-[var(--shell-text-muted)]">{t("finance.fepr3.footerNote")}</p>
    </div>
  );
}
