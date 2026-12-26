/**
 * Teil-Auftragsbestätigungen: Ein Angebot wird in mehreren Kundenbestellungen beauftragt.
 * Reine Rechenlogik (ohne Datenbank): was ist je Angebotsposition schon bestätigt, was ist offen,
 * und welche Zeilen kommen in eine neue Auftragsbestätigung.
 */

export type OfferSplitLine = {
  id: string;
  position: number;
  lineType: "item" | "heading" | "text" | "spacer" | "subtotal";
  title: string;
  quantity: number;
  unit: string | null;
  unitPriceMinor: number;
  totalNetMinor: number;
  taxRateBps: number;
};

export type OfferSplitAllocation = {
  offerItemId: string;
  orderId: string;
  orderNumber: string;
  quantity: number;
};

export type OfferSplitRow = OfferSplitLine & {
  confirmed: number;
  remaining: number;
  /** ABs, in denen die Position (ganz oder teilweise) steckt. */
  orders: { orderId: string; orderNumber: string; quantity: number }[];
};

const EPS = 1e-6;

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function summarizeOfferSplit(lines: readonly OfferSplitLine[], allocations: readonly OfferSplitAllocation[]): OfferSplitRow[] {
  return [...lines]
    .sort((a, b) => a.position - b.position)
    .map((line) => {
      const orders = allocations
        .filter((a) => a.offerItemId === line.id)
        .map(({ orderId, orderNumber, quantity }) => ({ orderId, orderNumber, quantity }));
      const confirmed = round3(orders.reduce((sum, o) => sum + o.quantity, 0));
      const remaining = line.lineType === "item" ? Math.max(0, round3(line.quantity - confirmed)) : 0;
      return { ...line, confirmed, remaining, orders };
    });
}

/** Netto einer (Teil-)Menge, wie ein Positionseditor rechnet. */
export function partialNetMinor(line: Pick<OfferSplitLine, "unitPriceMinor" | "quantity" | "totalNetMinor">, quantity: number): number {
  if (Math.abs(quantity - line.quantity) < EPS) return line.totalNetMinor;
  return Math.round(line.unitPriceMinor * quantity);
}

export function partialTaxMinor(netMinor: number, taxRateBps: number): number {
  return Math.round((netMinor * taxRateBps) / 10_000);
}

export type OfferSplitProgress = {
  offerNetMinor: number;
  confirmedNetMinor: number;
  openNetMinor: number;
  openItemCount: number;
  /** 0–100, gerundet. */
  percent: number;
};

export function offerSplitProgress(rows: readonly OfferSplitRow[]): OfferSplitProgress {
  let offerNet = 0;
  let confirmedNet = 0;
  let openItems = 0;
  for (const row of rows) {
    if (row.lineType !== "item") continue;
    offerNet += row.totalNetMinor;
    confirmedNet += Math.min(row.totalNetMinor, partialNetMinor(row, row.confirmed));
    if (row.remaining > EPS) openItems += 1;
  }
  const openNet = Math.max(0, offerNet - confirmedNet);
  return {
    offerNetMinor: offerNet,
    confirmedNetMinor: confirmedNet,
    openNetMinor: openNet,
    openItemCount: openItems,
    percent: offerNet > 0 ? Math.round((confirmedNet / offerNet) * 100) : 0,
  };
}

export type OfferSplitSelection = Record<string, number>;

export type PlannedOrderLine = {
  source: OfferSplitLine;
  quantity: number;
  netMinor: number;
  taxMinor: number;
};

export type PlanResult =
  | { ok: true; lines: PlannedOrderLine[]; netMinor: number; itemCount: number }
  | { ok: false; error: "empty" | "too_much"; offerItemId?: string };

/**
 * Zeilen der neuen Auftragsbestätigung in Angebotsreihenfolge: gewählte Positionen mit ihrer Menge,
 * dazu Überschriften, Textzeilen, Leerzeilen und Zwischensummen der Abschnitte, in denen etwas gewählt ist.
 */
export function planOrderFromSelection(rows: readonly OfferSplitRow[], selection: OfferSplitSelection): PlanResult {
  const sorted = [...rows].sort((a, b) => a.position - b.position);
  const sections: OfferSplitRow[][] = [[]];
  for (const row of sorted) {
    if (row.lineType === "heading") sections.push([row]);
    else sections[sections.length - 1].push(row);
  }

  const lines: PlannedOrderLine[] = [];
  let net = 0;
  let items = 0;
  for (const section of sections) {
    const chosen = section.filter((row) => row.lineType === "item" && (selection[row.id] ?? 0) > EPS);
    if (chosen.length === 0) continue;
    for (const row of section) {
      if (row.lineType === "item") {
        const quantity = round3(selection[row.id] ?? 0);
        if (quantity <= EPS) continue;
        if (quantity > row.remaining + EPS) return { ok: false, error: "too_much", offerItemId: row.id };
        const netMinor = partialNetMinor(row, quantity);
        lines.push({ source: row, quantity, netMinor, taxMinor: partialTaxMinor(netMinor, row.taxRateBps) });
        net += netMinor;
        items += 1;
      } else {
        lines.push({ source: row, quantity: row.quantity, netMinor: 0, taxMinor: 0 });
      }
    }
  }
  if (items === 0) return { ok: false, error: "empty" };
  return { ok: true, lines, netMinor: net, itemCount: items };
}
