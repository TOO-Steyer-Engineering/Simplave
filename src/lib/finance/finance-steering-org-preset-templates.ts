/**
 * A6 — Curated organizational preset templates (code-shipped). Installed per tenant by finance.manage;
 * stored rows live in finance_steering_org_presets. Queries must satisfy A4 contract checks.
 */

import type { FinanceSteeringSingleViewQuery } from "./finance-steering-single-view-query";
import { normalizeFinanceSteeringSingleViewQuery } from "./finance-steering-single-view-query";
import { steeringRangeFromPreset } from "./finance-steering";
import { financeSteeringPresetQueryIsAllowedAtContractLevel } from "./finance-steering-saved-view-presets";

export type FinanceSteeringOrgPresetScope = "tenant" | "team";

export type FinanceSteeringOrgPresetTemplateDefinition = {
  /** Stable id for idempotent install skips */
  templateId: string;
  scope: FinanceSteeringOrgPresetScope;
  /** Stored preset name (unique per tenant+scope among active rows) */
  name: string;
  query: FinanceSteeringSingleViewQuery;
};

function baseFromPreset(preset: "30d" | "90d"): Pick<FinanceSteeringSingleViewQuery, "dateFrom" | "dateTo" | "preset"> {
  const r = steeringRangeFromPreset(preset);
  return { dateFrom: r.from, dateTo: r.to, preset };
}

export const FINANCE_STEERING_ORG_PRESET_TEMPLATES: readonly FinanceSteeringOrgPresetTemplateDefinition[] = [
  {
    templateId: "a6_tenant_cash_in_vs_outflow_30d",
    scope: "tenant",
    name: "A6 — Cash-in vs outflow (30d, tenant display)",
    query: normalizeFinanceSteeringSingleViewQuery({
      ...baseFromPreset("30d"),
      granularity: "month",
      primaryMetric: "cash_in",
      secondaryMetric: "cash_out_executed",
      compareMode: "metric_vs_metric",
      compareReference: "global",
      displayCurrencyMode: "tenant_default",
    }),
  },
  {
    templateId: "a6_team_open_receivables_90d",
    scope: "team",
    name: "A6 — Open receivables focus (90d)",
    query: normalizeFinanceSteeringSingleViewQuery({
      ...baseFromPreset("90d"),
      granularity: "month",
      primaryMetric: "cash_in",
      secondaryMetric: "none",
      compareMode: "none",
      compareReference: "global",
      displayCurrencyMode: "tenant_default",
      status: "open",
    }),
  },
  {
    templateId: "a6_tenant_ytd_tenant_currency",
    scope: "tenant",
    name: "A6 — YTD cash-in (monthly, tenant display)",
    query: normalizeFinanceSteeringSingleViewQuery({
      ...(() => {
        const r = steeringRangeFromPreset("ytd");
        return { dateFrom: r.from, dateTo: r.to, preset: "ytd" as const };
      })(),
      granularity: "month",
      primaryMetric: "cash_in",
      secondaryMetric: "none",
      compareMode: "none",
      compareReference: "global",
      displayCurrencyMode: "tenant_default",
    }),
  },
];

export function financeSteeringOrgPresetTemplateById(
  templateId: string
): FinanceSteeringOrgPresetTemplateDefinition | undefined {
  return FINANCE_STEERING_ORG_PRESET_TEMPLATES.find((t) => t.templateId === templateId);
}

export function assertOrgPresetTemplatesContractSafe(): void {
  for (const t of FINANCE_STEERING_ORG_PRESET_TEMPLATES) {
    if (!financeSteeringPresetQueryIsAllowedAtContractLevel(t.query)) {
      throw new Error(`Org preset template ${t.templateId} violates A4 contract`);
    }
  }
}
