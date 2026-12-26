import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

export const dynamic = "force-dynamic";

/**
 * Post-Closure 11a (XRM-11A-01): Alias `/dashboard/finance/receivables-analytics`
 * → kanonische Receivables-Analytics unter `Routes.finance.receivablesAnalytics` (Finance+).
 */
export default async function FinanceReceivablesAnalyticsAliasPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string" && v) qs.set(k, v);
    else if (Array.isArray(v) && v[0]) qs.set(k, String(v[0]));
  }
  const q = qs.toString();
  redirect(q ? `${Routes.finance.receivablesAnalytics}?${q}` : Routes.finance.receivablesAnalytics);
}
