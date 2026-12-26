import Link from "next/link";
import { getServerTranslator } from "@/i18n/server";
import { projectHubNavLinkClass } from "@/lib/projects/project-hub-nav";
import type { ProjectHoursForecastCommercialsSnapshot } from "@/lib/projects/project-hours-forecast-commercials-read-model";
import { formatCurrencyRegional, type EffectiveRegionalSettings } from "@/lib/regional";

function formatResolvedHoursDisplay(h: number): string {
  if (Number.isInteger(h)) return String(h);
  return h.toFixed(2).replace(/\.?0+$/, "");
}

type Props = {
  snapshot: ProjectHoursForecastCommercialsSnapshot | null;
  projectId: string;
  regionalSettings: EffectiveRegionalSettings;
};

export async function ProjectHoursForecastCommercialsCard({ snapshot, projectId, regionalSettings }: Props) {
  if (snapshot == null) return null;

  const { t } = await getServerTranslator();
  const s = snapshot.planning_hours_forecast_summary;
  const m = snapshot.hours_monetary_forecast;
  const budgetForecastHref =
    snapshot.active_plan_scenario_id != null
      ? `/dashboard/projects/${projectId}/commercials/budget-forecast?scenarioId=${encodeURIComponent(snapshot.active_plan_scenario_id)}`
      : `/dashboard/projects/${projectId}/commercials/budget-forecast`;

  return (
    <section
      className="rounded-xl border border-[var(--status-ok-border)]/90 bg-[var(--status-ok-bg)]/50 p-4"
      aria-labelledby="project-hours-forecast-p5-heading"
    >
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="rounded-[3px] bg-[var(--status-ok)]/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--status-ok-fg)]">
          {t("projectCommercials.strandBBadge")}
        </span>
        <p className="text-xs text-[var(--shell-text-secondary)]">{t("projectCommercials.strandBCardStrapline")}</p>
      </div>
      <h2 id="project-hours-forecast-p5-heading" className="text-base font-semibold text-[var(--status-ok-fg)]">
        {t("projectCommercials.hoursForecastCardTitle")}
      </h2>
      <p className="mt-1 text-sm text-[var(--shell-text-secondary)]">{t("projectCommercials.hoursForecastCardIntro")}</p>
      <p className="mt-2 text-xs text-[var(--shell-text-secondary)]">
        {t("projectCommercials.hoursForecastCardPeriodHint", { from: snapshot.date_from, to: snapshot.date_to })}
      </p>

      {snapshot.load_error ? (
        <p className="mt-3 text-sm text-[var(--status-bad-fg)]" role="alert">
          {snapshot.load_error === "PCAF_HOURS_P4_SUMMARY_MISMATCH"
            ? t("projectCommercials.hoursForecastCardSummaryMismatch")
            : t("projectCommercials.hoursForecastCardDataError", { message: snapshot.load_error })}
        </p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-lg border border-[var(--status-ok-border)] bg-[var(--shell-card-bg)]/80 p-3 text-sm">
              <div className="text-xs text-[var(--shell-text-secondary)]">{t("projectCommercials.hoursForecastCardResolvedHours")}</div>
              <div className="text-lg font-semibold tabular-nums text-[var(--status-ok-fg)]">
                {formatResolvedHoursDisplay(s.total_resolved_hours)} {t("projectCostForecast.hoursBasedForecastHoursUnit")}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--shell-border-subtle)] p-3 text-sm">
              <div className="text-xs text-[var(--shell-text-muted)]">{t("projectCommercials.hoursForecastCardUncoveredCells")}</div>
              <div className="text-lg font-semibold tabular-nums">{s.uncovered_cell_count}</div>
            </div>
            <div className="rounded-lg border border-[var(--shell-border-subtle)] p-3 text-sm">
              <div className="text-xs text-[var(--shell-text-muted)]">{t("projectCommercials.hoursForecastCardTotalCells")}</div>
              <div className="text-lg font-semibold tabular-nums">{s.total_assignment_cells}</div>
            </div>
          </div>
          <dl className="mt-3 grid grid-cols-1 gap-1 text-xs text-[var(--shell-text-secondary)] sm:grid-cols-2">
            <div className="flex justify-between gap-2">
              <dt>{t("projectCommercials.hoursForecastCardResolvedFromPlanned")}</dt>
              <dd className="tabular-nums font-medium text-[var(--shell-text-primary)]">{s.resolved_from_planned_hours_count}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>{t("projectCommercials.hoursForecastCardResolvedFromTypeDefault")}</dt>
              <dd className="tabular-nums font-medium text-[var(--shell-text-primary)]">{s.resolved_from_type_default_hours_count}</dd>
            </div>
          </dl>
          {s.uncovered_cell_count > 0 ? (
            <p
              className="mt-3 rounded-lg border border-[var(--status-warn-border)]/80 bg-[var(--status-warn-bg)]/90 p-2 text-xs text-[var(--status-warn-fg)]"
              role="status"
            >
              {t("projectCommercials.hoursForecastCardUncoveredWarning", { count: String(s.uncovered_cell_count) })}
            </p>
          ) : null}

          {m != null ? (
            <div className="mt-4 rounded-lg border border-[var(--theme-brand-callout-border)]/90 bg-[var(--shell-card-bg)]/90 p-3 text-sm dark:border-[var(--theme-brand-primary)]/50">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--theme-ink)] dark:text-[var(--theme-ink)]">
                {t("projectCommercials.hoursForecastCardMonetaryTitle")}
              </h3>
              <p className="mt-2 text-lg font-semibold tabular-nums text-[var(--theme-ink)] dark:text-[var(--theme-ink)]">
                {formatCurrencyRegional(regionalSettings, Number(m.total_monetized_minor), m.primary_currency_code)}
              </p>
              <dl className="mt-2 grid grid-cols-1 gap-1 text-xs text-[var(--shell-text-secondary)] sm:grid-cols-2">
                <div className="flex justify-between gap-2">
                  <dt>{t("projectCommercials.hoursForecastCardMonetaryMonetizedCells")}</dt>
                  <dd className="tabular-nums font-medium text-[var(--shell-text-primary)]">{m.monetized_cell_count}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>{t("projectCommercials.hoursForecastCardMonetaryUncoveredCells")}</dt>
                  <dd className="tabular-nums font-medium text-[var(--shell-text-primary)]">{m.monetary_uncovered_cell_count}</dd>
                </div>
              </dl>
              {m.fx_layer.converted_foreign_cell_count > 0 || m.fx_layer.fx_unavailable_foreign_cell_count > 0 ? (
                <div className="mt-3 rounded-lg border border-[var(--theme-brand-callout-border)]/80 bg-[var(--theme-brand-callout-bg)]/60 p-2 text-xs dark:border-[var(--theme-brand-primary)]/50 dark:bg-[var(--theme-tint)]/30">
                  <p className="font-medium text-[var(--theme-ink)] dark:text-[var(--theme-ink)]">
                    {t("projectCommercials.hoursForecastCardMonetaryFxTitle")}
                  </p>
                  <p className="mt-1 tabular-nums font-semibold text-[var(--theme-ink)] dark:text-[var(--theme-ink)]">
                    {formatCurrencyRegional(
                      regionalSettings,
                      Number(m.fx_layer.total_converted_foreign_to_primary_minor),
                      m.primary_currency_code
                    )}
                  </p>
                  <p className="mt-1 text-[var(--shell-text-secondary)]">
                    {t("projectCommercials.hoursForecastCardMonetaryFxCounts", {
                      converted: String(m.fx_layer.converted_foreign_cell_count),
                      missing: String(m.fx_layer.fx_unavailable_foreign_cell_count),
                      date: m.fx_layer.valuation_as_of,
                    })}
                  </p>
                </div>
              ) : null}
              <p className="mt-2 text-xs text-[var(--shell-text-secondary)]">{t("projectCommercials.hoursForecastCardMonetaryFootnote")}</p>
              <p className="mt-2 text-xs text-[var(--shell-text-secondary)]">{t("projectCommercials.hoursForecastCardMonetaryMultiCurrencyNote")}</p>
            </div>
          ) : null}
        </>
      )}

      <p className="mt-3 text-xs text-[var(--shell-text-secondary)]">{t("projectCommercials.hoursForecastCardSeparationNote")}</p>
      <p className="mt-2 text-xs text-[var(--shell-text-secondary)]">{t("projectCommercials.hoursForecastCardMonetizationBoundary")}</p>

      <p className="mt-4">
        <Link href={budgetForecastHref} className={projectHubNavLinkClass}>
          {t("projectCommercials.hoursForecastCardCta")}
        </Link>
      </p>
    </section>
  );
}
