/**
 * PLCA1 P9 — Explizite Tenant-Wechselkurse für Forecast-Stunden-FX (Tabelle tenant_forecast_exchange_rates).
 *
 * `rate`: TO-Major pro 1 FROM-Major (siehe Migration).
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type TenantForecastExchangeRateRow = {
  id: string;
  tenant_id: string;
  from_currency: string;
  to_currency: string;
  valid_from: string;
  /** Postgres numeric als String */
  rate: string;
  source: string;
};

export async function loadTenantForecastExchangeRates(
  supabase: SupabaseClient,
  tenantId: string
): Promise<{ rows: TenantForecastExchangeRateRow[]; load_error: string | null }> {
  try {
    const res = await supabase
      .from("tenant_forecast_exchange_rates")
      .select("id, tenant_id, from_currency, to_currency, valid_from, rate, source")
      .eq("tenant_id", tenantId)
      .order("from_currency", { ascending: true })
      .order("to_currency", { ascending: true })
      .order("valid_from", { ascending: false });

    if (res.error) {
      return { rows: [], load_error: res.error.message };
    }

    const rows: TenantForecastExchangeRateRow[] = [];
    for (const r of res.data ?? []) {
      rows.push({
        id: String(r.id),
        tenant_id: String(r.tenant_id),
        from_currency: String(r.from_currency).trim().toUpperCase(),
        to_currency: String(r.to_currency).trim().toUpperCase(),
        valid_from: String(r.valid_from),
        rate: String((r as { rate: unknown }).rate),
        source: String((r as { source?: unknown }).source ?? "tenant_manual_entry"),
      });
    }
    return { rows, load_error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { rows: [], load_error: message };
  }
}
