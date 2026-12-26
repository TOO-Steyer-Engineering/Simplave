import { listIso4217CurrencyCodes } from "@/lib/i18n/currency-codes";

type EnsureResult = { ok: true } | { ok: false; error: string };

function currencyMeta(code: string): { name: string; symbol: string; minorUnit: number } {
  let name = code;
  let symbol = code;
  try {
    const dn = new Intl.DisplayNames(["en"], { type: "currency" });
    const localized = dn.of(code);
    if (localized && localized !== code) name = localized;
  } catch {
    /* Intl optional */
  }
  try {
    const parts = new Intl.NumberFormat("en", {
      style: "currency",
      currency: code,
      currencyDisplay: "narrowSymbol",
    }).formatToParts(1);
    const narrow = parts.find((p) => p.type === "currency")?.value?.trim();
    if (narrow && narrow !== code) symbol = narrow;
  } catch {
    /* Intl optional */
  }

  const zeroMinor = new Set([
    "BIF", "CLP", "DJF", "GNF", "ISK", "JPY", "KMF", "KRW", "PYG", "RWF", "UGX", "UYI", "VND",
    "VUV", "XAF", "XOF", "XPF",
  ]);
  const threeMinor = new Set(["BHD", "IQD", "JOD", "KWD", "LYD", "OMR", "TND"]);
  const minorUnit = zeroMinor.has(code) ? 0 : threeMinor.has(code) ? 3 : 2;

  return { name, symbol, minorUnit };
}

/**
 * Stellt sicher, dass ein ISO-4217-Code in core.currencies existiert (FK tenants.default_currency_code).
 * Legt fehlende Codes per Service-Role an — z. B. wenn Migrationen noch nicht gelaufen sind.
 */
export async function ensureCurrencyInCatalog(
  supabase: Awaited<ReturnType<typeof import("@/lib/database/server").createClient>>,
  code: string,
): Promise<EnsureResult> {
  const normalized = code.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(normalized)) {
    return { ok: false, error: "invalid currency code" };
  }

  const known = new Set(listIso4217CurrencyCodes());
  if (!known.has(normalized)) {
    return { ok: false, error: `unsupported currency: ${normalized}` };
  }

  const { data: existing } = await supabase
    .schema("core")
    .from("currencies")
    .select("code")
    .eq("code", normalized)
    .maybeSingle();
  if (existing?.code) return { ok: true };

  const { createServiceRoleClient } = await import("@/lib/database/server");
  const service = await createServiceRoleClient();
  if (!service) return { ok: false, error: "service role unavailable" };

  const meta = currencyMeta(normalized);
  const { error } = await service.schema("core").from("currencies").upsert(
    {
      code: normalized,
      name: meta.name,
      symbol: meta.symbol,
      minor_unit: meta.minorUnit,
    },
    { onConflict: "code" },
  );
  if (error) return { ok: false, error: error.message };

  return { ok: true };
}
