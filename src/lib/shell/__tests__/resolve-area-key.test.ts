/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { resolveAreaKey } from "../resolve-area-key";

describe("resolveAreaKey", () => {
  it("mapped Lager-Pfade", () => {
    expect(resolveAreaKey("/dashboard/inventory")).toBe("lager");
    expect(resolveAreaKey("/dashboard/inventory/articles")).toBe("lager");
    expect(resolveAreaKey("/dashboard/inventory/assets")).toBe("lager");
  });

  it("mapped Aufgaben und Finanzen", () => {
    expect(resolveAreaKey("/dashboard/tasks")).toBe("aufgaben");
    expect(resolveAreaKey("/dashboard/finance/finance-core-accounts-payable")).toBe("finanzen");
  });

  it("mapped Partner vor Finanzen", () => {
    expect(resolveAreaKey("/dashboard/finance/partners")).toBe("partner");
    expect(resolveAreaKey("/dashboard/finance/customers")).toBe("partner");
  });

  it("mapped Vertrieb vor Finanzen", () => {
    expect(resolveAreaKey("/dashboard/finance/sales")).toBe("vertrieb");
    expect(resolveAreaKey("/dashboard/finance/finance-core-offers")).toBe("vertrieb");
    expect(resolveAreaKey("/dashboard/finance/finance-core-orders")).toBe("vertrieb");
    expect(resolveAreaKey("/dashboard/finance/finance-core-delivery-notes")).toBe("vertrieb");
    expect(resolveAreaKey("/dashboard/finance/finance-core-invoices")).toBe("vertrieb");
    expect(resolveAreaKey("/dashboard/finance/finance-core-credit-notes")).toBe("vertrieb");
    expect(resolveAreaKey("/dashboard/finance/finance-core-dunning")).toBe("vertrieb");
    expect(resolveAreaKey("/dashboard/finance/open-items")).toBe("vertrieb");
  });

  it("mapped Collections", () => {
    expect(resolveAreaKey("/dashboard/collections")).toBe("collections");
  });

  it("mapped CRM auf Vertrieb und Mail-Pfade", () => {
    expect(resolveAreaKey("/dashboard/crm/leads")).toBe("vertrieb");
    expect(resolveAreaKey("/dashboard/mail")).toBe("mail");
    expect(resolveAreaKey("/dashboard/mail/calendar")).toBe("kalender");
    expect(resolveAreaKey("/dashboard/files")).toBe("dateien");
    expect(resolveAreaKey("/dashboard/office")).toBe("dateien");
    expect(resolveAreaKey("/dashboard/notes")).toBe("wiki");
  });

  it("gibt null ohne Create-Bereich", () => {
    expect(resolveAreaKey("/dashboard")).toBeNull();
    expect(resolveAreaKey("/today")).toBeNull();
    expect(resolveAreaKey("/settings/app")).toBeNull();
  });
});
