import Link from "next/link";
import { ProjectFinanceInvoicesBrowseTable } from "@/components/projects/ProjectFinanceInvoicesBrowseTable";
import { getServerTranslator } from "@/i18n/server";
import { financeHubNavLinkClass } from "@/lib/finance/finance-hub-nav";
import { buildFinanceInvoicesPendingApprovalListHref } from "@/lib/finance/finance-invoices-list-project-filter";
import type { ProjectFinanceReadModel } from "@/lib/projects/project-finance-read-model";
import type { ProjectHoursForecastCommercialsSnapshot } from "@/lib/projects/project-hours-forecast-commercials-read-model";
import { formatCurrencyRegional, type EffectiveRegionalSettings } from "@/lib/regional";

type Props = {
  model: ProjectFinanceReadModel;
  regionalSettings: EffectiveRegionalSettings;
  hoursForecastSnapshot?: ProjectHoursForecastCommercialsSnapshot | null;
};

function fmtCents(rs: EffectiveRegionalSettings, cents: number, currency: string): string {
  return formatCurrencyRegional(rs, cents, currency);
}

export async function ProjectFinanceTrackingOverview({
  model,
  regionalSettings,
  hoursForecastSnapshot = null,
}: Props) {
  const { t } = await getServerTranslator();
  const { kpis, invoices, project_member_count } = model;
  const primaryCurrency = invoices[0]?.currency_code ?? regionalSettings.defaultCurrencyCode;
  const hm = hoursForecastSnapshot?.load_error == null ? hoursForecastSnapshot?.hours_monetary_forecast : null;

  return (
    <div className="space-y-8">
      <section className="space-y-2" aria-labelledby="pf-finance-heading">
        <h2 id="pf-finance-heading" className="text-lg font-semibold">
          {t("projectFinanceTracking.sectionTitle")}
        </h2>
        <p className="text-sm ui-text-secondary">{t("projectFinanceTracking.sectionIntro")}</p>
        <p className="mt-2 border-l-2 border-[var(--shell-border-strong)] pl-3 text-sm ui-text-secondary">
          {t("projectFinanceTracking.sectionLayoutNote")}
        </p>
      </section>

      <section className="ui-section overflow-hidden p-0" aria-labelledby="pf-invoice-strand-heading">
        <div className="ui-panel-header">
          <h3 id="pf-invoice-strand-heading" className="text-sm font-semibold ui-text-strong">
            {t("projectFinanceTracking.invoiceStrandPanelTitle")}
          </h3>
          <p className="mt-1 text-xs leading-relaxed ui-text-secondary">
            {t("projectFinanceTracking.invoiceStrandPanelIntro")}
          </p>
        </div>
        <div className="space-y-3 p-4">
        <h3 className="text-sm font-medium ui-text-strong">{t("projectFinanceTracking.kpis.title")}</h3>
        {invoices.length === 0 ? (
          <p className="ui-callout-inset">
            {t("projectFinanceTracking.kpis.displayCurrencyWhenNoInvoices", { code: primaryCurrency })}
          </p>
        ) : null}
        {kpis.approval_pending_count > 0 ? (
          <div className="ui-hint ui-hint-warning text-sm" role="status" aria-live="polite">
            <p className="font-medium">
              {t("projectFinanceTracking.pendingApprovalBanner.title", { count: kpis.approval_pending_count })}
            </p>
            <p className="mt-1 text-xs leading-relaxed">{t("projectFinanceTracking.pendingApprovalBanner.body")}</p>
            <p className="mt-2">
              <Link
                href={buildFinanceInvoicesPendingApprovalListHref(model.project_id)}
                className={financeHubNavLinkClass}
              >
                {t("projectFinanceTracking.pendingApprovalBanner.ctaOpenFinanceList")}
              </Link>
            </p>
          </div>
        ) : null}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
          <div className="ui-stat-card">
            <div className="ui-stat-card-label">{t("projectFinanceTracking.kpis.invoiceCount")}</div>
            <div className="ui-stat-card-value text-lg">{kpis.invoice_count}</div>
          </div>
          <div className="ui-stat-card">
            <div className="ui-stat-card-label">{t("projectFinanceTracking.kpis.openReceivables")}</div>
            <div className="ui-stat-card-value text-lg">
              {fmtCents(regionalSettings, kpis.sum_cents_open_receivables, primaryCurrency)}
            </div>
            <p className="ui-text-muted mt-1 text-xs">{t("projectFinanceTracking.kpis.openReceivablesHint")}</p>
          </div>
          <div className="ui-stat-card">
            <div className="ui-stat-card-label">{t("projectFinanceTracking.kpis.paidTotal")}</div>
            <div className="ui-stat-card-value text-lg">
              {fmtCents(regionalSettings, kpis.sum_cents_paid, primaryCurrency)}
            </div>
          </div>
          <div className="ui-stat-card">
            <div className="ui-stat-card-label">{t("projectFinanceTracking.kpis.draftTotal")}</div>
            <div className="ui-stat-card-value text-lg">
              {fmtCents(regionalSettings, kpis.sum_cents_draft, primaryCurrency)}
            </div>
          </div>
          <div className={kpis.approval_pending_count > 0 ? "ui-hint ui-hint-warning rounded-lg p-3" : "ui-stat-card"}>
            <div className="ui-stat-card-label">{t("projectFinanceTracking.kpis.approvalPending")}</div>
            <div className="ui-stat-card-value text-lg">{kpis.approval_pending_count}</div>
            {kpis.approval_pending_count > 0 ? (
              <p className="mt-2">
                <Link href={buildFinanceInvoicesPendingApprovalListHref(model.project_id)} className={financeHubNavLinkClass}>
                  {t("projectFinanceTracking.pendingApprovalBanner.ctaOpenFinanceListShort")}
                </Link>
              </p>
            ) : null}
          </div>
          <div className="ui-stat-card">
            <div className="ui-stat-card-label">{t("projectFinanceTracking.kpis.approvalApproved")}</div>
            <div className="ui-stat-card-value text-lg">{kpis.approval_approved_count}</div>
          </div>
          <div className="ui-stat-card">
            <div className="ui-stat-card-label">{t("projectFinanceTracking.kpis.approvalRejected")}</div>
            <div className="ui-stat-card-value text-lg">{kpis.approval_rejected_count}</div>
          </div>
        </div>
        </div>
      </section>

      <section className="space-y-4" aria-labelledby="pf-invoices-heading">
        <div>
          <h3 id="pf-invoices-heading" className="text-sm font-medium">
            {t("projectFinanceTracking.invoices.title")}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">{t("projectFinanceTracking.invoices.hint")}</p>
        </div>
        <ProjectFinanceInvoicesBrowseTable invoices={invoices} regionalSettings={regionalSettings} />
      </section>

      {hm != null ? (
        <section className="ui-callout ui-callout-teal" aria-labelledby="pf-hours-monetary-heading">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="ui-strand-badge">{t("projectFinanceTracking.hoursMonetaryStrandBadge")}</span>
            <p className="text-xs ui-text-secondary">{t("projectFinanceTracking.hoursMonetaryStrandStrapline")}</p>
          </div>
          <h3 id="pf-hours-monetary-heading" className="text-sm font-semibold ui-text-strong">
            {t("projectFinanceTracking.hoursMonetaryLineTitle")}
          </h3>
          <p className="mt-1 text-xs ui-text-secondary">{t("projectFinanceTracking.hoursMonetaryLineIntro")}</p>
          <p className="mt-2 text-lg font-semibold tabular-nums ui-text-strong">
            {fmtCents(regionalSettings, Number(hm.total_monetized_minor), hm.primary_currency_code)}
          </p>
          <dl className="mt-2 grid grid-cols-1 gap-1 text-xs ui-text-secondary sm:grid-cols-2">
            <div className="flex justify-between gap-2">
              <dt>{t("projectFinanceTracking.hoursMonetaryMonetizedCells")}</dt>
              <dd className="tabular-nums font-medium ui-text-strong">{hm.monetized_cell_count}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>{t("projectFinanceTracking.hoursMonetaryUncoveredCells")}</dt>
              <dd className="tabular-nums font-medium ui-text-strong">{hm.monetary_uncovered_cell_count}</dd>
            </div>
          </dl>
          {hm.fx_layer.converted_foreign_cell_count > 0 || hm.fx_layer.fx_unavailable_foreign_cell_count > 0 ? (
            <div className="ui-callout-inset mt-3">
              <p className="font-medium ui-text-strong">{t("projectFinanceTracking.hoursMonetaryFxTitle")}</p>
              <p className="mt-1 tabular-nums font-semibold ui-text-strong">
                {fmtCents(regionalSettings, Number(hm.fx_layer.total_converted_foreign_to_primary_minor), hm.primary_currency_code)}
              </p>
              <p className="mt-1 ui-text-secondary">
                {t("projectFinanceTracking.hoursMonetaryFxCounts", {
                  converted: String(hm.fx_layer.converted_foreign_cell_count),
                  missing: String(hm.fx_layer.fx_unavailable_foreign_cell_count),
                  date: hm.fx_layer.valuation_as_of,
                })}
              </p>
            </div>
          ) : null}
          <p className="mt-2 text-xs ui-text-secondary">{t("projectFinanceTracking.hoursMonetaryLineFootnote")}</p>
          <p className="mt-2 text-xs ui-text-secondary">{t("projectFinanceTracking.hoursMonetaryCurrencyContractLine")}</p>
        </section>
      ) : null}

      <section className="ui-callout ui-callout-amber ui-callout-dashed space-y-2">
        <h3 className="text-sm font-medium ui-text-strong">{t("projectFinanceTracking.foundation.costForecast.title")}</h3>
        <p className="text-sm ui-text-secondary">{t("projectFinanceTracking.foundation.costForecast.body")}</p>
        {typeof project_member_count === "number" ? (
          <p className="text-xs ui-text-muted">
            {t("projectFinanceTracking.foundation.memberCount", { count: project_member_count })}
          </p>
        ) : null}
      </section>

      <section className="ui-section p-4 space-y-2">
        <h3 className="text-sm font-medium">{t("projectFinanceTracking.foundation.outgoing.title")}</h3>
        <p className="text-sm text-[var(--shell-text-secondary)]">{t("projectFinanceTracking.foundation.outgoing.placeholder")}</p>
      </section>

      <section className="ui-section p-4 space-y-2">
        <h3 className="text-sm font-medium">{t("projectFinanceTracking.foundation.employeePayroll.title")}</h3>
        <p className="text-sm text-[var(--shell-text-secondary)]">{t("projectFinanceTracking.foundation.employeePayroll.deferred")}</p>
      </section>

      <p className="text-xs text-[var(--shell-text-muted)]">{t("projectFinanceTracking.footerContext")}</p>
    </div>
  );
}
