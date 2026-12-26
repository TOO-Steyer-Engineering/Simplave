import { describe, expect, it } from "vitest";

import {
  detectDunningIntent,
  extractCustomerNameFromMessage,
  extractDunningLevel,
} from "../dunning-intent";
import type { OpenItemRow } from "@/lib/finance/open-items-service";
import {
  aggregateDunningQueueByCustomer,
  summarizeDunningLevelAvailability,
  formatDunningQueueBriefing,
} from "../dunning-queue-briefing";

describe("dunning-intent", () => {
  it("detects mahnung create with customer name", () => {
    expect(detectDunningIntent("Schreibe Mahnung für Müller GmbH")).toEqual({
      kind: "create",
      level: undefined,
      customerName: "Müller GmbH",
    });
  });

  it("detects zahlungserinnerung as level 1 create", () => {
    expect(detectDunningIntent("Bitte Zahlungserinnerung an Nordbau")).toEqual({
      kind: "create",
      level: 1,
      customerName: "Nordbau",
    });
  });

  it("detects explicit dunning level create", () => {
    expect(detectDunningIntent("Mahnung Stufe 2 für Test Kunde")).toEqual({
      kind: "create",
      level: 2,
      customerName: "Test Kunde",
    });
    expect(extractDunningLevel("Erstelle 3. Mahnung")).toBe(3);
    expect(extractDunningLevel("Letzte Mahnung für X")).toBe(3);
  });

  it("detects dunning queue query without customer", () => {
    expect(detectDunningIntent("Welche Mahnungen sind offen und haben oberste Priorität?")).toEqual({
      kind: "query",
      level: undefined,
      customerName: undefined,
    });
    expect(detectDunningIntent("Zeig mir die Mahnwarteschlange")).toEqual({
      kind: "query",
      level: undefined,
      customerName: undefined,
    });
  });

  it("returns null for unrelated messages", () => {
    expect(detectDunningIntent("Wie ist das Wetter?")).toBeNull();
    expect(detectDunningIntent("Erstelle ein Angebot für Müller")).toBeNull();
  });

  it("extracts customer names from common patterns", () => {
    expect(extractCustomerNameFromMessage("Mahnung für den Kunden Beispiel AG")).toBe("Beispiel AG");
    expect(extractCustomerNameFromMessage("customer Nordbau Demo")).toBe("Nordbau Demo");
    expect(
      extractCustomerNameFromMessage(
        "Schmidt & Partner Architekten bitte mahnstufe 3 per mail vrbereiten",
      ),
    ).toBe("Schmidt & Partner Architekten");
  });

  it("detects mahnstufe create from customer-first message", () => {
    expect(
      detectDunningIntent("Schmidt & Partner Architekten bitte mahnstufe 3 per mail vrbereiten"),
    ).toEqual({
      kind: "create",
      level: 3,
      customerName: "Schmidt & Partner Architekten",
    });
  });
});

function mockItem(overrides: Partial<OpenItemRow> = {}): OpenItemRow {
  return {
    id: "inv-1",
    invoice_number: "RE-001",
    customer_id: "cust-1",
    customer_name: "Müller GmbH",
    due_date: "2026-05-01",
    total_cents: 100_000,
    open_amount_cents: 100_000,
    currency_code: "EUR",
    is_overdue: true,
    issue_date: "2026-04-01",
    receivables_status: "overdue",
    aging_bucket: "90_plus",
    days_overdue: 47,
    is_dunning_eligible: true,
    ...overrides,
  };
}

describe("dunning-queue-briefing", () => {
  it("sorts customers by priority and overdue days", () => {
    const items = [
      mockItem({ customer_id: "a", customer_name: "Alpha", days_overdue: 10, aging_bucket: "1_30" }),
      mockItem({
        id: "inv-2",
        invoice_number: "RE-002",
        customer_id: "b",
        customer_name: "Beta AG",
        days_overdue: 60,
        aging_bucket: "61_90",
        open_amount_cents: 50_000,
      }),
    ];
    const sent = new Map<string, number[]>([["b", [1, 2]]]);
    const rows = aggregateDunningQueueByCustomer(items, sent);
    expect(rows[0]?.customerName).toBe("Beta AG");
    expect(rows[0]?.suggestedNextLevel).toBe(3);
    expect(rows[0]?.sentDunningCount).toBe(2);
  });

  it("summarizes which dunning levels are available", () => {
    const rows = aggregateDunningQueueByCustomer(
      [
        mockItem({ customer_id: "a", customer_name: "Alpha" }),
        mockItem({ customer_id: "b", customer_name: "Beta", id: "inv-2", invoice_number: "RE-2" }),
        mockItem({
          customer_id: "c",
          customer_name: "Gamma",
          id: "inv-3",
          invoice_number: "RE-3",
        }),
      ],
      new Map([["c", [1, 2]]]),
    );
    expect(summarizeDunningLevelAvailability(rows)).toEqual([
      { level: 1, customerCount: 2 },
      { level: 3, customerCount: 1 },
    ]);
  });

  it("formats briefing with top customer and offer", () => {
    const rows = aggregateDunningQueueByCustomer(
      [mockItem()],
      new Map([["cust-1", [1, 2]]]),
    );
    const text = formatDunningQueueBriefing(rows, "2026-07-21");
    expect(text).toContain("Müller GmbH");
    expect(text).toContain("47 Tage überfällig");
    expect(text).toContain("Stufe 3");
    expect(text).toContain("Soll ich für");
  });
});
