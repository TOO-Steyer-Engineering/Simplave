import { describe, expect, it } from "vitest";

import {
  deliveryFromOrderRowsToActions,
  dunningRowsToFinanceActions,
  invoiceRowsToFinanceActions,
  offerRowsToFinanceActions,
  orderRowsToFinanceActions,
} from "../atlas-finance-actions";
import type { DunningQueueCustomerRow } from "../dunning-queue-briefing";
import type { OpenItemRow } from "@/lib/finance/open-items-service";

const dunningRow: DunningQueueCustomerRow = {
  customerId: "c-1",
  customerName: "Müller GmbH",
  maxDaysOverdue: 30,
  invoiceCount: 1,
  sumOpenCents: 100_000,
  currencyCode: "EUR",
  priorityBand: "high",
  sentDunningCount: 1,
  maxSentDunningLevel: 2,
  suggestedNextLevel: 3,
  invoiceNumbers: ["RE-001"],
};

const invoiceRow: OpenItemRow = {
  id: "inv-1",
  invoice_number: "RE-2026-0001",
  customer_id: "c-2",
  customer_name: "Nordbau AG",
  due_date: "2026-05-01",
  total_cents: 50_000,
  open_amount_cents: 50_000,
  currency_code: "EUR",
  is_overdue: true,
  issue_date: "2026-04-01",
  receivables_status: "overdue",
  aging_bucket: "90_plus",
  days_overdue: 40,
  is_dunning_eligible: true,
};

describe("atlas-finance-actions", () => {
  it("builds dunning actions with mail label", () => {
    const actions = dunningRowsToFinanceActions([dunningRow]);
    expect(actions[0]?.followUp.kind).toBe("dunning_create");
    expect(actions[0]?.label).toContain("per Mail");
  });

  it("builds invoice reminder actions", () => {
    const actions = invoiceRowsToFinanceActions([invoiceRow]);
    expect(actions[0]?.followUp.kind).toBe("document_send");
    expect(actions[0]?.followUp.documentType).toBe("invoice");
    expect(actions[0]?.label).toContain("Zahlungserinnerung");
  });

  it("builds offer send actions", () => {
    const actions = offerRowsToFinanceActions([
      {
        id: "off-1",
        offerNumber: "ANG-2026-0001",
        customerId: "c-3",
        customerName: "Test GmbH",
        status: "sent",
        validUntil: "2026-08-01",
        totalGrossMinor: 120_000,
        currencyCode: "EUR",
      },
    ]);
    expect(actions[0]?.followUp.documentType).toBe("offer");
    expect(actions[0]?.label).toContain("Angebot per Mail");
  });
});

describe("orderRowsToFinanceActions", () => {
  const row = {
    id: "o-1",
    orderNumber: "AU-2026-001",
    customerId: "c-1",
    rawCustomerId: "raw-c-1",
    customerName: "Müller GmbH",
    orderDate: "2026-07-20",
    totalGrossMinor: 119000,
    currencyCode: "EUR",
  };

  it("mappt offene Aufträge auf document_send-Aktionen (order)", () => {
    const actions = orderRowsToFinanceActions([row]);
    expect(actions).toHaveLength(1);
    expect(actions[0].id).toBe("order-o-1");
    expect(actions[0].label).toBe("Auftragsbestätigung per Mail — AU-2026-001 (Müller GmbH)");
    expect(actions[0].followUp).toEqual({
      kind: "document_send",
      label: "Auftragsbestätigung AU-2026-001 senden",
      customerName: "Müller GmbH",
      customerId: "c-1",
      documentType: "order",
      documentId: "o-1",
      documentNumber: "AU-2026-001",
    });
  });

  it("kappt bei 6 Aktionen je Domäne", () => {
    const rows = Array.from({ length: 9 }, (_, i) => ({ ...row, id: `o-${i}` }));
    expect(orderRowsToFinanceActions(rows)).toHaveLength(6);
  });
});

describe("deliveryFromOrderRowsToActions", () => {
  it("mappt offene Aufträge auf Lieferschein-anlegen-Aktionen (open_dialog)", () => {
    const actions = deliveryFromOrderRowsToActions([
      {
        id: "o-1",
        orderNumber: "AU-2026-001",
        customerId: "c-1",
        rawCustomerId: "raw-c-1",
        customerName: "Müller GmbH",
        orderDate: "2026-07-20",
        totalGrossMinor: 119000,
        currencyCode: "EUR",
      },
    ]);
    expect(actions).toHaveLength(1);
    expect(actions[0]).toEqual({
      id: "delivery-from-order-o-1",
      label: "Lieferschein anlegen — zu Auftrag AU-2026-001 (Müller GmbH)",
      followUp: {
        kind: "open_dialog",
        label: "Lieferschein zu Auftrag AU-2026-001 anlegen",
        dialogId: "delivery_note_new",
        // rawCustomerId (FK-Raum finance.customers), NICHT die kanonisierte customerId
        // aus public.finance_customers — Regressionsschutz für Fix 1 (AS1-Review).
        dialogPrefill: { orderId: "o-1", customerId: "raw-c-1" },
      },
    });
  });
});
