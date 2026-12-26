import { describe, expect, it } from "vitest";
import {
  computeMissingFields,
  detectDocumentIntent,
  mergeSlots,
  normalizeLineItems,
  parseRelativeDate,
} from "@/lib/ai/document-task-schemas";
import { buildDocumentPreview } from "@/lib/ai/document-task-preview";
import { extractDocumentCustomerName, extractSlotsHeuristic } from "@/lib/ai/prompts/document-task";

describe("document-task-schemas", () => {
  it("detects offer intent from German message", () => {
    expect(detectDocumentIntent("Erstelle ein Angebot für Müller GmbH")).toBe("offer");
    expect(detectDocumentIntent("Bitte Rechnung für Kunde X")).toBe("invoice");
    expect(detectDocumentIntent("Wie ist das Wetter?")).toBeNull();
  });

  it("does not treat status queries as document create", () => {
    expect(detectDocumentIntent("offene mahnungen oder rechnungen")).toBeNull();
    expect(
      detectDocumentIntent("ich möchte wissen ob mahnungen oder rechnungen ausstehend sind"),
    ).toBeNull();
    expect(detectDocumentIntent("welche offenen rechnungen haben wir")).toBeNull();
  });

  it("merges line items and normalizes tax percent to bps", () => {
    const merged = mergeSlots({}, {
      line_items: [{ description: "Beratung", quantity: 2, unit_price_net: 100, tax_rate_bps: 19 }],
    });
    expect(merged.line_items?.[0]?.tax_rate_bps).toBe(1900);
  });

  it("computes missing fields until customer is resolved", () => {
    const missing = computeMissingFields(
      "offer",
      { customer_name: "Müller", line_items: [{ description: "A", quantity: 1, unit_price_net: 10, tax_rate_bps: 1900 }] },
      {},
    );
    expect(missing).toContain("customer");
    expect(missing).toContain("valid_until");
  });

  it("parses relative valid_until dates", () => {
    const base = new Date("2026-07-21T12:00:00Z");
    expect(parseRelativeDate("30 Tage", base)).toBe("2026-08-20");
  });

  it("normalizes line items from loose input", () => {
    const items = normalizeLineItems([
      { description: "Setup", quantity: "1", unit_price_net: "500", tax_rate: 19 },
    ]);
    expect(items).toHaveLength(1);
    expect(items[0]?.unit_price_net).toBe(500);
  });
});

describe("document-task customer extraction", () => {
  it("extracts company name after 'für Kunde'", () => {
    const message =
      "Erstelle ein Angebot für Kunde Logistikzentrum Nord GmbH & Co. KG";
    expect(extractDocumentCustomerName(message)).toBe(
      "Logistikzentrum Nord GmbH & Co. KG",
    );
    expect(extractSlotsHeuristic(message).customer_name).toBe(
      "Logistikzentrum Nord GmbH & Co. KG",
    );
  });

  it("extracts customer name without 'Kunde' prefix", () => {
    expect(extractDocumentCustomerName("Erstelle ein Angebot für Müller GmbH")).toBe(
      "Müller GmbH",
    );
  });

  it("does not treat 'Kunde' alone as customer name", () => {
    expect(extractDocumentCustomerName("Angebot für Kunde erstellen")).toBeUndefined();
  });
});

describe("document-task-preview", () => {
  it("builds preview totals from line items", () => {
    const preview = buildDocumentPreview({
      taskType: "offer",
      slots: {
        line_items: [{ description: "Tagessatz", quantity: 3, unit_price_net: 1200, tax_rate_bps: 1900 }],
      },
      resolved: { customer_id: "c1", customer_name: "Müller GmbH" },
    });
    expect(preview.customerName).toBe("Müller GmbH");
    expect(preview.totalNet).toBe(3600);
    expect(preview.totalTax).toBe(684);
    expect(preview.totalGross).toBe(4284);
  });
});
