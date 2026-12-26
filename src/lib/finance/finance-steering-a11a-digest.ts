/**
 * A11a — Digest grouping and dedupe rules (pure). Same canonical rule/context keys as A10 payload.
 */

import type { FinanceSteeringExternalEmailFrequency } from "./finance-steering-a11a-channel-contract";

export type FinanceSteeringDigestItemV1 = {
  readonly v: 1;
  readonly ruleId: string;
  readonly contextKey: string;
  readonly titleLine: string;
  readonly bodyLine: string;
  readonly link: string | null;
};

export function financeSteeringDigestPeriodKeyDaily(nowMs: number): string {
  const d = new Date(nowMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** ISO week key e.g. 2026-W15 (UTC). */
export function financeSteeringDigestPeriodKeyWeekly(nowMs: number): string {
  const d = new Date(nowMs);
  const dayNr = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dayNr + 3);
  const firstThursday = d.getTime();
  d.setUTCMonth(0, 1);
  if (d.getUTCDay() !== 4) {
    d.setUTCMonth(0, 1 + ((4 - d.getUTCDay() + 7) % 7));
  }
  const week = 1 + Math.ceil((firstThursday - d.getTime()) / 604800000);
  const wy = new Date(firstThursday).getUTCFullYear();
  return `${wy}-W${String(week).padStart(2, "0")}`;
}

export function financeSteeringDigestItemDedupeKey(item: Pick<FinanceSteeringDigestItemV1, "ruleId" | "contextKey">): string {
  return `${item.ruleId}\u0000${item.contextKey}`;
}

/**
 * Merge items, keeping first occurrence per ruleId+contextKey, then cap to maxItems (stable order).
 */
export function financeSteeringMergeDigestItemsDeduped(
  existing: readonly FinanceSteeringDigestItemV1[],
  incoming: readonly FinanceSteeringDigestItemV1[],
  maxItems: number
): FinanceSteeringDigestItemV1[] {
  const seen = new Set<string>();
  const out: FinanceSteeringDigestItemV1[] = [];
  for (const it of [...existing, ...incoming]) {
    const k = financeSteeringDigestItemDedupeKey(it);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(it);
    if (out.length >= maxItems) break;
  }
  return out;
}

/** Group digest lines for plain-text email body (traceable, no second KPI truth). */
export function financeSteeringFormatDigestPlainText(items: readonly FinanceSteeringDigestItemV1[]): string {
  return items
    .map((it, i) => {
      const link = it.link ? `\n${it.link}` : "";
      return `${i + 1}. [${it.ruleId}] ${it.titleLine}\n${it.bodyLine}${link}`;
    })
    .join("\n\n---\n\n");
}

/** A12a — `period_key` shape (daily `YYYY-MM-DD` vs weekly `YYYY-Www`) vs user digest frequency. */
export function financeSteeringA12aDigestFrequencyMatchesPeriodKey(
  periodKey: string,
  frequency: FinanceSteeringExternalEmailFrequency
): boolean {
  if (frequency !== "digest_daily" && frequency !== "digest_weekly") return false;
  const weekly = periodKey.includes("-W");
  return weekly ? frequency === "digest_weekly" : frequency === "digest_daily";
}
