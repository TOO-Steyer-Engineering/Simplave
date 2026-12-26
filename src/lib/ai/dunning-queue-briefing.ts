/**
 * Mahn-Warteschlange: Aggregation und Briefing-Text für Atlas (Chat).
 * Reine Logik testbar ohne DB; server-Wrapper in dunning-queue-briefing.server.ts.
 */

import type { OpenItemRow } from "@/lib/finance/open-items-service";
import {
  priorityBandForRow,
  type PriorityBand,
} from "@/lib/finance/receivables-priority";

const PRIORITY_RANK: Record<PriorityBand, number> = { high: 0, medium: 1, low: 2 };

export type DunningQueueCustomerRow = {
  customerId: string;
  customerName: string;
  maxDaysOverdue: number;
  invoiceCount: number;
  sumOpenCents: number;
  currencyCode: string;
  priorityBand: PriorityBand;
  sentDunningCount: number;
  maxSentDunningLevel: number;
  suggestedNextLevel: number;
  invoiceNumbers: string[];
};

function worstPriorityBand(bands: PriorityBand[]): PriorityBand {
  if (bands.some((b) => b === "high")) return "high";
  if (bands.some((b) => b === "medium")) return "medium";
  return "low";
}

function formatMoneyCents(cents: number, currency: string): string {
  return `${(cents / 100).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

const PRIORITY_LABEL: Record<PriorityBand, string> = {
  high: "hoch",
  medium: "mittel",
  low: "niedrig",
};

const LEVEL_LABEL: Record<number, string> = {
  1: "Zahlungserinnerung",
  2: "Mahnung",
  3: "letzte Mahnung",
};

/**
 * Nächste Mahnstufe aus den bereits versendeten Stufen.
 *
 * Bewusst als eigene Funktion: der Rechnungs-Mail-Pfad braucht dieselbe
 * Berechnung wie die Mahn-Warteschlange. Zwei Kopien der Formel wären eine
 * Quelle stiller Abweichungen.
 */
export function nextDunningLevel(sentLevels: number[]): number {
  const maxSent = sentLevels.length > 0 ? Math.max(...sentLevels) : 0;
  return Math.min(3, Math.max(1, maxSent + 1));
}

export type DunningLevelAvailability = {
  level: number;
  customerCount: number;
};

/** Welche Mahnstufen aktuell mindestens einen Kunden haben. */
export function summarizeDunningLevelAvailability(
  rows: readonly { suggestedNextLevel: number }[],
): DunningLevelAvailability[] {
  const counts = new Map<number, number>();
  for (const row of rows) {
    const level = row.suggestedNextLevel;
    if (level < 1 || level > 3) continue;
    counts.set(level, (counts.get(level) ?? 0) + 1);
  }
  return [1, 2, 3]
    .filter((level) => (counts.get(level) ?? 0) > 0)
    .map((level) => ({ level, customerCount: counts.get(level)! }));
}

export function aggregateDunningQueueByCustomer(
  items: OpenItemRow[],
  sentLevelsByCustomerId: Map<string, number[]> = new Map(),
): DunningQueueCustomerRow[] {
  const byCustomer = new Map<string, OpenItemRow[]>();
  for (const item of items) {
    const list = byCustomer.get(item.customer_id) ?? [];
    list.push(item);
    byCustomer.set(item.customer_id, list);
  }

  const rows: DunningQueueCustomerRow[] = [];
  for (const [customerId, customerItems] of byCustomer) {
    const currencyCode = customerItems[0]?.currency_code ?? "EUR";
    const mixedCurrency = customerItems.some((i) => i.currency_code !== currencyCode);
    const sumOpenCents = customerItems.reduce((s, i) => s + i.open_amount_cents, 0);
    const maxDaysOverdue = Math.max(...customerItems.map((i) => i.days_overdue), 0);
    const bands = customerItems.map((i) => priorityBandForRow(i));
    const sentLevels = sentLevelsByCustomerId.get(customerId) ?? [];
    const sentDunningCount = sentLevels.length;
    const maxSentDunningLevel = sentLevels.length > 0 ? Math.max(...sentLevels) : 0;
    const suggestedNextLevel = nextDunningLevel(sentLevels);

    rows.push({
      customerId,
      customerName: customerItems.find((i) => i.customer_name)?.customer_name ?? "Unbekannter Kunde",
      maxDaysOverdue,
      invoiceCount: customerItems.length,
      sumOpenCents: mixedCurrency ? sumOpenCents : sumOpenCents,
      currencyCode: mixedCurrency ? "MIX" : currencyCode,
      priorityBand: worstPriorityBand(bands),
      sentDunningCount,
      maxSentDunningLevel,
      suggestedNextLevel,
      invoiceNumbers: customerItems
        .map((i) => i.invoice_number)
        .filter((n): n is string => Boolean(n))
        .slice(0, 5),
    });
  }

  rows.sort((a, b) => {
    const pr = PRIORITY_RANK[a.priorityBand] - PRIORITY_RANK[b.priorityBand];
    if (pr !== 0) return pr;
    if (b.maxDaysOverdue !== a.maxDaysOverdue) return b.maxDaysOverdue - a.maxDaysOverdue;
    return b.sumOpenCents - a.sumOpenCents;
  });

  return rows;
}

export function formatDunningQueueBriefing(
  rows: DunningQueueCustomerRow[],
  asOf: string,
): string {
  if (rows.length === 0) {
    return [
      `Stand: ${asOf}`,
      "",
      "Aktuell gibt es **keine mahnfähigen offenen Posten** in Ihrem Mandanten.",
      "Alle Rechnungen sind entweder bezahlt, noch nicht fällig oder erfüllen die Mahnkriterien nicht.",
    ].join("\n");
  }

  const top = rows[0]!;
  const lines = rows.slice(0, 8).map((row, idx) => {
    const amount =
      row.currencyCode === "MIX"
        ? "gemischte Währungen"
        : formatMoneyCents(row.sumOpenCents, row.currencyCode);
    const overdue =
      row.maxDaysOverdue > 0 ? `, ${row.maxDaysOverdue} Tage überfällig` : ", noch nicht überfällig";
    const history =
      row.sentDunningCount > 0
        ? `Bereits versendet: ${row.sentDunningCount} Mahnung(en), höchste Stufe ${row.maxSentDunningLevel}`
        : "Noch keine Mahnung versendet";
    const next = `Nächster Schritt: Stufe ${row.suggestedNextLevel} (${LEVEL_LABEL[row.suggestedNextLevel] ?? "Mahnung"})`;
    const invoices =
      row.invoiceNumbers.length > 0 ? `Rechnungen: ${row.invoiceNumbers.join(", ")}` : "";
    return [
      `${idx + 1}. **${row.customerName}** — Priorität ${PRIORITY_LABEL[row.priorityBand]}${overdue}`,
      `   ${row.invoiceCount} Rechnung(en), offen ${amount}`,
      `   ${history} → ${next}`,
      invoices ? `   ${invoices}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  });

  const topAmount =
    top.currencyCode === "MIX"
      ? "offene Beträge in mehreren Währungen"
      : formatMoneyCents(top.sumOpenCents, top.currencyCode);

  return [
    `Stand: ${asOf}`,
    "",
    `**${rows.length} Kunde(n)** mit mahnfähigen offenen Posten.`,
    "",
    `**Höchste Priorität:** ${top.customerName} — ${top.maxDaysOverdue} Tage überfällig, ${topAmount}.`,
    top.sentDunningCount >= 2
      ? `Der Kunde hat bereits **${top.sentDunningCount} Mahnungen** erhalten (Stufe bis ${top.maxSentDunningLevel}). Die nächste wäre **Stufe ${top.suggestedNextLevel}** — die letzte Mahnstufe vor weiteren rechtlichen Schritten.`
      : top.sentDunningCount === 1
        ? `Es wurde bereits **eine Mahnung** (Stufe ${top.maxSentDunningLevel}) versendet. Als Nächstes bietet sich **Stufe ${top.suggestedNextLevel}** an.`
        : `Für diesen Kunden wurde noch **keine Mahnung** versendet — Start mit **Stufe ${top.suggestedNextLevel}** (${LEVEL_LABEL[top.suggestedNextLevel]}).`,
    "",
    "Soll ich für **" + top.customerName + "** eine Mahnung Stufe " + top.suggestedNextLevel + " verfassen und die E-Mail vorbereiten? Schreiben Sie einfach „Ja“ oder „Mahnung für " + top.customerName + "“.",
    "",
    "---",
    "",
    "Vollständige Warteschlange (nach Priorität):",
    "",
    ...lines,
  ].join("\n");
}

/** Kompakter Datenkontext-Block für das LLM (chat-context.ts). */
export function formatDunningQueueContextBlock(
  rows: DunningQueueCustomerRow[],
  asOf: string,
): string {
  if (rows.length === 0) {
    return "MAHN-WARTESCHLANGE: keine mahnfähigen offenen Posten.";
  }
  const lines = rows.slice(0, 10).map((row, idx) => {
    const amount =
      row.currencyCode === "MIX"
        ? "MIX"
        : formatMoneyCents(row.sumOpenCents, row.currencyCode);
    return `${idx + 1}. ${row.customerName} | Priorität ${PRIORITY_LABEL[row.priorityBand]} | ${row.maxDaysOverdue}d überfällig | offen ${amount} | ${row.invoiceCount} RE | versendete Mahnungen: ${row.sentDunningCount} (max Stufe ${row.maxSentDunningLevel}) | nächste Stufe: ${row.suggestedNextLevel} | RE: ${row.invoiceNumbers.join(", ") || "—"}`;
  });
  return [`MAHN-WARTESCHLANGE (Stand ${asOf}, ${rows.length} Kunden):`, ...lines].join("\n\n");
}
